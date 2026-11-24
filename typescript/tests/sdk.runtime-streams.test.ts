import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

import {
    ComposeSDK,
    createActivityState,
    createRunProjection,
    reduceActivityState,
    reduceRunProjection,
    type ModelEvent,
    type RunEvent,
    type WorkflowEvent,
} from "../src/index.ts";

const WALLET = "0x0000000000000000000000000000000000000001";

function runtimeReceipt(finalAmountWei: string): Record<string, unknown> {
    return {
        finalAmountWei,
        providerAmountWei: finalAmountWei,
        platformFeeWei: "0",
        network: "eip155:43114",
        settledAt: 1710000000000,
        userAddress: WALLET,
        subject: "runtime:test",
        bills: [{
            kind: "agent",
            source: "runtime",
            amountWei: finalAmountWei,
            lineItems: [{
                key: "runtime.turn",
                unit: "turn",
                quantity: 1,
                unitPriceUsd: 0.000001,
                amountWei: finalAmountWei,
            }],
        }],
    };
}

test("sdk stream resources delegate parsing to core", () => {
    const agent = readFileSync(resolve(import.meta.dirname, "../src/resources/agent.ts"), "utf8");
    const workflow = readFileSync(resolve(import.meta.dirname, "../src/resources/workflow.ts"), "utf8");
    const inference = readFileSync(resolve(import.meta.dirname, "../src/resources/inference.ts"), "utf8");

    for (const source of [agent, workflow, inference]) {
        assert.match(source, /streamEvents/);
        assert.doesNotMatch(source, /parseSSEStream/);
        assert.doesNotMatch(source, /decodeActivityEvent|decodeModelEvent/);
    }
    assert.match(workflow, /\/workflow\/.*\/stream/);
    assert.doesNotMatch(workflow, /\/chat/);
});

async function withRuntimeSSEServer(
    writer: (req: IncomingMessage, res: ServerResponse, bodyText: string) => void | Promise<void>,
    run: (baseUrl: string) => Promise<void>,
): Promise<void> {
    const server: Server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        await writer(req, res, Buffer.concat(chunks).toString("utf-8"));
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const { port } = server.address() as AddressInfo;
    try {
        await run(`http://127.0.0.1:${port}`);
    } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
    }
}

