/**
 * End-to-end streaming tests for the SDK.
 *
 * Stands up a synthetic SSE endpoint (NOT the production Compose gateway,
 * because those routes require paid inference) and asserts the SDK's
 * streaming iterators correctly:
 *   - Assemble Responses stream frames into a final ResponseObject
 *   - Surface reasoning_content deltas through the stream
 *   - Aggregate tool_calls across chunks
 *   - Parse terminal `receipt` SSE frames into typed receipts
 *   - Keep Compose terminal metadata available even when it follows `[DONE]`
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";

import { ComposeSDK, createRunProjection, reduceRunProjection, type RunEvent, type StreamResult } from "../src/index.ts";

type SSEFrame = { event?: string; data: string };

function receipt(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        finalAmountWei: "123",
        providerAmountWei: "100",
        platformFeeWei: "23",
        network: "eip155:43114",
        settledAt: 1710000000000,
        userAddress: "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        meterSubject: "openai:gpt-4.1-mini",
        lineItems: [{
            key: "tokens.input",
            unit: "token",
            quantity: 10,
            unitPriceUsd: 0.000001,
            amountWei: "50",
        }],
        bills: [{
            kind: "model",
            source: "openai",
            name: "gpt-4.1-mini",
            action: "responses.create",
            subject: "openai:gpt-4.1-mini",
            amountWei: "123",
            lineItems: [{
                key: "tokens.output",
                unit: "token",
                quantity: 20,
                unitPriceUsd: 0.000002,
                amountWei: "73",
            }],
            agent: "Test Agent",
            agentWallet: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            model: "gpt-4.1-mini",
            tokens: { input: 10, output: 20 },
            tools: ["models_call"],
            total: "0.012345 USDC",
            duration: "12s",
            txId: "0xagentsettlement",
            fees: {
                total: { percent: "2%", amount: "0.000123 USDC" },
                distribution: { Compose: "0.000061 USDC", Creator: "0.000062 USDC" },
            },
        }],
        ...overrides,
    };
}

function makeSSEBody(frames: SSEFrame[]): string {
    return frames
        .map((frame) => {
            const parts: string[] = [];
            if (frame.event) parts.push(`event: ${frame.event}`);
            parts.push(`data: ${frame.data}`);
            parts.push("");
            return parts.join("\n");
        })
        .join("\n") + "\n";
}

async function withStreamingServer<T>(
    frames: SSEFrame[],
    run: (sdk: ComposeSDK) => Promise<T>,
): Promise<T> {
    const server = createServer((req, res) => {
        res.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            "X-Request-Id": "req_stream_test",
        });
        res.end(makeSSEBody(frames));
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const { port } = server.address() as AddressInfo;
    const sdk = new ComposeSDK({
        baseUrl: `http://127.0.0.1:${port}`,
        retry: { maxRetries: 0, initialDelayMs: 1, maxDelayMs: 2, jitter: false },
    });
    try {
        return await run(sdk);
    } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
    }
}

async function drain(stream: AsyncGenerator<RunEvent, StreamResult, void>) {
    const events: RunEvent[] = [];
    let projection = createRunProjection();
    let next = await stream.next();
    while (!next.done) {
        events.push(next.value);
        projection = reduceRunProjection(projection, next.value);
        next = await stream.next();
    }
    return { events, projection, result: next.value };
}

test("responses.stream selects Core inference termination semantics", async () => {
    const source = await readFile(new URL("../src/resources/inference.ts", import.meta.url), "utf8");
    assert.match(source, /terminationMode:\s*"inference"/);
});

test("responses.stream accepts queued receipts without a settlement timestamp", async () => {
    const frames: SSEFrame[] = [
        { data: "[DONE]" },
        {
            event: "receipt",
            data: JSON.stringify(receipt({
                settlementStatus: "queued",
                settledAt: undefined,
                txHash: undefined,
                paymentIntentId: "intent_queued",
            })),
        },
    ];

    await withStreamingServer(frames, async (sdk) => {
        const result = await drain(sdk.inference.responses.stream({
            model: "gpt-4.1-mini",
            input: "hi",
        }));

        assert.equal(result.result.receipt?.settlementStatus, "queued");
        assert.equal(result.result.receipt?.settledAt, undefined);
        assert.equal(result.result.receipt?.paymentIntentId, "intent_queued");
    });
});

test("responses.stream preserves official parallel function-call identities and terminal output", async () => {
    const reqId = "resp-test-1";
    const terminalOutput = [
        {
            id: "rs_plan",
            type: "reasoning",
            status: "completed",
            summary: [{ type: "summary_text", text: "Use both tools." }],
        },
        {
            id: "fc_weather",
            type: "function_call",
            status: "completed",
            call_id: "call_weather",
            name: "weather",
            arguments: "{\"city\":\"Rome\"}",
        },
        {
            id: "fc_time",
            type: "function_call",
            status: "completed",
            call_id: "call_time",
            name: "time",
            arguments: "{\"city\":\"Tokyo\"}",
        },
    ];
    const frames: SSEFrame[] = [
        {
            data: JSON.stringify({
                type: "response.created",
                response: {
                    id: reqId,
                    object: "response",
                    created_at: 1710000000,
                    status: "in_progress",
                    model: "gpt-4.1-mini",
                    output: [],
                },
            })
        },
        {
            data: JSON.stringify({
                type: "response.output_item.added",
                response_id: reqId,
                output_index: 0,
                item: { id: "rs_plan", type: "reasoning", status: "in_progress", summary: [] },
            })
        },
        {
            data: JSON.stringify({
                type: "response.reasoning_summary_text.delta",
                response_id: reqId,
                item_id: "rs_plan",
                output_index: 0,
                summary_index: 0,
                delta: "Use both tools.",
            })
        },
        {
            data: JSON.stringify({
                type: "response.output_item.added",
                response_id: reqId,
                output_index: 1,
                item: {
                    id: "fc_weather",
                    type: "function_call",
                    status: "in_progress",
                    call_id: "call_weather",
                    name: "weather",
                    arguments: "",
                },
            })
        },
        {
            data: JSON.stringify({
                type: "response.output_item.added",
                response_id: reqId,
                output_index: 2,
                item: {
                    id: "fc_time",
                    type: "function_call",
                    status: "in_progress",
                    call_id: "call_time",
                    name: "time",
                    arguments: "",
                },
            })
        },
        { data: JSON.stringify({ type: "response.function_call_arguments.delta", response_id: reqId, item_id: "fc_weather", output_index: 1, delta: "{\"city\":" }) },
        { data: JSON.stringify({ type: "response.function_call_arguments.delta", response_id: reqId, item_id: "fc_time", output_index: 2, delta: "{\"city\":" }) },
        { data: JSON.stringify({ type: "response.function_call_arguments.delta", response_id: reqId, item_id: "fc_weather", output_index: 1, delta: "\"Rome\"}" }) },
        { data: JSON.stringify({ type: "response.function_call_arguments.delta", response_id: reqId, item_id: "fc_time", output_index: 2, delta: "\"Tokyo\"}" }) },
        { data: JSON.stringify({ type: "response.function_call_arguments.done", response_id: reqId, item_id: "fc_weather", output_index: 1, name: "weather", arguments: "{\"city\":\"Rome\"}" }) },
        { data: JSON.stringify({ type: "response.function_call_arguments.done", response_id: reqId, item_id: "fc_time", output_index: 2, name: "time", arguments: "{\"city\":\"Tokyo\"}" }) },
        { data: JSON.stringify({ type: "response.output_item.done", response_id: reqId, output_index: 1, item: terminalOutput[1] }) },
        { data: JSON.stringify({ type: "response.output_item.done", response_id: reqId, output_index: 2, item: terminalOutput[2] }) },
        {
            data: JSON.stringify({
                type: "response.completed",
                response: {
                    id: reqId,
                    object: "response",
                    created_at: 1710000000,
                    status: "completed",
                    model: "gpt-4.1-mini",
                    output: terminalOutput,
                    usage: { input_tokens: 10, output_tokens: 20, total_tokens: 30 },
                },
            })
        },
        { data: "[DONE]" },
        {
            event: "receipt", data: JSON.stringify(receipt())
        },
    ];

    await withStreamingServer(frames, async (sdk) => {
        const stream = sdk.inference.responses.stream({
            model: "gpt-4.1-mini",
            input: "hi",
        });

        const { events: chunks, projection, result } = await drain(stream);
        assert.equal(chunks.filter((event) => event.type === "model.reasoning.delta").map((event) => event.delta).join(""), "Use both tools.");
        assert.deepEqual(projection.toolCalls, [
            {
                id: "call_weather",
                callId: "call_weather",
                itemId: "fc_weather",
                toolName: "weather",
                arguments: "{\"city\":\"Rome\"}",
                failed: false,
            },
            {
                id: "call_time",
                callId: "call_time",
                itemId: "fc_time",
                toolName: "time",
                arguments: "{\"city\":\"Tokyo\"}",
                failed: false,
            },
        ]);
        const terminal = chunks.find((event) => event.type === "model.done");
        assert.deepEqual((terminal?.raw as { response?: { output?: unknown[] } })?.response?.output, terminalOutput);
        assert.deepEqual(result.response?.output, terminalOutput);
        assert.ok(result.receipt);
        assert.equal(result.receipt.userAddress, "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb");
        assert.equal(result.receipt.finalAmountWei, "123");
    });
});

test("responses.stream yields output_text.delta events and resolves with receipt", async () => {
    const respId = "resp_test_1";
    const frames: SSEFrame[] = [
        { data: JSON.stringify({ type: "response.output_text.delta", response_id: respId, model: "gpt-4.1-mini", delta: "Hello" }) },
        { data: JSON.stringify({ type: "response.output_text.delta", response_id: respId, model: "gpt-4.1-mini", delta: ", world!" }) },
        { data: JSON.stringify({ type: "response.completed", response_id: respId, model: "gpt-4.1-mini", finish_reason: "stop", usage: { input_tokens: 5, output_tokens: 7, total_tokens: 12 } }) },
        { data: "[DONE]" },
        { event: "receipt", data: JSON.stringify(receipt({ finalAmountWei: "456" })) },
    ];

    await withStreamingServer(frames, async (sdk) => {
        const stream = sdk.inference.responses.stream({
            model: "gpt-4.1-mini",
            input: "hi",
        });

        const { events, result } = await drain(stream);

        assert.equal(events.filter((event) => event.type === "model.text.delta").map((event) => event.delta).join(""), "Hello, world!");
        assert.ok(events.some((event) => event.type === "model.done" && event.status === "completed"));
        assert.equal(events.every((event) => event.domain === "model"), true);

        assert.equal(result.receipt?.finalAmountWei, "456");
    });
});

test("responses.stream yields partial-image + completed-image events", async () => {
    const respId = "resp_img_1";
    const frames: SSEFrame[] = [
        { data: JSON.stringify({ type: "response.image_generation_call.partial_image", response_id: respId, model: "gpt-image-1", partial_image_index: 0, partial_image_b64: "AAA" }) },
        { data: JSON.stringify({ type: "response.image_generation_call.partial_image", response_id: respId, model: "gpt-image-1", partial_image_index: 1, partial_image_b64: "BBB" }) },
        { data: JSON.stringify({ type: "response.image_generation_call.completed", response_id: respId, model: "gpt-image-1", image_b64: "CCC", mime_type: "image/png", revised_prompt: "cat" }) },
        { data: JSON.stringify({ type: "response.completed", response_id: respId, model: "gpt-image-1", finish_reason: "stop", usage: { input_tokens: 5, output_tokens: 7, total_tokens: 12 } }) },
        { data: "[DONE]" },
    ];

    await withStreamingServer(frames, async (sdk) => {
        const stream = sdk.inference.responses.stream({
            model: "gpt-image-1",
            input: "draw a cat",
            modalities: ["image"],
        });

        const { events } = await drain(stream);

        assert.equal(events.filter((event) => event.type === "model.asset" && event.status === "running").length, 2);
        assert.ok(events.some((event) => event.type === "model.asset" && event.status === "completed"));
        assert.equal(events.every((event) => event.domain === "model"), true);

    });
});