test("sdk.agent.stream yields ordered activity/model events and preserves final aggregation", async () => {
    await withRuntimeSSEServer(
        (_req, res) => {
            res.writeHead(200, {
                "content-type": "text/event-stream",
                "x-request-id": "req_agent_1",
            });
            res.write(`data: ${JSON.stringify({ domain: "activity", type: "activity.thinking", id: "thinking:run_1", ts: 1, kind: "thinking", status: "running", runId: "run_1", rootId: "run_1", spanId: "thinking:run_1" })}\n\n`);
            res.write(`data: ${JSON.stringify({ domain: "activity", type: "activity.tool", id: "tool:call_search", ts: 2, kind: "tool", status: "running", runId: "run_1", rootId: "run_1", spanId: "tool:call_search", name: "web_search", target: { kind: "tool", id: "call_search", name: "web_search", target: "web_search", summary: "query: cats" }, payload: { toolCallId: "call_search", input: { query: "cats" } } })}\n\n`);
            res.write(`data: ${JSON.stringify({ domain: "activity", type: "activity.tool", id: "tool:call_search", ts: 3, kind: "tool", status: "completed", runId: "run_1", rootId: "run_1", spanId: "tool:call_search", name: "web_search", target: { kind: "tool", id: "call_search", name: "web_search", target: "web_search", summary: "query: cats" }, payload: { toolCallId: "call_search", output: ["r1", "r2", "r3"], message: "3 results" } })}\n\n`);
            res.write(`data: ${JSON.stringify({ domain: "model", type: "model.reasoning.delta", id: "reasoning:call-1", ts: 4, delta: "Need to summarize search results." })}\n\n`);
            res.write(`data: ${JSON.stringify({ domain: "model", type: "model.text.delta", id: "text:call-1", ts: 5, delta: "Here are" })}\n\n`);
            res.write(`data: ${JSON.stringify({ domain: "model", type: "model.text.delta", id: "text:call-1", ts: 6, delta: " the results." })}\n\n`);
            res.write(`data: ${JSON.stringify({ domain: "activity", type: "activity.run", id: "run:run_1", ts: 7, kind: "run", status: "completed", runId: "run_1", rootId: "run_1", spanId: "run:run_1", payload: { agent: { name: "Test Agent" }, usage: { input_tokens: 10, output_tokens: 20, total_tokens: 30 } } })}\n\n`);
            res.write(`event: receipt\ndata: ${JSON.stringify(runtimeReceipt("111"))}\n\n`);
            res.end();
        },
        async (runtimeUrl) => {
            const sdk = new ComposeSDK({
                runtimeUrl,
                userAddress: WALLET,
                network: "eip155:43114",
                key: "compose-jwt-abc",
            });
            const emittedReceipts: Array<{ finalAmountWei: string; source: string }> = [];
            sdk.events.on("receipt", (event) => {
                emittedReceipts.push({ finalAmountWei: event.receipt.finalAmountWei, source: event.source });
            });
            const stream = sdk.agent.stream({
                agentWallet: "0xagent",
                message: "hi",
                threadId: "t1",
                userAddress: WALLET,
            });
            const events: RunEvent[] = [];
            let projection = createRunProjection();
            let next = await stream.next();
            while (!next.done) {
                events.push(next.value);
                projection = reduceRunProjection(projection, next.value);
                next = await stream.next();
            }

            assert.ok(events.some((event) => event.domain === "activity" && event.type === "activity.thinking"));
            assert.ok(events.some((event) => event.domain === "activity" && event.type === "activity.tool" && event.status === "running"));
            assert.ok(events.some((event) => event.domain === "activity" && event.type === "activity.tool" && event.status === "completed"));
            assert.ok(events.some((event) => event.domain === "model" && event.type === "model.reasoning.delta"));
            assert.equal(events.filter((event) => event.domain === "model" && event.type === "model.text.delta").map((event) => event.delta).join(""), "Here are the results.");

            assert.equal(projection.text, "Here are the results.");
            assert.equal(projection.toolCalls[0]?.toolName, "web_search");
            assert.equal(next.value.receipt?.userAddress, WALLET);
            assert.equal(next.value.receipt?.finalAmountWei, "111");
            assert.deepEqual(emittedReceipts, [{ finalAmountWei: "111", source: "stream" }]);
        },
    );
});

test("sdk.agent.stream forwards an already-loaded agent card to the runtime body", async () => {
    const agentCard = {
        name: "Warm Agent",
        description: "Already loaded from the agents catalog",
        walletAddress: "0xagent",
        dnaHash: `0x${"1".repeat(64)}`,
        chain: 43113,
        model: "gpt-4o",
        framework: "manowar",
        protocols: [{ name: "manowar", version: "1" }],
        skills: [],
        connectors: [],
        creator: WALLET,
        cid: "bafyagent",
    };

    await withRuntimeSSEServer(
        (_req, res, bodyText) => {
            const body = JSON.parse(bodyText) as Record<string, unknown>;
            assert.deepEqual(body.agentCard, agentCard);
            res.writeHead(200, { "content-type": "text/event-stream" });
            res.write(`data: ${JSON.stringify({ domain: "activity", type: "activity.run", id: "run:t1", ts: 1, kind: "run", status: "completed", runId: "t1", rootId: "t1", spanId: "run:t1", payload: { agent: { name: "Warm Agent" } } })}\n\n`);
            res.write("data: [DONE]\n\n");
            res.end();
        },
        async (runtimeUrl) => {
            const sdk = new ComposeSDK({
                runtimeUrl,
                userAddress: WALLET,
                network: "eip155:43114",
                key: "compose-jwt-abc",
            });

            const stream = sdk.agent.stream({
                agentWallet: "0xagent",
                message: "hi",
                threadId: "t1",
                userAddress: WALLET,
                agentCard,
            });
            for await (const _event of stream) {
                // Drain stream.
            }
        },
    );
});

test("sdk.agent.stream forwards structured MSM controls to the runtime body", async () => {
    await withRuntimeSSEServer(
        (_req, res, bodyText) => {
            const body = JSON.parse(bodyText) as Record<string, unknown>;
            assert.equal(body.mode, "solo");
            assert.equal(body.scope, "global");
            assert.deepEqual(body.action, { name: "plan" });
            assert.equal(body.plan, true);
            assert.equal(body.sandbox, true);
            assert.equal(body.proof, false);
            assert.deepEqual(body.constraints, { requirePlan: true, requireIsolation: true });
            res.writeHead(200, { "content-type": "text/event-stream" });
            res.write(`data: ${JSON.stringify({ domain: "activity", type: "activity.run", id: "run:t1", ts: 1, kind: "run", status: "completed", runId: "t1", rootId: "t1", spanId: "run:t1", payload: { agent: { name: "Test Agent" } } })}\n\n`);
            res.write("data: [DONE]\n\n");
            res.end();
        },
        async (runtimeUrl) => {
            const sdk = new ComposeSDK({
                runtimeUrl,
                userAddress: WALLET,
                network: "eip155:43114",
                key: "compose-jwt-abc",
            });

            const stream = sdk.agent.stream({
                agentWallet: "0xagent",
                message: "plan",
                threadId: "t1",
                userAddress: WALLET,
                mode: "solo",
                scope: "global",
                action: { name: "plan" },
                plan: true,
                sandbox: true,
                proof: false,
                constraints: { requirePlan: true, requireIsolation: true },
            });
            for await (const _event of stream) {
                // Drain stream.
            }
        },
    );
});

test("sdk.agent.stream reduces proposal and child-agent frames into one tree", async () => {
    await withRuntimeSSEServer(
        (_req, res) => {
            res.writeHead(200, { "content-type": "text/event-stream" });
            res.write(`data: ${JSON.stringify({
                domain: "activity",
                type: "activity.plan",
                id: "plan:prop_1",
                ts: 1,
                kind: "plan",
                status: "pending",
                runId: "run_parent",
                rootId: "root_1",
                spanId: "plan:prop_1",
                payload: { proposalId: "prop_1", version: 1, state: "awaiting_approval", markdown: "# Plan" },
            })}\n\n`);
            res.write(`data: ${JSON.stringify({
                domain: "activity",
                type: "activity.child",
                id: "agent:child_1",
                ts: 2,
                kind: "agent",
                status: "running",
                runId: "run_parent",
                rootId: "root_1",
                parentId: "run:run_parent",
                spanId: "agent:child_1",
                path: ["run_parent", "child_1"],
            })}\n\n`);
            res.write(`data: ${JSON.stringify({
                domain: "model",
                type: "model.text.delta",
                id: "text:call-1@child_1",
                ts: 3,
                delta: "child response",
            })}\n\n`);
            res.write(`data: ${JSON.stringify({
                domain: "activity",
                type: "activity.run",
                id: "run:run_parent",
                ts: 4,
                kind: "run",
                status: "completed",
                runId: "run_parent",
                rootId: "root_1",
                spanId: "run:run_parent",
            })}\n\n`);
            res.write("data: [DONE]\n\n");
            res.end();
        },
        async (runtimeUrl) => {
            const sdk = new ComposeSDK({ runtimeUrl, userAddress: WALLET, network: "eip155:43114", key: "compose-jwt-abc" });
            const stream = sdk.agent.stream({
                agentWallet: "0xagent",
                message: "plan",
                threadId: "t1",
                userAddress: WALLET,
                runId: "run_parent",
            });

            let state = createActivityState();
            const events: RunEvent[] = [];
            for await (const event of stream) {
                events.push(event);
                if (event.domain === "activity") state = reduceActivityState(state, event);
            }

            const approval = Object.values(state.nodes).find((node) => node.kind === "plan");
            const child = Object.values(state.nodes).find((node) => node.kind === "agent" && node.id.includes("child_1"));

            assert.equal(approval?.payload?.proposalId, "prop_1");
            assert.ok(child);
            assert.equal(child?.parentId, "run:run_parent");
            // Child text streams as re-identified model events, separate from
            // the activity tree.
            const childText = events.find(
                (event): event is ModelEvent => event.domain === "model" && event.type === "model.text.delta" && event.id.endsWith("@child_1"),
            );
            assert.equal(childText?.delta, "child response");
        },
    );
});

test("sdk.workflow.stream yields workflow step and result events", async () => {
    await withRuntimeSSEServer(
        (_req, res) => {
            res.writeHead(200, { "content-type": "text/event-stream", "x-request-id": "req_workflow_1" });
            res.write(`event: start\ndata: ${JSON.stringify({ message: "Starting" })}\n\n`);
            res.write(`event: step\ndata: ${JSON.stringify({ stepName: "collect", message: "Collecting" })}\n\n`);
            res.write(`event: result\ndata: ${JSON.stringify({ output: "workflow result" })}\n\n`);
            res.write(`data: [DONE]\n\n`);
            res.write(`event: receipt\ndata: ${JSON.stringify(runtimeReceipt("222"))}\n\n`);
            res.end();
        },
        async (runtimeUrl) => {
            const sdk = new ComposeSDK({ runtimeUrl, userAddress: WALLET, network: "eip155:43114", key: "compose-jwt-abc" });
            const stream = sdk.workflow.stream({
                workflowWallet: "0xworkflow",
                message: "run",
                threadId: "t1",
                userAddress: WALLET,
            });

            const events: WorkflowEvent[] = [];
            let projection = createRunProjection();
            let next = await stream.next();
            while (!next.done) {
                events.push(next.value);
                projection = reduceRunProjection(projection, next.value);
                next = await stream.next();
            }
            assert.ok(events.some((event) => event.domain === "activity" && event.kind === "run"));
            assert.ok(events.some((event) => event.domain === "activity" && event.kind === "message" && event.delta === "workflow result"));

            assert.equal(projection.text, "workflow result");
            assert.equal(next.value.receipt?.userAddress, WALLET);
            assert.equal(next.value.receipt?.finalAmountWei, "222");
        },
    );
});

test("sdk.workflow.stream yields workflow action/tool/result events", async () => {
    await withRuntimeSSEServer(
        (_req, res) => {
            res.writeHead(200, { "content-type": "text/event-stream", "x-request-id": "req_workflow_1" });
            res.write(`event: start\ndata: ${JSON.stringify({ message: "Starting" })}\n\n`);
            res.write(`event: step\ndata: ${JSON.stringify({ stepName: "collect", message: "Collecting" })}\n\n`);
            res.write(`event: tool_start\ndata: ${JSON.stringify({ toolName: "lookup", content: "query" })}\n\n`);
            res.write(`event: tool_end\ndata: ${JSON.stringify({ toolName: "lookup", message: "done" })}\n\n`);
            res.write(`event: result\ndata: ${JSON.stringify({ output: "workflow result" })}\n\n`);
            res.write(`data: [DONE]\n\n`);
            res.write(`event: receipt\ndata: ${JSON.stringify(runtimeReceipt("222"))}\n\n`);
            res.end();
        },
        async (baseUrl) => {
            const sdk = new ComposeSDK({ baseUrl, userAddress: WALLET, network: "eip155:43114", key: "compose-jwt-abc" });
            const stream = sdk.workflow.stream({
                workflowWallet: "0xworkflow",
                message: "run",
                threadId: "t1",
                userAddress: WALLET,
            });

            const events: WorkflowEvent[] = [];
            let projection = createRunProjection();
            let next = await stream.next();
            while (!next.done) {
                events.push(next.value);
                projection = reduceRunProjection(projection, next.value);
                next = await stream.next();
            }
            assert.ok(events.some((event) => event.domain === "activity" && event.kind === "run"));
            assert.ok(events.some((event) => event.domain === "activity" && event.kind === "tool"));
            assert.ok(events.some((event) => event.domain === "activity" && event.kind === "message" && event.delta === "workflow result"));

            assert.equal(projection.text, "workflow result");
            assert.equal(next.value.receipt?.userAddress, WALLET);
            assert.equal(next.value.receipt?.finalAmountWei, "222");
        },
    );
});

test("sdk.workflow.stream preserves real nested model asset events", async () => {
    await withRuntimeSSEServer(
        (_req, res) => {
            res.writeHead(200, { "content-type": "text/event-stream", "x-request-id": "req_workflow_model_1" });
            res.write(`event: start\ndata: ${JSON.stringify({ message: "Starting" })}\n\n`);
            res.write(`event: model\ndata: ${JSON.stringify({
                domain: "model",
                type: "model.asset",
                id: "asset:image:resp_1:0",
                ts: Date.now(),
                responseId: "resp_1",
                model: "image-model",
                runId: "run_workflow",
                toolCallId: "models_call",
                status: "completed",
                asset: {
                    kind: "image",
                    responseId: "resp_1",
                    outputIndex: 0,
                    url: "https://cdn.example/image.png",
                    mimeType: "image/png",
                    status: "completed",
                },
            })}\n\n`);
            res.write(`event: result\ndata: ${JSON.stringify({ output: "workflow result" })}\n\n`);
            res.write(`data: [DONE]\n\n`);
            res.end();
        },
        async (runtimeUrl) => {
            const sdk = new ComposeSDK({ runtimeUrl, userAddress: WALLET, network: "eip155:43114", key: "compose-jwt-abc" });
            const stream = sdk.workflow.stream({
                workflowWallet: "0xworkflow",
                message: "run",
                threadId: "t1",
                userAddress: WALLET,
            });

            const events: WorkflowEvent[] = [];
            let next = await stream.next();
            while (!next.done) {
                events.push(next.value);
                next = await stream.next();
            }
            const asset = events.find((event): event is ModelEvent => event.domain === "model" && event.type === "model.asset");
            assert.equal(asset?.asset?.kind, "image");
            assert.equal(asset?.asset?.url, "https://cdn.example/image.png");

        },
    );
});

test("sdk.agent.watch replays the plan lifecycle and closes on the terminal run event", async () => {
    await withRuntimeSSEServer(
        (req, res) => {
            assert.equal(req.method, "GET");
            assert.equal(req.url, "/agent/0xagent/runs/run-9/events?threadId=t9");
            res.writeHead(200, { "content-type": "text/event-stream" });
            res.write(`data: ${JSON.stringify({ domain: "activity", type: "activity.plan", id: "plan:prop_9", ts: 1, kind: "plan", status: "pending", runId: "run-9", rootId: "run-9", spanId: "plan:prop_9", payload: { proposalId: "prop_9", version: 1, state: "awaiting_approval", requestedBy: "0xagent", updatedAt: 1 } })}\n\n`);
            res.write(`data: ${JSON.stringify({ domain: "activity", type: "activity.connector", id: "connector:req_9", ts: 1, kind: "connector", status: "pending", runId: "run-9", rootId: "run-9", spanId: "connector:req_9", payload: { requestId: "req_9", slug: "jettyd", decision: "requested" } })}\n\n`);
            res.write(`data: ${JSON.stringify({ domain: "activity", type: "activity.child", id: "agent:child_9", ts: 1, kind: "agent", status: "running", runId: "run-9", rootId: "run-9", parentId: "run:run-9", spanId: "agent:child_9" })}\n\n`);
            res.write(`data: ${JSON.stringify({ domain: "activity", type: "activity.run", id: "run:run-9", ts: 2, kind: "run", status: "completed", runId: "run-9", rootId: "run-9", spanId: "run:run-9" })}\n\n`);
            res.end("data: [DONE]\n\n");
        },
        async (runtimeUrl) => {
            const sdk = new ComposeSDK({
                runtimeUrl,
                userAddress: WALLET,
                network: "eip155:43114",
                key: "compose-jwt-abc",
            });
            const stream = sdk.agent.watch({
                agentWallet: "0xagent",
                runId: "run-9",
                threadId: "t9",
            });
            const events: RunEvent[] = [];
            let state = createActivityState();
            let next = await stream.next();
            while (!next.done) {
                events.push(next.value);
                state = reduceActivityState(state, next.value);
                next = await stream.next();
            }

            assert.ok(events.some((event) => event.domain === "activity" && event.type === "activity.plan" && event.payload?.proposalId === "prop_9"));
            assert.ok(events.some((event) => event.domain === "activity" && event.type === "activity.connector" && event.payload?.requestId === "req_9"));
            assert.ok(events.some((event) => event.domain === "activity" && event.type === "activity.child"));
            const child = Object.values(state.nodes).find((node) => node.kind === "agent" && node.id.includes("child_9"));
            assert.equal(child?.parentId, "run:run-9");
            assert.equal(next.value.receipt, undefined);
        },
    );
});

test("sdk.agent.runState returns the thread plan state machine", async () => {
    await withRuntimeSSEServer(
        (req, res) => {
            assert.equal(req.method, "GET");
            assert.equal(req.url, "/agent/0xagent/runs/run-9/state?threadId=t9");
            res.writeHead(200, { "content-type": "application/json" });
            res.end(JSON.stringify({
                runId: "run-9",
                threadId: "t9",
                agentWallet: "0xagent",
                status: "awaiting_approval",
                startedAt: 1,
                updatedAt: 2,
                plan: { proposalId: "prop_9", state: "awaiting_approval" },
                connectorRequests: [{ requestId: "req_9", state: "requested" }],
            }));
        },
        async (runtimeUrl) => {
            const sdk = new ComposeSDK({
                runtimeUrl,
                userAddress: WALLET,
                network: "eip155:43114",
                key: "compose-jwt-abc",
            });
            const state = await sdk.agent.runState({
                agentWallet: "0xagent",
                runId: "run-9",
                threadId: "t9",
            });
            assert.equal(state.status, "awaiting_approval");
            assert.equal(state.plan?.proposalId, "prop_9");
            assert.equal(state.connectorRequests?.[0]?.requestId, "req_9");
        },
    );
});

test("sdk.agent.watch decodes raw runtime connector_request frames into activity.connector with actions and reason", async () => {
    await withRuntimeSSEServer(
        (req, res) => {
            if (req.method === "POST" && req.url === "/agent/0xagent/runs/run-10/connector") {
                res.writeHead(200, { "content-type": "application/json" });
                res.end(JSON.stringify({
                    ok: true,
                    request: {
                        requestId: "req_10",
                        runId: "run-10",
                        rootRunId: "run-10",
                        threadId: "t10",
                        agentWallet: "0xagent",
                        userAddress: WALLET,
                        kind: "account",
                        slug: "gmail",
                        name: "Gmail",
                        actions: ["GMAIL_FETCH_EMAILS"],
                        reason: "Check inbox",
                        state: "granted",
                        requestedAt: 10,
                        updatedAt: 11,
                        decidedAt: 11,
                    },
                }));
                return;
            }
            assert.equal(req.method, "GET");
            assert.equal(req.url, "/agent/0xagent/runs/run-10/events?threadId=t10");
            res.writeHead(200, { "content-type": "text/event-stream" });
            res.write(`data: ${JSON.stringify({
                type: "connector_request",
                timestamp: 10,
                data: {
                    requestId: "req_10",
                    runId: "run-10",
                    rootRunId: "run-10",
                    threadId: "t10",
                    agentWallet: "0xagent",
                    userAddress: WALLET,
                    kind: "account",
                    slug: "gmail",
                    name: "Gmail",
                    actions: ["GMAIL_FETCH_EMAILS"],
                    reason: "Check inbox",
                    state: "requested",
                },
            })}\n\n`);
            res.write(`data: ${JSON.stringify({ domain: "activity", type: "activity.run", id: "run:run-10", ts: 12, kind: "run", status: "completed", runId: "run-10", rootId: "run-10", spanId: "run:run-10" })}\n\n`);
            res.end("data: [DONE]\n\n");
        },
        async (runtimeUrl) => {
            const sdk = new ComposeSDK({
                runtimeUrl,
                userAddress: WALLET,
                network: "eip155:43114",
                key: "compose-jwt-abc",
            });
            const stream = sdk.agent.watch({
                agentWallet: "0xagent",
                runId: "run-10",
                threadId: "t10",
            });
            const events: RunEvent[] = [];
            for await (const event of stream) {
                events.push(event);
            }
            const connector = events.find((e) => e.domain === "activity" && e.type === "activity.connector");
            assert.ok(connector && connector.domain === "activity");
            assert.equal(connector.status, "pending");
            assert.equal(connector.payload?.requestId, "req_10");
            assert.equal(connector.payload?.kind, "account");
            assert.equal(connector.payload?.slug, "gmail");
            assert.deepEqual(connector.payload?.actions, ["GMAIL_FETCH_EMAILS"]);
            assert.equal(connector.payload?.reason, "Check inbox");

            const decision = await sdk.agent.decideConnector({
                agentWallet: "0xagent",
                runId: "run-10",
                threadId: "t10",
                requestId: "req_10",
                decision: "grant",
            });
            assert.equal(decision.ok, true);
            assert.equal(decision.request.state, "granted");
        },
    );
});

test("sdk.connectors routes public catalogs to connectorsUrl without /connectors prefix and user/execution broker to runtimeUrl", async () => {
    const connectorHits: string[] = [];
    const runtimeHits: string[] = [];

    await withRuntimeSSEServer(
        (req, res) => {
            connectorHits.push(`${req.method} ${req.url}`);
            res.writeHead(200, { "content-type": "application/json" });
            if (req.url?.startsWith("/?")) {
                res.end(JSON.stringify({
                    service: "connectors",
                    ok: true,
                    timestamp: "2026-11-11T00:00:00Z",
                    meta: { mcps: 1, accounts: 1, onchain: 1 },
                    mcps: { total: 1, count: 1, offset: 0, limit: 5, servers: [] },
                    accounts: { total: 1, count: 1, toolkits: [{ slug: "gmail", name: "Gmail" }] },
                    onchain: { total: 1, count: 1, connectors: [] },
                }));
                return;
            }
            if (req.url?.startsWith("/mcps")) {
                res.end(JSON.stringify({ total: 1, offset: 0, limit: 10, servers: [] }));
                return;
            }
            if (req.url?.startsWith("/accounts/toolkits")) {
                res.end(JSON.stringify({ toolkits: [{ slug: "gmail", name: "Gmail" }] }));
                return;
            }
            if (req.url === "/onchain") {
                res.end(JSON.stringify({ connectors: [] }));
                return;
            }
            res.end(JSON.stringify({ ok: true }));
        },
        async (connectorsUrl) => {
            await withRuntimeSSEServer(
                (req, res) => {
                    runtimeHits.push(`${req.method} ${req.url}`);
                    res.writeHead(200, { "content-type": "application/json" });
                    if (req.url?.startsWith("/connectors/status")) {
                        res.end(JSON.stringify({ userAddress: WALLET, accounts: [], gated: [], updatedAt: 1 }));
                        return;
                    }
                    if (req.url?.startsWith("/connectors/accounts")) {
                        res.end(JSON.stringify({ connections: [{ toolkit: "gmail", status: "ACTIVE", connectedAccountId: "ca_1", granted: true }] }));
                        return;
                    }
                    if (req.url?.startsWith("/connectors/gated")) {
                        res.end(JSON.stringify({ connectors: [], total: 0 }));
                        return;
                    }
                    if (req.url === "/connectors/mcps/github/execute/search_repos") {
                        res.end(JSON.stringify({ ok: true, result: { items: [] } }));
                        return;
                    }
                    res.end(JSON.stringify({ ok: true }));
                },
                async (runtimeUrl) => {
                    const sdk = new ComposeSDK({
                        connectorsUrl,
                        runtimeUrl,
                        userAddress: WALLET,
                        network: "eip155:43114",
                        key: "compose-jwt-abc",
                    });

                    const catalog = await sdk.connectors.all({ limit: 5 });
                    assert.equal(catalog.service, "connectors");
                    await sdk.connectors.mcps.list({ limit: 10 });
                    await sdk.connectors.accounts.toolkits.list();
                    await sdk.connectors.onchain.list();

                    await sdk.connectors.status();
                    await sdk.connectors.accounts.list();
                    await sdk.connectors.gated.list();
                    await sdk.connectors.mcps.execute("github", "search_repos", { args: { q: "compose" } });

                    assert.deepEqual(connectorHits, [
                        "GET /?limit=5",
                        "GET /mcps?limit=10",
                        "GET /accounts/toolkits",
                        "GET /onchain",
                    ]);
                    assert.deepEqual(runtimeHits, [
                        `GET /connectors/status?userAddress=${WALLET}`,
                        `GET /connectors/accounts?userAddress=${WALLET}`,
                        `GET /connectors/gated?userAddress=${WALLET}`,
                        "POST /connectors/mcps/github/execute/search_repos",
                    ]);
                },
            );
        },
    );
});
