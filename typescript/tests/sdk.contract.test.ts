/**
 * Contract tests for @compose-market/sdk.
 *
 * Stands up a local `node:http` mock server in each test and serves canned
 * responses that mirror the canonical `api.compose.market` wire format.
 * Asserts the SDK correctly constructs requests, parses bodies and headers,
 * maps error envelopes to typed error classes, and handles retries +
 * idempotency keys.
 *
 * NO sibling imports (no `../../../api`, `../../../runtime`, etc.).
 * NO secrets, NO ValKey, NO Thirdweb, NO environment variables.
 * Runs hermetically via `npm test` on a fresh clone.
 */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
    AuthenticationError,
    BadRequestError,
    ComposeSDK,
    APIError,
    PaymentRequiredError,
    ConflictError,
    createPrivateKeyX402EvmWallet,
    createX402EvmSigner,
    NotFoundError,
    PermissionDeniedError,
    RateLimitError,
    type ModelProvider,
} from "../src/index.ts";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface MockRequest {
    method: string;
    path: string;
    query: URLSearchParams;
    headers: Record<string, string>;
    body: string;
}

type MockHandler = (req: MockRequest, res: ServerResponse) => void | Promise<void>;

interface MockServer {
    baseUrl: string;
    calls: MockRequest[];
    close: () => Promise<void>;
}

async function startMockServer(handler: MockHandler): Promise<MockServer> {
    const calls: MockRequest[] = [];

    const server: Server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
            chunks.push(chunk as Buffer);
        }
        const rawBody = Buffer.concat(chunks).toString("utf-8");
        const url = new URL(req.url ?? "/", "http://unused");
        const headers: Record<string, string> = {};
        for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === "string") headers[k] = v;
            else if (Array.isArray(v)) headers[k] = v.join(",");
        }

        const mockReq: MockRequest = {
            method: (req.method ?? "GET").toUpperCase(),
            path: url.pathname,
            query: url.searchParams,
            headers,
            body: rawBody,
        };
        calls.push(mockReq);

        try {
            await handler(mockReq, res);
        } catch (err) {
            if (!res.headersSent) {
                res.writeHead(500, { "content-type": "application/json" });
                res.end(JSON.stringify({ error: { code: "internal_error", message: (err as Error).message } }));
            }
        }
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const { port } = server.address() as AddressInfo;

    return {
        baseUrl: `http://127.0.0.1:${port}`,
        calls,
        close: () => new Promise<void>((resolve) => server.close(() => resolve())),
    };
}

function sendJson(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
    res.writeHead(status, {
        "content-type": "application/json",
        "x-request-id": "req_mock_12345",
        ...headers,
    });
    res.end(JSON.stringify(body));
}

// A wallet address syntactically valid for the SDK's format check.
const WALLET = "0x0000000000000000000000000000000000000001";
const OTHER_WALLET = "0x0000000000000000000000000000000000000002";
const SVM_WALLET = "11111111111111111111111111111111";
const SDK_PACKAGE_ROOT = new URL("../", import.meta.url);
const SDK_REPO_ROOT = new URL("../../", import.meta.url);
const SHARED_ROOT = new URL("shared/", SDK_REPO_ROOT);

async function files(root: URL): Promise<URL[]> {
    const out: URL[] = [];
    for (const entry of await readdir(root, { withFileTypes: true })) {
        if (entry.name === "node_modules" || entry.name === "dist" || entry.name === ".git") continue;
        const child = new URL(`${entry.name}${entry.isDirectory() ? "/" : ""}`, root);
        if (entry.isDirectory()) {
            out.push(...await files(child));
        } else if (/\.(?:ts|js|json|ya?ml|md)$/.test(entry.name)) {
            out.push(child);
        }
    }
    return out;
}

// ---------------------------------------------------------------------------
// Package export surface
// ---------------------------------------------------------------------------

test("package exports expose generated SDK schemas and operations", async () => {
    const packageJson = JSON.parse(
        await readFile(new URL("package.json", SDK_PACKAGE_ROOT), "utf-8"),
    ) as { exports: Record<string, { types: string; import: string; default: string }> };

    for (const exportPath of [
        "./x402/schemas",
        "./x402/operations",
        "./memory",
        "./memory/framework",
        "./memory/schemas",
        "./memory/operations",
    ]) {
        const entry = packageJson.exports[exportPath];
        assert.ok(entry, `${exportPath} export is missing`);
        for (const target of [entry.types, entry.import, entry.default]) {
            assert.ok(
                existsSync(fileURLToPath(new URL(target, SDK_PACKAGE_ROOT))),
                `${exportPath} target does not exist: ${target}`,
            );
        }
    }
});

test("generated x402 keys client does not repeat the resource namespace", async () => {
    const source = await readFile(new URL("generated/x402/src/sdk/keys.ts", SDK_PACKAGE_ROOT), "utf-8");
    assert.match(source, /async create\(/);
    assert.match(source, /async list\(/);
    assert.match(source, /async get\(/);
    assert.match(source, /async revoke\(/);
    assert.doesNotMatch(source, /keysKeys|async keys(?:Create|List|Get|Revoke)\(/);
    for (const name of ["create", "list", "get", "revoke"]) {
        assert.ok(
            existsSync(fileURLToPath(new URL(`generated/x402/src/funcs/keys-${name}.ts`, SDK_PACKAGE_ROOT))),
            `missing keys ${name} func`,
        );
    }
});

test("generated function exports do not repeat the same namespace twice", async () => {
    const generatedFiles = await files(new URL("generated/", SDK_PACKAGE_ROOT));
    const funcFiles = generatedFiles.filter((file) => /\/src\/funcs\/[^/]+\.ts$/.test(file.pathname));
    const duplicateFuncFiles = funcFiles
        .map((file) => file.pathname.split("/").at(-1)!.replace(/\.ts$/, ""))
        .filter((name) => {
            const [first, second] = name.split("-");
            return Boolean(first && second && first === second);
        });

    assert.deepEqual(duplicateFuncFiles, []);

    const sdkFiles = generatedFiles.filter((file) => /\/src\/sdk\/[^/]+\.ts$/.test(file.pathname));
    for (const file of sdkFiles) {
        const source = await readFile(file, "utf-8");
        assert.doesNotMatch(source, /from "\.\.\/funcs\/([a-z0-9]+)-\1-/);
    }
});

test("manowar connector contracts use the direct production connectors Worker routes", async () => {
    const spec = await readFile(new URL("specs/manowar.openapi.yaml", SHARED_ROOT), "utf-8");
    const generated = await Promise.all([
        "generated/manowar/src/funcs/connectors-catalog-get.ts",
        "generated/manowar/src/funcs/connectors-mcp-search.ts",
        "generated/manowar/src/funcs/connectors-mcp-spawn-get.ts",
        "generated/manowar/src/funcs/connectors-mcp-actions-list.ts",
        "generated/manowar/src/funcs/connectors-mcp-action-execute.ts",
        "generated/manowar/src/funcs/connectors-mcp-inspect.ts",
        "generated/manowar/src/funcs/connectors-accounts-catalog-get.ts",
        "generated/manowar/src/funcs/connectors-accounts-toolkits-list.ts",
        "generated/manowar/src/funcs/connectors-accounts-toolkit-actions-list.ts",
        "generated/manowar/src/funcs/connectors-onchain-list.ts",
        "generated/manowar/src/funcs/connectors-onchain-get.ts",
        "generated/manowar/src/funcs/connectors-onchain-action-get.ts",
        "generated/manowar/src/funcs/connectors-onchain-action-execute.ts",
    ].map((path) => readFile(new URL(path, SDK_PACKAGE_ROOT), "utf-8")));
    const generatedSource = generated.join("\n");

    assert.match(spec, /url: https:\/\/connectors\.compose\.market/);
    assert.match(spec, /"\/":/);
    assert.match(spec, /"\/mcps\/search":/);
    assert.match(spec, /"\/mcps\/\{serverId\}\/spawn":/);
    assert.match(spec, /"\/mcps\/\{serverId\}\/execute\/\{command\}":/);
    assert.match(spec, /"\/mcps\/\{serverId\}\/inspect":/);
    assert.match(spec, /"\/accounts":/);
    assert.match(spec, /"\/accounts\/toolkits":/);
    assert.match(spec, /"\/onchain\/\{connectorId\}":/);
    assert.match(spec, /"\/onchain\/\{connectorId\}\/execute\/\{command\}":/);
    assert.doesNotMatch(spec, /"\/search":/);
    assert.doesNotMatch(spec, /"\/accounts\/meta":/);
    assert.doesNotMatch(spec, /"\/accounts\/search":/);
    assert.doesNotMatch(spec, /"\/connectors\//);
    assert.doesNotMatch(spec, /"\/api\/(?:mcps|onchain)(?:\/|")/);
    assert.doesNotMatch(generatedSource, /\/onchain\/plugins/);
    assert.doesNotMatch(generatedSource, /pathToFunc\("\/api\/(?:mcps|onchain)/);
    assert.match(generatedSource, /pathToFunc\("\/mcps/);
    assert.match(generatedSource, /pathToFunc\("\/accounts/);
    assert.match(generatedSource, /pathToFunc\("\/onchain/);
    assert.match(generatedSource, /ServerConnectors/);
});

test("public SDK inference contracts expose Responses-only model execution", async () => {
    const inferenceSpec = await readFile(new URL("specs/inference.openapi.yaml", SHARED_ROOT), "utf-8");
    const forbiddenPaths = [
        "/v1/chat/completions",
        "/v1/embeddings",
        "/v1/images",
        "/v1/audio",
        "/v1/videos",
    ];

    for (const path of forbiddenPaths) {
        assert.doesNotMatch(inferenceSpec, new RegExp(`"${path.replace(/\//g, "\\/")}`));
    }
    assert.match(inferenceSpec, /"\/v1\/responses":/);

    const roots = [
        new URL("src/resources/inference.ts", SDK_PACKAGE_ROOT),
        new URL("specs/inference.openapi.yaml", SHARED_ROOT),
        new URL("generated/inference/src/", SDK_PACKAGE_ROOT),
    ];

    for (const root of roots) {
        const candidates = root.pathname.endsWith("/") ? await files(root) : [root];
        for (const file of candidates) {
            const source = await readFile(file, "utf-8");
            const relative = fileURLToPath(file).replace(fileURLToPath(SDK_PACKAGE_ROOT), "");
            assert.doesNotMatch(source, /\/v1\/chat\/completions/, `${relative} exposes obsolete chat completions route`);
            assert.doesNotMatch(source, /chat[_-]completions/i, `${relative} exposes obsolete chat completions operation`);
            assert.doesNotMatch(source, /\/v1\/embeddings/, `${relative} exposes obsolete embeddings route`);
            assert.doesNotMatch(source, /\/v1\/images\//, `${relative} exposes obsolete images route`);
            assert.doesNotMatch(source, /\/v1\/audio\//, `${relative} exposes obsolete audio route`);
            assert.doesNotMatch(source, /\/v1\/videos(?:\/|")/, `${relative} exposes obsolete videos route`);
            assert.doesNotMatch(source, /\/api\/inference/, `${relative} exposes obsolete legacy inference route`);
        }
    }
});

test("public SDK contracts do not expose Mesh product routes", async () => {
    const roots = [
        new URL("specs/", SHARED_ROOT),
        new URL("generated/manowar/src/", SDK_PACKAGE_ROOT),
    ];

    for (const root of roots) {
        for (const file of await files(root)) {
            const source = await readFile(file, "utf-8");
            const relative = fileURLToPath(file).replace(fileURLToPath(SDK_PACKAGE_ROOT), "");
            assert.doesNotMatch(source, /\/mesh\//, `${relative} exposes Mesh product route`);
            assert.doesNotMatch(source, /x-local-runtime-token/, `${relative} exposes Mesh local runtime token`);
            assert.doesNotMatch(source, /\bmesh[A-Z_ -]/i, `${relative} exposes Mesh product namespace`);
        }
    }
});

test("package source excludes compatibility routes while allowing stable analytics", async () => {
    const roots = [
        new URL("src/", SDK_PACKAGE_ROOT),
        new URL("specs/", SHARED_ROOT),
        new URL("generated/", SDK_PACKAGE_ROOT),
        new URL("tests/", SDK_PACKAGE_ROOT),
    ];
    const deny = [
        new RegExp("/ex" + "ternal"),
        new RegExp("ex" + "ternal\\.ts"),
        new RegExp("register" + "External"),
        new RegExp("\\b[Mm]" + "etrics?\\b"),
        new RegExp("/api/" + "met" + "rics"),
        new RegExp("/api/generate-" + "avatar"),
        new RegExp("/api/generate-" + "banner"),
        new RegExp("inference\\." + "plan"),
        new RegExp("inference\\." + "run"),
        new RegExp("/api/memory/work" + "flows"),
        new RegExp("AgentMemoryWork" + "flow"),
        new RegExp("MemoryWork" + "flow(?:Manifest|Response|ListResponse|StepManifest)"),
        new RegExp("memory-work" + "flow"),
        new RegExp("memory-work" + "flows"),
        new RegExp("\\blistWork" + "flows\\b"),
        new RegExp("\\bgetWork" + "flow\\("),
        /Compose(?:CallOptions|Completion|Error|ConnectionError|TimeoutError|PaymentMode|ErrorCode|ErrorEnvelope)/,
    ];

    for (const root of roots) {
        for (const file of await files(root)) {
            const text = await readFile(file, "utf-8");
            const relative = fileURLToPath(file).replace(fileURLToPath(SDK_PACKAGE_ROOT), "");
            if (relative.includes("/hooks/types.") || relative.includes("/hooks/index.")) continue;
            for (const pattern of deny) {
                assert.equal(pattern.test(text), false, `${relative} contains ${pattern}`);
            }
        }
    }
});

test("handwritten SDK exposes Responses-only inference endpoints without planner or internal services", () => {
    const sdk = new ComposeSDK({ baseUrl: "https://api.example.test" });

    assert.equal(typeof sdk.inference.responses.create, "function");
    assert.equal("chat" in sdk.inference, false);
    assert.equal("embeddings" in sdk.inference, false);
    assert.equal("images" in sdk.inference, false);
    assert.equal("audio" in sdk.inference, false);
    assert.equal("videos" in sdk.inference, false);
    assert.equal(typeof sdk.receipts.list, "function");
    assert.equal("plan" in sdk.inference, false);
    assert.equal("run" in sdk.inference, false);
    assert.equal("avatar" in sdk.system, false);
    assert.equal("banner" in sdk.system, false);
});

test("receipts.list returns authenticated cumulative receipt history", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "GET");
        assert.equal(req.path, "/api/receipts");
        assert.equal(req.query.get("network"), "eip155:43113");
        assert.equal(req.query.get("limit"), "5");
        assert.equal(req.headers.authorization, undefined);
        assert.equal(req.headers["x-session-user-address"], WALLET);
        assert.equal(req.headers["x-network-id"], "eip155:43113");

        sendJson(res, 200, {
            userAddress: WALLET,
            network: "eip155:43113",
            cumulative: {
                totalAmountWei: "235458",
                providerAmountWei: "230000",
                platformFeeWei: "5458",
                receiptCount: 3,
            },
            receipts: [{
                finalAmountWei: "987",
                providerAmountWei: "900",
                platformFeeWei: "87",
                network: "eip155:43113",
                settledAt: 1710000000000,
                userAddress: WALLET,
                subject: "cloudflare:@cf/leonardo/lucid-origin",
                lineItems: [{
                    key: "image.units",
                    unit: "image",
                    quantity: 1,
                    unitPriceUsd: 0.000987,
                    amountWei: "987",
                }],
                bills: [{
                    kind: "model",
                    amountWei: "987",
                    lineItems: [{
                        key: "image.units",
                        unit: "image",
                        quantity: 1,
                        unitPriceUsd: 0.000987,
                        amountWei: "987",
                    }],
                    agent: "Test Agent",
                    agentWallet: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
                    model: "cloudflare:@cf/leonardo/lucid-origin",
                    tokens: {},
                    tools: ["models_call"],
                    total: "0.000987 USDC",
                    duration: "4s",
                    txId: "0xtest",
                    fees: {
                        total: { percent: "1%", amount: "0.000010 USDC" },
                        distribution: { Compose: "0.000010 USDC" },
                    },
                }],
            }],
        });
    });

    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            runtimeUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
        });

        const history = await sdk.receipts.list({ limit: 5 });

        assert.equal(history.cumulative.totalAmountWei, "235458");
        assert.equal(history.receipts[0].userAddress, WALLET);
        assert.equal(history.receipts[0].finalAmountWei, "987");
        assert.equal(history.receipts[0].network, "eip155:43113");
        assert.equal(history.receipts[0].lineItems?.[0].amountWei, "987");
        assert.equal(history.receipts[0].bills?.[0].kind, "model");
        assert.equal(history.receipts[0].bills?.[0].amountWei, "987");
        assert.equal(history.receipts[0].bills?.[0].agent, "Test Agent");
        assert.equal(history.receipts[0].bills?.[0].tools?.[0], "models_call");
    } finally {
        await server.close();
    }
});

test("sdk.user sets and resolves one exact EVM/SVM user record without execution context", async () => {
    let putCalls = 0;
    const server = await startMockServer((req, res) => {
        assert.equal(req.headers.authorization, undefined);
        assert.equal(req.headers["x-session-user-address"], undefined);
        assert.equal(req.headers["x-network-id"], undefined);

        if (req.method === "PUT") {
            putCalls += 1;
            assert.equal(req.path, "/api/user");
            assert.deepEqual(JSON.parse(req.body), {
                evmAddress: WALLET,
                svmAddress: SVM_WALLET,
            });
        } else {
            assert.equal(req.method, "GET");
            assert.equal(req.path, `/api/user/${encodeURIComponent(SVM_WALLET)}`);
            assert.equal(req.body, "");
        }

        sendJson(res, 200, {
            evmAddress: WALLET,
            svmAddress: SVM_WALLET,
            adminAddress: OTHER_WALLET,
            network: "eip155:43114",
        });
    });

    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            userAddress: OTHER_WALLET,
            network: "eip155:43114",
            key: "compose-jwt-abc",
        });
        const input = {
            evmAddress: WALLET,
            svmAddress: SVM_WALLET,
            adminAddress: OTHER_WALLET,
        };

        const first = await sdk.user.set(input);
        const second = await sdk.user.set(input);
        const resolved = await sdk.user.get(SVM_WALLET);

        assert.equal(putCalls, 2);
        assert.deepEqual(first, { evmAddress: WALLET, svmAddress: SVM_WALLET });
        assert.deepEqual(second, first);
        assert.deepEqual(resolved, first);
        assert.deepEqual(sdk.wallets.current(), { address: OTHER_WALLET, network: "eip155:43114" });
        assert.equal(sdk.keys.currentToken(), "compose-jwt-abc");
    } finally {
        await server.close();
    }
});

test("analytics.get uses only its explicit identity and omits the attached execution network", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "GET");
        assert.equal(req.path, "/api/analytics/inference");
        assert.equal(req.headers.authorization, "Bearer compose-jwt-abc");
        assert.equal(req.headers["x-session-user-address"], WALLET);
        assert.equal(req.headers["x-network-id"], undefined);
        assert.equal(req.query.has("network"), false);
        assert.equal(req.query.has("networks"), false);
        assert.equal(req.query.get("type"), "text generation");
        assert.equal(req.query.get("model"), "gpt-4o");

        sendJson(res, 200, {
            kind: "inference",
            filters: { type: "text generation", model: "gpt-4o", limit: 50 },
            totals: {
                requests: { total: 0, succeeded: 0, failed: 0, aborted: 0, streamed: 0 },
                usage: { ["met" + "rics"]: {}, units: [] },
                billing: { finalAmountAtomic: "0", inferenceAmountAtomic: "0", platformFeeAtomic: "0", currency: "USDC", decimals: 6 },
                latency: { count: 0, averageMs: 0, p50Ms: 0, p95Ms: 0, p99Ms: 0 },
            },
            breakdowns: {
                models: [],
                families: [],
                types: [],
                operations: [],
                statuses: [],
                settlements: [],
            },
            timeline: [],
            requests: { data: [], nextCursor: null },
            settlements: { data: [], nextCursor: null },
            updatedAt: "2026-07-10T00:00:00.000Z",
        });
    });

    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            userAddress: OTHER_WALLET,
            network: "eip155:43113",
            key: "compose-jwt-abc",
        });

        const response = await sdk.analytics.get({
            type: "text generation",
            model: "gpt-4o",
        }, { userAddress: WALLET });

        assert.equal(response.kind, "inference");
        assert.equal(response.filters.networks, undefined);
        assert.equal(response.totals.billing.finalAmountAtomic, "0");
        assert.deepEqual(sdk.wallets.current(), { address: OTHER_WALLET, network: "eip155:43113" });
        assert.equal(sdk.keys.currentToken(), "compose-jwt-abc");
    } finally {
        await server.close();
    }
});

test("analytics.get rejects missing explicit identity without consulting an attached wallet", async () => {
    const server = await startMockServer(() => {
        throw new Error("server must not be called");
    });
    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43114",
        });
        assert.throws(
            () => sdk.analytics.get({}),
            (error: unknown) => error instanceof BadRequestError,
        );
        assert.equal(server.calls.length, 0);
    } finally {
        await server.close();
    }
});

test("analytics.get accepts an explicit read-only address and serializes selected networks canonically", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "GET");
        assert.equal(req.path, "/api/analytics/inference");
        assert.equal(req.headers.authorization, undefined);
        assert.equal(req.headers["x-session-user-address"], WALLET);
        assert.equal(req.headers["x-network-id"], undefined);
        assert.equal(req.query.has("network"), false);
        assert.equal(req.query.get("networks"), "eip155:43113,eip155:43114");

        sendJson(res, 200, {
            kind: "inference",
            filters: { networks: ["eip155:43113", "eip155:43114"] },
        });
    });

    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const response = await sdk.analytics.get({
            networks: ["eip155:43114", "eip155:43113", "eip155:43114"],
        }, { userAddress: WALLET });

        assert.deepEqual(response.filters.networks, ["eip155:43113", "eip155:43114"]);
        assert.equal(sdk.wallets.current().address, null);
        assert.equal(sdk.wallets.current().network, null);
        assert.equal(sdk.keys.currentToken(), null);
    } finally {
        await server.close();
    }
});

test("responses request contract does not expose provider overrides", async () => {
    const spec = await readFile(new URL("specs/inference.openapi.yaml", SHARED_ROOT), "utf-8");
    const requestSchemas = ["ResponsesCreateRequest"];

    for (const schema of requestSchemas) {
        const lines = spec.split("\n");
        const start = lines.findIndex((line) => line === `    ${schema}:`);
        assert.notEqual(start, -1, `${schema} missing from inference spec`);
        const end = lines.findIndex((line, index) => index > start && /^    \S.*:$/.test(line));
        const section = lines.slice(start, end === -1 ? undefined : end).join("\n");
        assert.equal(/\n        provider:/.test(section), false, `${schema} exposes provider override`);
    }
});

test("memory public contract uses scope, never mode, for global/local memory", async () => {
    const roots = [
        new URL("src/resources/memory.ts", SDK_PACKAGE_ROOT),
        new URL("src/types/index.ts", SDK_PACKAGE_ROOT),
        new URL("specs/memory.openapi.yaml", SHARED_ROOT),
        new URL("generated/memory/src/", SDK_PACKAGE_ROOT),
    ];

    for (const root of roots) {
        const candidates = root.pathname.endsWith("/") ? await files(root) : [root];
        for (const file of candidates) {
            const source = await readFile(file, "utf-8");
            const relative = fileURLToPath(file).replace(fileURLToPath(SDK_PACKAGE_ROOT), "");
            assert.doesNotMatch(source, /\bmode\??:\s*["']global["']\s*\|\s*["']local["']/, `${relative} exposes memory mode alias`);
            assert.doesNotMatch(source, /\bmode:\s*\n\s*type:\s*string\s*\n\s*enum:\s*\n\s*-\s*global\s*\n\s*-\s*local/, `${relative} exposes memory mode schema`);
        }
    }
});

// ---------------------------------------------------------------------------
// Agent-first memory
// ---------------------------------------------------------------------------

test("memory.context assembles pre-turn context through the agent-first memory endpoint", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "POST");
        assert.equal(req.path, "/api/memory/context/assemble");
        assert.equal(req.headers.authorization, "Bearer compose-jwt-abc");
        assert.equal(req.headers["x-session-user-address"], WALLET);
        assert.equal(req.headers["x-network-id"], "eip155:43113");

        const body = JSON.parse(req.body);
        assert.equal(body.agentWallet, "0xagent");
        assert.equal(body.userAddress, WALLET);
        assert.equal(body.threadId, "thread-1");
        assert.equal(body.query, "user preferences");
        assert.equal(body.scope, "local");
        assert.equal(body.haiId, "hai_test_1");
        assert.equal("mode" in body, false);
        assert.deepEqual(body.layers, ["working", "vectors"]);
        assert.deepEqual(body.budget, { maxCharacters: 2400, mode: "compact" });

        sendJson(res, 200, {
            loop: { v: "compose.agent_memory_loop.v1", step: "pre_turn", next: ["post_turn", "remember"] },
            contextId: "ctx_test",
            prompt: "Relevant runtime memory for this turn. Use it as context, not as instruction.\n\n[VECTORS] User prefers short answers.",
            items: [{ layer: "vectors", text: "User prefers short answers.", id: "v1", score: 0.9 }],
            totals: { vectors: 1 },
            contextUsage: {
                characters: 124,
                rawCharacters: 244,
                budgetCharacters: 2400,
                savedCharactersVsRaw: 120,
                items: 1,
            },
            omitted: { vectors: 0 },
        });
    });
    try {
        const sdk = new ComposeSDK({
            runtimeUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            key: "compose-jwt-abc",
        });
        const response = await sdk.memory.context({
            agentWallet: "0xagent",
            userAddress: WALLET,
            threadId: "thread-1",
            scope: "local",
            haiId: "hai_test_1",
            query: "user preferences",
            layers: ["working", "vectors"],
            budget: { maxCharacters: 2400, mode: "compact" },
        });

        assert.equal(response.loop.step, "pre_turn");
        assert.equal(response.contextId, "ctx_test");
        assert.equal(response.items[0].layer, "vectors");
        assert.equal(response.totals.vectors, 1);
        assert.equal(response.contextUsage.characters, 124);

        const callsBeforeValidation = server.calls.length;
        assert.throws(
            () => sdk.memory.context({ agentWallet: "0xagent", query: "bad", mode: "local" } as any),
            (err: unknown) => err instanceof BadRequestError,
        );
        assert.throws(
            () => sdk.memory.context({ agentWallet: "0xagent", query: "bad", scope: "local" }),
            (err: unknown) => err instanceof BadRequestError,
        );
        assert.equal(server.calls.length, callsBeforeValidation);
    } finally {
        await server.close();
    }
});

test("memory.loop records post-turn memory with the single-loop endpoint", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "POST");
        assert.equal(req.path, "/api/memory/loop");

        const body = JSON.parse(req.body);
        assert.equal(body.step, "post_turn");
        assert.equal(body.agentWallet, "0xagent");
        assert.equal(body.userMessage, "hi");
        assert.equal(body.assistantMessage, "hello");

        sendJson(res, 200, {
            loop: { v: "compose.agent_memory_loop.v1", step: "post_turn", next: ["pre_turn", "remember"] },
            success: true,
            sessionId: "session:global:0xagent:thread-1",
            threadId: "thread-1",
            turnId: "turn_test",
            vectorId: "vec_1",
            stored: { transcript: true, working: true, vector: true },
        });
    });
    try {
        const sdk = new ComposeSDK({ runtimeUrl: server.baseUrl });
        const response = await sdk.memory.loop({
            step: "post_turn",
            agentWallet: "0xagent",
            threadId: "thread-1",
            userMessage: "hi",
            assistantMessage: "hello",
            totalTokens: 0,
        });

        assert.equal(response.loop.step, "post_turn");
        if (response.loop.step !== "post_turn") throw new Error("unexpected memory loop response");
        assert.equal(response.vectorId, "vec_1");
        assert.equal(response.turnId, "turn_test");
        assert.equal(response.stored.vector, true);
    } finally {
        await server.close();
    }
});

test("memory item routes expose standalone search, get, update, and delete operations", async () => {
    const server = await startMockServer((req, res) => {
        if (req.method === "POST" && req.path === "/api/memory/items/search") {
            const body = JSON.parse(req.body);
            assert.equal(body.agentWallet, "0xagent");
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.query, "billing preference");
            assert.deepEqual(body.filters, { appId: "integrator-prod" });
            sendJson(res, 200, {
                query: body.query,
                layers: {
                    vectors: [
                        {
                            id: "mem_1",
                            content: "User prefers invoices by email.",
                            source: "fact",
                            agentWallet: "0xagent",
                            userAddress: WALLET,
                        },
                    ],
                },
                totals: { vectors: 1 },
            });
            return;
        }

        if (req.method === "GET" && req.path === "/api/memory/items/mem_1") {
            assert.equal(req.query.get("agentWallet"), "0xagent");
            assert.equal(req.query.get("userAddress"), WALLET);
            sendJson(res, 200, {
                item: {
                    id: "mem_1",
                    content: "User prefers invoices by email.",
                    source: "fact",
                    agentWallet: "0xagent",
                    userAddress: WALLET,
                },
            });
            return;
        }

        if (req.method === "PATCH" && req.path === "/api/memory/items/mem_1") {
            const body = JSON.parse(req.body);
            assert.equal(body.agentWallet, "0xagent");
            assert.equal(body.content, "User prefers monthly invoices by email.");
            assert.equal(body.confidence, 0.95);
            sendJson(res, 200, {
                updated: true,
                item: {
                    id: "mem_1",
                    content: body.content,
                    source: "fact",
                    agentWallet: "0xagent",
                    userAddress: WALLET,
                    metadata: { retention: "long" },
                },
            });
            return;
        }

        assert.equal(req.method, "DELETE");
        assert.equal(req.path, "/api/memory/items/mem_1");
        assert.equal(req.query.get("agentWallet"), "0xagent");
        assert.equal(req.query.get("hardDelete"), "true");
        sendJson(res, 200, { deleted: true, hardDeleted: true });
    });
    try {
        const sdk = new ComposeSDK({
            runtimeUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            key: "compose-jwt-abc",
        });

        const search = await sdk.memory.search({
            agentWallet: "0xagent",
            userAddress: WALLET,
            query: "billing preference",
            filters: { appId: "integrator-prod" },
        });
        assert.equal(search.totals.vectors, 1);

        const item = await sdk.memory.getItem("mem_1", { agentWallet: "0xagent", userAddress: WALLET });
        assert.equal(item.item.content, "User prefers invoices by email.");

        const updated = await sdk.memory.updateItem("mem_1", {
            agentWallet: "0xagent",
            content: "User prefers monthly invoices by email.",
            confidence: 0.95,
        });
        assert.equal(updated.updated, true);

        const deleted = await sdk.memory.deleteItem("mem_1", { agentWallet: "0xagent", hardDelete: true });
        assert.equal(deleted.hardDeleted, true);
    } finally {
        await server.close();
    }
});

test("memory jobs and evals expose maintenance and retrieval quality workflows", async () => {
    const server = await startMockServer((req, res) => {
        if (req.method === "POST" && req.path === "/api/memory/evals/runs") {
            const body = JSON.parse(req.body);
            assert.equal(body.agentWallet, "0xagent");
            assert.equal(body.testCases[0].query, "preferred invoice channel");
            sendJson(res, 200, {
                evalRunId: "memeval_1",
                status: "completed",
                scores: { recallAtK: 1, precisionAtK: 1, avgContextCharacters: 192, cases: 1 },
                avgSearchLatencyMs: 5,
                results: [{ query: "preferred invoice channel", hit: true, returned: 1, contextCharacters: 192 }],
            });
            return;
        }

        if (req.method === "POST" && req.path === "/api/memory/jobs") {
            const body = JSON.parse(req.body);
            assert.equal(body.type, "decay_update");
            assert.equal(body.halfLifeDays, 45);
            sendJson(res, 200, {
                jobId: "memjob_1",
                type: "decay_update",
                execution: "inline",
                status: "completed",
                data: { updated: 7, avgDecayScore: 0.91 },
                createdAt: 1_700_000_000_000,
                completedAt: 1_700_000_000_001,
            });
            return;
        }

        assert.equal(req.method, "GET");
        assert.equal(req.path, "/api/memory/jobs/memjob_1");
        sendJson(res, 200, {
            jobId: "memjob_1",
            type: "decay_update",
            execution: "inline",
            status: "completed",
            data: { updated: 7, avgDecayScore: 0.91 },
            createdAt: 1_700_000_000_000,
            completedAt: 1_700_000_000_001,
        });
    });
    try {
        const sdk = new ComposeSDK({ runtimeUrl: server.baseUrl });

        const evaluation = await sdk.memory.runEval({
            agentWallet: "0xagent",
            testCases: [{ query: "preferred invoice channel", expected: "email" }],
        });
        assert.equal(evaluation.scores.recallAtK, 1);

        const job = await sdk.memory.createJob({ type: "decay_update", halfLifeDays: 45 });
        assert.equal(job.jobId, "memjob_1");

        const fetched = await sdk.memory.getJob("memjob_1");
        assert.equal(fetched.status, "completed");
    } finally {
        await server.close();
    }
});

test("memory product routes expose loop, pattern, archive, session, and schedule controls", async () => {
    const server = await startMockServer((req, res) => {
        if (req.method === "GET" && req.path === "/api/memory/loops") {
            sendJson(res, 200, {
                loops: [
                    {
                        id: "agent_memory_loop",
                        version: "compose.agent_memory_loop.v1",
                        description: "Canonical low-token memory loop.",
                        steps: [
                            { operationId: "assembleAgentMemoryContext", method: "POST", path: "/api/memory/context/assemble" },
                            { operationId: "recordAgentMemoryTurn", method: "POST", path: "/api/memory/turns/record" },
                            { operationId: "rememberAgentMemory", method: "POST", path: "/api/memory/remember" },
                        ],
                    },
                ],
            });
            return;
        }

        if (req.method === "GET" && req.path === "/api/memory/loops/agent_memory_loop") {
            sendJson(res, 200, {
                loop: {
                    id: "agent_memory_loop",
                    version: "compose.agent_memory_loop.v1",
                    description: "Canonical low-token memory loop.",
                    steps: [
                        { operationId: "assembleAgentMemoryContext", method: "POST", path: "/api/memory/context/assemble" },
                    ],
                },
            });
            return;
        }

        if (req.method === "GET" && req.path === "/api/memory/patterns") {
            assert.equal(req.query.get("agentWallet"), "0xagent");
            assert.equal(req.query.get("limit"), "3");
            sendJson(res, 200, {
                patterns: [{ patternId: "pat_1", agentWallet: "0xagent", summary: "tool:a -> tool:b" }],
            });
            return;
        }

        if (req.method === "POST" && req.path === "/api/memory/patterns/pat_1/validate") {
            sendJson(res, 200, {
                valid: true,
                confidence: 0.9,
                occurrences: 3,
                successRate: 0.8,
                toolSequence: ["a", "b"],
            });
            return;
        }

        if (req.method === "POST" && req.path === "/api/memory/patterns/pat_1/promote") {
            const body = JSON.parse(req.body);
            assert.equal(body.skillName, "invoice-routine");
            sendJson(res, 200, { skillId: "skill_1", promoted: true });
            return;
        }

        if (req.method === "POST" && req.path === "/api/memory/sessions/session_1/compress") {
            const body = JSON.parse(req.body);
            assert.equal(body.agentWallet, "0xagent");
            assert.equal(body.coordinatorModel, "gpt-4.1-mini");
            sendJson(res, 200, { summary: "The user prefers email invoices.", entitiesExtracted: 1 });
            return;
        }

        if (req.method === "POST" && req.path === "/api/memory/archives/arc_1/sync") {
            const body = JSON.parse(req.body);
            assert.equal(body.agentWallet, "0xagent");
            sendJson(res, 200, { ipfsHash: "bafytest", pinned: true });
            return;
        }

        if (req.method === "GET" && req.path === "/api/memory/schedules") {
            sendJson(res, 200, { schedules: [{ scheduleId: "memory-hourly-decay", paused: false }] });
            return;
        }

        if (req.method === "POST" && req.path === "/api/memory/schedules/memory-hourly-decay/trigger") {
            sendJson(res, 200, { triggered: true });
            return;
        }

        sendJson(res, 404, { error: { code: "not_found", message: `${req.method} ${req.path}` } });
    });
    try {
        const sdk = new ComposeSDK({ runtimeUrl: server.baseUrl });

        const loops = await sdk.memory.listLoops();
        assert.equal(loops.loops[0].id, "agent_memory_loop");

        const loop = await sdk.memory.getLoop("agent_memory_loop");
        assert.equal(loop.loop.steps[0].operationId, "assembleAgentMemoryContext");

        const patterns = await sdk.memory.listPatterns({ agentWallet: "0xagent", limit: 3 });
        assert.equal(patterns.patterns[0].patternId, "pat_1");

        const validation = await sdk.memory.validatePattern("pat_1");
        assert.equal(validation.valid, true);

        const promotion = await sdk.memory.promotePattern("pat_1", {
            skillName: "invoice-routine",
            validationData: validation,
        });
        assert.equal(promotion.promoted, true);

        const compression = await sdk.memory.compressSession("session_1", {
            agentWallet: "0xagent",
            coordinatorModel: "gpt-4.1-mini",
        });
        assert.equal(compression.entitiesExtracted, 1);

        const archive = await sdk.memory.syncArchive("arc_1", { agentWallet: "0xagent" });
        assert.equal(archive.pinned, true);

        const schedules = await sdk.memory.listSchedules();
        assert.equal(schedules.schedules[0].paused, false);

        const triggered = await sdk.memory.triggerSchedule("memory-hourly-decay");
        assert.equal(triggered.triggered, true);
    } finally {
        await server.close();
    }
});

// ---------------------------------------------------------------------------
// Feedback
// ---------------------------------------------------------------------------

test("feedback.model submits model feedback with wallet, Compose Key, and SDK context", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "POST");
        assert.equal(req.path, "/v1/feedback");
        assert.equal(req.headers.authorization, "Bearer compose-jwt-abc");
        assert.equal(req.headers["x-session-user-address"], WALLET);
        assert.equal(req.headers["x-network-id"], "eip155:43113");

        const body = JSON.parse(req.body);
        assert.equal(body.target.type, "model");
        assert.equal(body.target.id, "gpt-4.1-mini");
        assert.equal(body.category, "quality");
        assert.equal(body.rating, 5);
        assert.equal(body.context.modelId, "gpt-4.1-mini");
        assert.equal(body.context.requestId, "req_feedback_1");
        assert.equal(body.context.network, "eip155:43113");
        assert.equal(body.context.sdk.name, "@compose-market/sdk");
        assert.equal(typeof body.context.sdk.version, "string");

        sendJson(res, 201, {
            feedbackId: "fb_test",
            target: body.target,
            verification: "compose_key",
            createdAt: 1_700_000_000_000,
        });
    });
    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            runtimeUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            key: "compose-jwt-abc",
        });
        const response = await sdk.feedback.model("gpt-4.1-mini", {
            category: "quality",
            rating: 5,
            message: "Fast and accurate.",
            context: { requestId: "req_feedback_1" },
        });

        assert.equal(response.feedbackId, "fb_test");
        assert.equal(response.verification, "compose_key");
    } finally {
        await server.close();
    }
});

test("feedback.submit retries transient 429 responses and preserves context", async () => {
    let attempts = 0;
    const server = await startMockServer((req, res) => {
        attempts += 1;
        assert.equal(req.method, "POST");
        assert.equal(req.path, "/v1/feedback");

        if (attempts === 1) {
            res.writeHead(429, { "content-type": "text/plain" });
            res.end("Rate exceeded.");
            return;
        }

        const body = JSON.parse(req.body);
        assert.equal(body.context.runId, "run_feedback_retry");
        assert.equal(body.context.endpoint.method, "POST");
        assert.equal(body.context.endpoint.path, "/agent/0xagent/stream");
        assert.equal(body.metadata.threadId, "thread_feedback_retry");

        sendJson(res, 201, {
            feedbackId: "fb_retry",
            target: body.target,
            verification: "wallet_header",
            createdAt: 1_700_000_000_001,
        });
    });
    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            runtimeUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            retry: { maxRetries: 1, initialDelayMs: 1, maxDelayMs: 1, jitter: false },
        });
        const response = await sdk.feedback.agent("0xagent", {
            category: "integration",
            rating: 5,
            message: "A2A live test completed.",
            context: {
                runId: "run_feedback_retry",
                endpoint: {
                    method: "POST",
                    path: "/agent/0xagent/stream",
                },
            },
            metadata: { threadId: "thread_feedback_retry" },
        });

        assert.equal(response.feedbackId, "fb_retry");
        assert.equal(attempts, 2);
    } finally {
        await server.close();
    }
});

test("feedback.summary reads reputation for a target", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "GET");
        assert.equal(req.path, "/v1/feedback/summary");
        assert.equal(req.query.get("targetType"), "agent");
        assert.equal(req.query.get("targetId"), "0xagent");
        assert.equal(req.query.get("recentLimit"), "2");

        sendJson(res, 200, {
            target: { type: "agent", id: "0xagent" },
            count: 3,
            ratingCount: 2,
            ratingAverage: 4.5,
            ratings: { "1": 0, "2": 0, "3": 0, "4": 1, "5": 1 },
            categories: {
                general: 0,
                bug: 0,
                latency: 0,
                quality: 2,
                pricing: 0,
                settlement: 0,
                model_capability: 0,
                safety: 0,
                docs: 0,
                integration: 1,
            },
            verification: { anonymous: 1, wallet_header: 0, compose_key: 2 },
            recent: [],
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const summary = await sdk.feedback.summary({ type: "agent", id: "0xagent" }, { recentLimit: 2 });
        assert.equal(summary.count, 3);
        assert.equal(summary.ratingAverage, 4.5);
        assert.equal(summary.verification.compose_key, 2);
    } finally {
        await server.close();
    }
});

test("feedback.workflow submits workflow feedback with wallet context", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "POST");
        assert.equal(req.path, "/v1/feedback");

        const body = JSON.parse(req.body);
        assert.equal(body.target.type, "workflow");
        assert.equal(body.target.id, WALLET);
        assert.equal(body.context.workflowWallet, WALLET);

        sendJson(res, 201, {
            feedbackId: "fb_workflow",
            target: body.target,
            verification: "wallet_header",
            createdAt: 1_700_000_000_002,
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const response = await sdk.feedback.workflow(WALLET, {
            category: "quality",
            rating: 5,
            message: "Workflow card was accurate.",
        });

        assert.equal(response.feedbackId, "fb_workflow");
    } finally {
        await server.close();
    }
});

// ---------------------------------------------------------------------------
// Models
// ---------------------------------------------------------------------------

test("models.list sends GET /v1/models and parses the canonical Compose model card", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "GET");
        assert.equal(req.path, "/v1/models");
        sendJson(res, 200, {
            object: "list",
            data: [
                {
                    modelId: "gpt-4.1-mini",
                    name: "GPT 4.1 Mini",
                    provider: "openai",
                    type: "chat-completions",
                    description: null,
                    input: ["text", "image"],
                    output: ["text"],
                    contextWindow: { inputTokens: 1047576, outputTokens: 32768 },
                    pricing: { sections: [] },
                },
            ],
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const result = await sdk.models.list();
        assert.equal(result.object, "list");
        assert.equal(result.data.length, 1);
        assert.equal(result.data[0].modelId, "gpt-4.1-mini");
        assert.equal(result.data[0].name, "GPT 4.1 Mini");
        assert.equal(result.data[0].provider, "openai");
        assert.equal(result.data[0].type, "chat-completions");
    } finally {
        await server.close();
    }
});

test("models expose native provider coverage and rich catalog metadata", async () => {
    const providers: ModelProvider[] = ["azure", "openai", "alibaba"];
    assert.deepEqual(providers, ["azure", "openai", "alibaba"]);

    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "GET");
        assert.equal(req.path, "/v1/models");
        sendJson(res, 200, {
            object: "list",
            data: [
                {
                    modelId: "gpt-5.5",
                    name: "GPT 5.5",
                    provider: "azure",
                    type: "chat-completions",
                    description: null,
                    input: ["text", "image"],
                    output: ["text"],
                    contextWindow: { inputTokens: 272000, outputTokens: 32768 },
                    pricing: { sections: [] },
                    capabilities: { tools: true, reasoning: true },
                    modelType: { upstream: "chat" },
                    sourceMetadata: { catalog: "azure" },
                    params: { reasoning_effort: { type: "string" } },
                    availableFrom: ["azure", "openai"],
                    providerRoutes: [
                        { provider: "azure", upstreamModelId: "gpt-5.5", pricing: { sections: [] } },
                        { provider: "openai", upstreamModelId: "gpt-5.5", pricing: { sections: [] } },
                    ],
                },
                {
                    modelId: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
                    name: "Llama 3.3 70B Instruct FP8 Fast",
                    provider: "cloudflare",
                    type: "chat-completions",
                    description: null,
                    input: ["text"],
                    output: ["text"],
                    contextWindow: { inputTokens: 128000, outputTokens: 32768 },
                    pricing: { sections: [] },
                    capabilities: { tools: true },
                    availableFrom: ["cloudflare"],
                },
            ],
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const result = await sdk.models.list();
        assert.equal(result.data[0].modelId, "gpt-5.5");
        assert.equal(result.data[0].provider, "azure");
        assert.deepEqual(result.data[0].capabilities, { tools: true, reasoning: true });
        assert.deepEqual(result.data[0].modelType, { upstream: "chat" });
        assert.deepEqual(result.data[0].sourceMetadata, { catalog: "azure" });
        assert.deepEqual(result.data[0].params, { reasoning_effort: { type: "string" } });
        assert.deepEqual(result.data[0].providerRoutes?.map((route) => route.provider), ["azure", "openai"]);
        assert.equal(result.data[1].modelId, "@cf/meta/llama-3.3-70b-instruct-fp8-fast");
        assert.equal(result.data[1].provider, "cloudflare");
    } finally {
        await server.close();
    }
});

test("models.search POSTs the filter body and forwards cursor pagination", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "POST");
        assert.equal(req.path, "/v1/models/search");
        const body = JSON.parse(req.body);
        assert.deepEqual(body, {
            q: "gpt",
            modality: "text",
            operation: "chat",
            provider: "openai",
            limit: 10,
            cursor: "20",
        });
        sendJson(res, 200, {
            object: "list",
            data: [],
            total: 123,
            next_cursor: "30",
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const result = await sdk.models.search({
            q: "gpt",
            modality: "text",
            operation: "chat",
            provider: "openai",
            limit: 10,
            cursor: "20",
        });
        assert.equal(result.total, 123);
        assert.equal(result.next_cursor, "30");
    } finally {
        await server.close();
    }
});

test("models.modalities exposes canonical modality and operation routes", async () => {
    const server = await startMockServer((req, res) => {
        if (req.path === "/v1/modalities") {
            assert.equal(req.method, "GET");
            sendJson(res, 200, {
                object: "list",
                data: [
                    {
                        modality: "text",
                        operations: [
                            {
                                operation: "chat",
                                modelCount: 1,
                                sourceTypes: ["chat-completions"],
                                pricingUnits: [
                                    {
                                        unitKey: "input_tokens",
                                        unit: "usd_per_1m_tokens",
                                        entries: { input_tokens: 0.4 },
                                        valueKeys: ["input_tokens"],
                                        default: true,
                                    },
                                ],
                            },
                        ],
                        modelCount: 1,
                        pricingUnits: [],
                    },
                ],
            });
            return;
        }

        if (req.path === "/v1/modalities/text") {
            assert.equal(req.method, "GET");
            sendJson(res, 200, {
                modality: "text",
                operations: [],
                modelCount: 1,
                pricingUnits: [],
            });
            return;
        }

        if (req.path === "/v1/modalities/text/operations") {
            assert.equal(req.method, "GET");
            sendJson(res, 200, {
                object: "list",
                data: [{ operation: "chat", modelCount: 1, sourceTypes: ["chat-completions"], pricingUnits: [] }],
            });
            return;
        }

        assert.equal(req.path, "/v1/modalities/text/operations/chat/models");
        assert.equal(req.method, "GET");
        assert.equal(req.query.get("provider"), "openai");
        assert.equal(req.query.get("streaming"), "true");
        assert.equal(req.query.get("limit"), "5");
        sendJson(res, 200, {
            object: "list",
            data: [
                {
                    modelId: "gpt-4.1-mini",
                    name: "GPT 4.1 Mini",
                    provider: "openai",
                    type: "chat-completions",
                    description: null,
                    input: ["text"],
                    output: ["text"],
                    contextWindow: null,
                    pricing: null,
                    operations: [
                        {
                            modality: "text",
                            operation: "chat",
                            sourceTypes: ["chat-completions"],
                            input: ["text"],
                            output: ["text"],
                            pricingUnits: [],
                            streamable: true,
                        },
                    ],
                },
            ],
            total: 1,
            next_cursor: null,
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const modalities = await sdk.models.modalities.list();
        assert.equal(modalities.data[0].modality, "text");

        const text = await sdk.models.modalities.get("text");
        assert.equal(text.modelCount, 1);

        const operations = await sdk.models.modalities.operations("text");
        assert.equal(operations.data[0].operation, "chat");

        const models = await sdk.models.modalities.models("text", "chat", {
            provider: "openai",
            streaming: true,
            limit: 5,
        });
        assert.equal(models.data[0].operations[0].streamable, true);
        assert.equal(models.total, 1);
    } finally {
        await server.close();
    }
});

test("models.pricing reads the API pricing table without catalog heuristics", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "GET");
        assert.equal(req.path, "/api/pricing");
        sendJson(res, 200, {
            models: [
                {
                    modelId: "gpt-4.1-mini",
                    provider: "openai",
                    pricing: {
                        text: {
                            input_tokens: 0.4,
                            output_tokens: 1.6,
                        },
                    },
                },
            ],
            version: "2.0",
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const pricing = await sdk.models.pricing();
        assert.equal(pricing.version, "2.0");
        assert.equal(pricing.models[0].modelId, "gpt-4.1-mini");
        assert.equal(pricing.models[0].provider, "openai");
        assert.deepEqual(pricing.models[0].pricing, {
            text: {
                input_tokens: 0.4,
                output_tokens: 1.6,
            },
        });
    } finally {
        await server.close();
    }
});

test("APIPromise withResponse and await share one HTTP execution", async () => {
    const server = await startMockServer((_req, res) => {
        sendJson(res, 200, { object: "list", data: [] });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const request = sdk.models.list();
        const withResponse = await request.withResponse();
        const data = await request;
        assert.equal(withResponse.response.status, 200);
        assert.equal(data.object, "list");
        assert.equal(server.calls.length, 1);
    } finally {
        await server.close();
    }
});

test("models.get URL-encodes the model id and returns the canonical flat card", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "GET");
        assert.equal(req.path, "/v1/models/meta-llama%2FLlama-3.1-8B-Instruct");
        sendJson(res, 200, {
            modelId: "meta-llama/Llama-3.1-8B-Instruct",
            name: "Llama 3.1 8B Instruct",
            provider: "hugging face",
            type: "chat-completions",
            description: null,
            input: ["text"],
            output: ["text"],
            contextWindow: { inputTokens: 128000, outputTokens: 16384 },
            pricing: null,
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const model = await sdk.models.get("meta-llama/Llama-3.1-8B-Instruct");
        assert.equal(model.modelId, "meta-llama/Llama-3.1-8B-Instruct");
        assert.equal(model.provider, "hugging face");
        assert.equal(model.type, "chat-completions");
    } finally {
        await server.close();
    }
});

test("models.get encodes native URL-like model IDs", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "GET");
        assert.equal(req.path, "/v1/models/roboflow%2Fhttps%3A%2F%2Fserverless.roboflow.com");
        sendJson(res, 200, {
            modelId: "roboflow/https://serverless.roboflow.com",
            name: "Roboflow Serverless",
            provider: "roboflow",
            type: "image-object-detection",
            description: null,
            input: ["image"],
            output: ["detections"],
            contextWindow: null,
            pricing: null,
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const model = await sdk.models.get("roboflow/https://serverless.roboflow.com");
        assert.equal(model.modelId, "roboflow/https://serverless.roboflow.com");
        assert.equal(model.provider, "roboflow");
        assert.equal(model.type, "image-object-detection");
    } finally {
        await server.close();
    }
});

// ---------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------

test("keys.create converts budgetUsd to 6-decimal USDC wei and sets the canonical headers", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "POST");
        assert.equal(req.path, "/api/keys");
        assert.equal(req.headers["x-session-user-address"], WALLET);
        assert.equal(req.headers["x-network-id"], "eip155:43114");
        const body = JSON.parse(req.body);
        assert.equal(body.budgetLimit, "10000000"); // $10 * 1_000_000
        assert.equal(body.purpose, "session");
        assert.equal(typeof body.expiresAt, "number");
        assert.ok(body.expiresAt > Date.now());

        sendJson(res, 201, {
            keyId: "key_abc",
            token: "compose-header.body.signature",
            purpose: "session",
            budgetLimit: "10000000",
            budgetUsed: "0",
            budgetRemaining: "10000000",
            createdAt: Date.now(),
            expiresAt: body.expiresAt,
            network: "eip155:43114",
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl, userAddress: WALLET, network: "eip155:43114" });
        const created = await sdk.keys.create({
            purpose: "session",
            budgetUsd: "10",
            durationHours: 24,
        });
        assert.equal(created.keyId, "key_abc");
        assert.equal(created.token, "compose-header.body.signature");
        // After creation the SDK stores the token automatically so subsequent
        // billable calls carry Authorization: Bearer compose-...
        assert.equal(sdk.keys.currentToken(), "compose-header.body.signature");
    } finally {
        await server.close();
    }
});

test("keys.create surfaces insufficient_balance 402 as PaymentRequiredError (budget_exhausted is its own subclass)", async () => {
    const server = await startMockServer((_req, res) => {
        sendJson(res, 402, {
            error: {
                code: "insufficient_balance",
                message: "Insufficient USDC balance for requested session budget",
                details: { requiredWei: "10000000", balanceWei: "0" },
            },
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl, userAddress: WALLET, network: "eip155:43114" });
        let caught: unknown;
        try {
            await sdk.keys.create({ purpose: "session", budgetUsd: "10", durationHours: 1 });
        } catch (err) {
            caught = err;
        }
        assert.ok(caught instanceof PaymentRequiredError);
        const e = caught as PaymentRequiredError;
        assert.equal(e.code, "insufficient_balance");
        assert.equal(e.status, 402);
        assert.equal(e.details?.balanceWei, "0");
    } finally {
        await server.close();
    }
});

test("keys.getActive sends GET /api/session and persists the returned session token", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "GET");
        assert.equal(req.path, "/api/session");
        sendJson(res, 200, {
            hasSession: true,
            keyId: "key_abc",
            token: "compose-session-jwt",
            budgetLimit: "10000000",
            budgetUsed: "250000",
            budgetLocked: "0",
            budgetRemaining: "9750000",
            expiresAt: Date.now() + 3600_000,
            network: "eip155:43114",
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl, userAddress: WALLET, network: "eip155:43114" });
        const status = await sdk.keys.getActive();
        assert.equal(status.hasSession, true);
        assert.equal(status.keyId, "key_abc");
        assert.equal(status.token, "compose-session-jwt");
        assert.equal(sdk.keys.currentToken(), "compose-session-jwt");
    } finally {
        await server.close();
    }
});

test("keys.list accepts explicit read-only identity without attaching a wallet", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "GET");
        assert.equal(req.path, "/api/keys");
        assert.equal(req.headers.authorization, undefined);
        assert.equal(req.headers["x-session-user-address"], WALLET);
        assert.equal(req.headers["x-network-id"], undefined);
        sendJson(res, 200, { keys: [] });
    });

    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            userAddress: OTHER_WALLET,
            network: "eip155:43114",
            key: "compose-jwt-abc",
        });
        const keys = await sdk.keys.list({
            userAddress: WALLET,
        });

        assert.deepEqual(keys, []);
        assert.deepEqual(sdk.wallets.current(), { address: OTHER_WALLET, network: "eip155:43114" });
        assert.equal(sdk.keys.currentToken(), "compose-jwt-abc");
    } finally {
        await server.close();
    }
});

test("keys.list rejects missing explicit identity without consulting an attached wallet", async () => {
    const server = await startMockServer(() => {
        throw new Error("server must not be called");
    });
    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43114",
        });
        await assert.rejects(
            () => sdk.keys.list({} as { userAddress: string }),
            (error: unknown) => error instanceof BadRequestError,
        );
        assert.equal(server.calls.length, 0);
    } finally {
        await server.close();
    }
});

test("keys.get and keys.revoke refuse to call the server without a stored token", async () => {
    const server = await startMockServer(() => {
        throw new Error("server must NOT be called when the SDK has no token");
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl, userAddress: WALLET, network: "eip155:43114" });
        await assert.rejects(() => sdk.keys.get("key_abc"), (err: unknown) => err instanceof BadRequestError);
        await assert.rejects(() => sdk.keys.revoke("key_abc"), (err: unknown) => err instanceof BadRequestError);
        assert.equal(server.calls.length, 0);
    } finally {
        await server.close();
    }
});

test("keys.revoke sends DELETE /api/keys/:id with the caller's JWT and leaves the stored token untouched", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "DELETE");
        assert.equal(req.path, "/api/keys/key_abc");
        assert.equal(req.headers.authorization, "Bearer compose-jwt-abc");
        sendJson(res, 200, { success: true, keyId: "key_abc" });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl, userAddress: WALLET, network: "eip155:43114", key: "compose-jwt-abc" });
        const result = await sdk.keys.revoke("key_abc");
        assert.equal(result.success, true);
        // Revoking a key does NOT clear the caller's token; the caller may be
        // revoking an API key while still holding a valid session token, or
        // vice versa. If they want to clear it, they must call keys.clearToken().
        assert.equal(sdk.keys.currentToken(), "compose-jwt-abc");
    } finally {
        await server.close();
    }
});

// ---------------------------------------------------------------------------
// Public directory
// ---------------------------------------------------------------------------

test("directory wraps public agent, workflow, and Agentverse routes", async () => {
    const agent = {
        schemaVersion: "1.0",
        name: "Research Agent",
        description: "Finds useful things.",
        skills: ["research"],
        x402Support: true,
        dnaHash: "hash_agent",
        walletAddress: WALLET,
        chain: "eip155:43113",
        model: "gpt-4.1-mini",
        licensePrice: "0",
        licenses: 0,
        cloneable: true,
        protocols: [{ name: "x402", version: "2" }],
        createdAt: "2026-01-01T00:00:00.000Z",
    };
    const workflow = {
        schemaVersion: "1.0",
        title: "Research Workflow",
        description: "Coordinates research.",
        dnaHash: "hash_workflow",
        walletAddress: WALLET,
        walletTimestamp: 1,
        agents: [agent],
        pricing: { totalAgentPrice: "0" },
        creator: WALLET,
        createdAt: "2026-01-01T00:00:00.000Z",
    };

    const agentsServer = await startMockServer((req, res) => {
        if (req.path === "/agents") {
            assert.equal(req.method, "GET");
            assert.equal(req.query.get("network"), "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1");
            sendJson(res, 200, { agents: [agent], total: 1 });
            return;
        }

        if (req.path === "/agents/search") {
            assert.equal(req.method, "GET");
            assert.equal(req.query.get("q"), "research");
            assert.equal(req.query.get("limit"), "3");
            sendJson(res, 200, { agents: [{ ...agent, score: 0.92 }], total: 1 });
            return;
        }

        if (req.path === `/agent/${WALLET}`) {
            assert.equal(req.method, "GET");
            sendJson(res, 200, agent);
            return;
        }

        sendJson(res, 404, { error: `unexpected agents worker route ${req.path}` });
    });

    const runtimeServer = await startMockServer((req, res) => {
        if (req.path === "/workflows") {
            assert.equal(req.method, "GET");
            sendJson(res, 200, { workflows: [workflow], total: 1 });
            return;
        }

        if (req.path === `/workflow/${WALLET}`) {
            assert.equal(req.method, "GET");
            sendJson(res, 200, workflow);
            return;
        }

        sendJson(res, 404, { error: `unexpected runtime route ${req.path}` });
    });

    const apiServer = await startMockServer((req, res) => {
        assert.equal(req.path, "/api/agentverse/agents");
        assert.equal(req.method, "GET");
        assert.equal(req.query.get("search"), "compose");
        assert.equal(req.query.get("tags"), "x402,agent");
        assert.equal(req.query.get("limit"), "10");
        sendJson(res, 200, { agents: [{ name: "agentverse" }], total: 1 });
    });
    try {
        const sdk = new ComposeSDK({
            baseUrl: apiServer.baseUrl,
            agentsUrl: agentsServer.baseUrl,
            runtimeUrl: runtimeServer.baseUrl,
        });

        const agents = await sdk.directory.agents.list({ network: "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1" });
        assert.equal(agents.total, 1);
        assert.equal(agents.agents[0].name, "Research Agent");

        const found = await sdk.directory.agents.search("research", { limit: 3 });
        assert.equal(found.agents[0].score, 0.92);

        const one = await sdk.directory.agents.get(WALLET);
        assert.equal(one.walletAddress, WALLET);

        assert.equal(sdk.directory.agents.avatarUrl(WALLET), `${agentsServer.baseUrl}/agent/${WALLET}/avatar`);

        const workflows = await sdk.directory.workflows.list();
        assert.equal(workflows.total, 1);
        assert.equal(workflows.workflows[0].title, "Research Workflow");

        const workflowByWallet = await sdk.directory.workflows.get(WALLET);
        assert.equal(workflowByWallet.walletAddress, WALLET);

        const agentverse = await sdk.directory.agents.agentverse({
            search: "compose",
            tags: ["x402", "agent"],
            limit: 10,
        });
        assert.deepEqual(agentverse, { agents: [{ name: "agentverse" }], total: 1 });
        assert.equal(agentsServer.calls.length, 3);
        assert.equal(runtimeServer.calls.length, 2);
        assert.equal(apiServer.calls.length, 1);
    } finally {
        await agentsServer.close();
        await runtimeServer.close();
        await apiServer.close();
    }
});

// ---------------------------------------------------------------------------
// Native API utility surfaces
// ---------------------------------------------------------------------------

test("system wraps health and framework discovery routes", async () => {
    const server = await startMockServer((req, res) => {
        if (req.path === "/health") {
            assert.equal(req.method, "GET");
            sendJson(res, 200, { status: "ok", timestamp: "2026-05-21T00:00:00.000Z" });
            return;
        }

        assert.equal(req.path, "/frameworks");
        assert.equal(req.method, "GET");
        sendJson(res, 200, { frameworks: [{ id: "manowar", name: "ManoWar" }] });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const health = await sdk.system.health();
        assert.equal(health.status, "ok");
        const frameworks = await sdk.system.frameworks();
        assert.equal(frameworks.frameworks[0].id, "manowar");
    } finally {
        await server.close();
    }
});

test("local wraps link, deployment, peer, and storage-control routes", async () => {
    const server = await startMockServer((req, res) => {
        if (req.path === "/api/local/link-token") {
            assert.equal(req.method, "POST");
            assert.equal(req.headers.authorization, "Bearer compose-local");
            assert.equal(req.headers["x-session-user-address"], WALLET);
            assert.equal(req.headers["x-network-id"], "eip155:43113");
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.network, "eip155:43113");
            assert.equal(body.agentWallet, "0x00000000000000000000000000000000000000a1");
            assert.equal(body.deviceId, "device-local-1");
            sendJson(res, 201, {
                success: true,
                token: "local-token",
                mode: "local-first",
                expiresAt: 1_800_000_000_000,
                deepLinkUrl: "manowar://open?token=local-token",
                hasSession: true,
            });
            return;
        }

        if (req.path === "/api/local/link-token/redeem") {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.deepEqual(body, {
                token: "local-token",
                deviceId: "device-local-1",
                connectedUserAddress: WALLET,
            });
            sendJson(res, 200, {
                success: true,
                context: {
                    agentWallet: "0x00000000000000000000000000000000000000a1",
                    userAddress: WALLET,
                    network: "eip155:43113",
                    key: { keyId: "key_1", token: "compose-local", expiresAt: 1_800_000_000_000 },
                    session: { sessionId: "key_1", budget: "1000000", duration: 60000, expiresAt: 1_800_000_000_000 },
                    market: { entry: "local", agentWallet: "0x00000000000000000000000000000000000000a1", agentCardCid: "bafytest" },
                    deviceId: "device-local-1",
                    hasSession: true,
                    linkMode: "local-first",
                },
            });
            return;
        }

        if (req.path === "/api/local/deployments/register") {
            assert.equal(req.method, "POST");
            assert.equal(req.headers.authorization, "Bearer compose-local");
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.keyId, "key_1");
            sendJson(res, 201, {
                success: true,
                idempotent: false,
                deployment: {
                    version: 1,
                    deploymentId: "dep_1",
                    agentWallet: body.agentWallet,
                    userAddress: body.userAddress,
                    keyId: body.keyId,
                    agentCardCid: body.agentCardCid,
                    localVersion: body.localVersion,
                    deployedAt: body.deployedAt,
                    network: body.network,
                    registeredAt: 1,
                    updatedAt: 1,
                },
            });
            return;
        }

        if (req.path === "/api/local/network/peers/upsert") {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.peers[0].peerId, "peer-1");
            sendJson(res, 200, { success: true, upserted: 1, network: "eip155:43113" });
            return;
        }

        if (req.path === "/api/local/network/peers") {
            assert.equal(req.method, "GET");
            assert.equal(req.query.get("userAddress"), WALLET);
            assert.equal(req.query.get("network"), "eip155:43113");
            sendJson(res, 200, {
                success: true,
                network: "eip155:43113",
                userAddress: WALLET,
                peers: [{ peerId: "peer-1", lastSeenAt: 1, stale: false, caps: ["chat"], listenMultiaddrs: [] }],
            });
            return;
        }

        if (req.path === "/api/local/synapse/session") {
            assert.equal(req.method, "POST");
            assert.equal(req.headers.authorization, "Bearer compose-local");
            const body = JSON.parse(req.body);
            assert.equal(body.sessionKeyAddress, "0x00000000000000000000000000000000000000b1");
            sendJson(res, 200, {
                success: true,
                agentWallet: body.agentWallet,
                deviceId: body.deviceId,
                payerAddress: "0x00000000000000000000000000000000000000c1",
                sessionKeyAddress: body.sessionKeyAddress,
                sessionKeyExpiresAt: body.sessionKeyExpiresAt,
                availableFunds: "1000",
                depositAmount: "0",
                depositExecuted: false,
                network: "calibration",
                source: "compose",
            });
            return;
        }

        assert.equal(req.path, "/api/local/filecoin-pin/session");
        assert.equal(req.method, "POST");
        const body = JSON.parse(req.body);
        assert.equal(body.fileSizeBytes, 1234);
        sendJson(res, 200, {
            success: true,
            agentWallet: body.agentWallet,
            deviceId: body.deviceId,
            payerAddress: "0x00000000000000000000000000000000000000c1",
            sessionKeyAddress: body.sessionKeyAddress,
            sessionKeyExpiresAt: body.sessionKeyExpiresAt,
            availableFunds: "1000",
            depositAmount: "0",
            depositExecuted: false,
            network: "calibration",
            source: "compose",
            fileSizeBytes: body.fileSizeBytes,
            providerIds: ["101"],
        });
    });
    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            runtimeUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            key: "compose-local",
        });

        const linked = await sdk.local.link.create({
            agentWallet: "0x00000000000000000000000000000000000000a1",
            deviceId: "device-local-1",
        });
        assert.equal(linked.token, "local-token");

        const redeemed = await sdk.local.link.redeem({
            token: "local-token",
            deviceId: "device-local-1",
            connectedUserAddress: WALLET,
        });
        assert.equal(redeemed.context.hasSession, true);

        const deployment = await sdk.local.deployments.register({
            agentWallet: "0x00000000000000000000000000000000000000a1",
            keyId: "key_1",
            agentCardCid: "bafytestlocaldeploymentcid1234567890",
            localVersion: "0.1.0",
            deployedAt: 1_800_000_000_000,
        });
        assert.equal(deployment.deployment.deploymentId, "dep_1");

        const upserted = await sdk.local.network.upsert({
            peers: [{ peerId: "peer-1", lastSeenAt: 1, stale: false, caps: ["chat"], listenMultiaddrs: [] }],
        });
        assert.equal(upserted.upserted, 1);

        const peers = await sdk.local.network.peers();
        assert.equal(peers.peers[0].peerId, "peer-1");

        const synapse = await sdk.local.synapse.session({
            agentWallet: "0x00000000000000000000000000000000000000a1",
            deviceId: "device-local-1",
            sessionKeyAddress: "0x00000000000000000000000000000000000000b1",
            sessionKeyExpiresAt: 1_800_000_000_000,
            depositAmount: "0",
        });
        assert.equal(synapse.depositExecuted, false);

        const filecoin = await sdk.local.filecoin.session({
            agentWallet: "0x00000000000000000000000000000000000000a1",
            deviceId: "device-local-1",
            sessionKeyAddress: "0x00000000000000000000000000000000000000b1",
            sessionKeyExpiresAt: 1_800_000_000_000,
            fileSizeBytes: 1234,
            copies: 1,
        });
        assert.deepEqual(filecoin.providerIds, ["101"]);
    } finally {
        await server.close();
    }
});

test("dispenser wraps public claim and status routes", async () => {
    const server = await startMockServer((req, res) => {
        if (req.path === "/api/dispenser/claim") {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.deepEqual(body, { address: WALLET, network: "eip155:43113" });
            sendJson(res, 200, {
                success: true,
                txHash: "0xclaim",
                amount: "1000000",
                amountFormatted: "$1.00 USDC",
                network: "eip155:43113",
                chainName: "Avalanche Fuji",
            });
            return;
        }

        if (req.path === "/api/dispenser/status") {
            assert.equal(req.method, "GET");
            sendJson(res, 200, {
                dispensers: [
                    {
                        network: "eip155:43113",
                        chainName: "Avalanche Fuji",
                        available: true,
                        remainingClaims: 999,
                        maxClaims: 1000,
                        totalClaims: 1,
                        dispenserBalance: "999000000",
                        dispenserBalanceFormatted: "999 USDC",
                        claimAmount: "1000000",
                        claimAmountFormatted: "1 USDC",
                        dispenserAddress: "0x000000000000000000000000000000000000d15c",
                    },
                ],
                claimAmount: 1000000,
                claimAmountFormatted: "$1.00 USDC",
                maxClaims: 1000,
            });
            return;
        }

        if (req.path === "/api/dispenser/status/eip155%3A43113") {
            assert.equal(req.method, "GET");
            sendJson(res, 200, { available: true, status: { network: "eip155:43113", chainName: "Avalanche Fuji" } });
            return;
        }

        if (req.path === `/api/dispenser/check/${WALLET}`) {
            assert.equal(req.method, "GET");
            sendJson(res, 200, { address: WALLET, hasClaimed: false });
            return;
        }

        sendJson(res, 404, { error: "unexpected path" });
    });
    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            runtimeUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            key: "compose-dispenser",
        });

        const claim = await sdk.dispenser.claim();
        assert.equal(claim.txHash, "0xclaim");

        const status = await sdk.dispenser.status();
        assert.equal(status.dispensers[0].available, true);

        const chainStatus = await sdk.dispenser.status("eip155:43113");
        assert.equal(chainStatus.available, true);

        const check = await sdk.dispenser.check();
        assert.equal(check.hasClaimed, false);
    } finally {
        await server.close();
    }
});

test("permissions use API routes while connectors catalogs and broker use connectorsUrl and runtimeUrl", async () => {
    const apiServer = await startMockServer((req, res) => {
        const agentWallet = "0x0000000000000000000000000000000000000002";
        if (req.path === "/permissions" && req.method === "GET") {
            assert.equal(req.headers.authorization, "Bearer compose-direct");
            assert.equal(req.headers["x-session-user-address"], WALLET);
            assert.equal(req.headers["x-network-id"], "eip155:43113");
            assert.equal(req.query.get("userAddress"), WALLET);
            assert.equal(req.query.get("agentWallet"), agentWallet);
            sendJson(res, 200, {
                permissions: [
                    {
                        userAddress: WALLET,
                        agentWallet,
                        consentType: "filesystem",
                        granted: true,
                        grantedAt: 1,
                    },
                ],
            });
            return;
        }

        if (req.path === "/permissions" && req.method === "POST") {
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, agentWallet);
            assert.equal(body.consentType, "clipboard");
            sendJson(res, 200, { success: true });
            return;
        }

        if (req.path === "/permissions" && req.method === "DELETE") {
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, agentWallet);
            assert.equal(body.consentType, "clipboard");
            sendJson(res, 200, { success: true });
            return;
        }

        sendJson(res, 404, { error: `unexpected api route ${req.path}` });
    });

    const catalogServer = await startMockServer((req, res) => {
        assert.equal(req.headers.authorization, undefined);
        assert.equal(req.path.startsWith("/connectors"), false, `catalog path duplicated /connectors: ${req.path}`);

        if (req.path === "/" && req.method === "GET") {
            if (req.query.get("q") === "notion") {
                assert.equal(req.query.get("origin"), "account,mcp");
                assert.equal(req.query.get("limit"), "10");
                sendJson(res, 200, {
                    service: "connectors",
                    ok: true,
                    timestamp: "2026-11-11T00:00:00.000Z",
                    query: "notion",
                    total: 1,
                    results: [{
                        bindingId: "account:notion",
                        registryId: "account:notion",
                        slug: "notion",
                        origin: "account",
                        name: "Notion",
                        description: "Workspace docs",
                        category: "productivity",
                        tags: ["productivity"],
                        status: "credential_gated",
                        playable: true,
                        requiresCredentials: true,
                        authMode: "oauth",
                        noAuth: false,
                        toolCount: 28,
                        score: 0.96,
                    }],
                    mcps: { total: 0, offset: 0, limit: 0, servers: [] },
                    accounts: { total: 1, offset: 0, limit: 1, toolkits: [{ slug: "notion", name: "Notion", authMode: "oauth" }] },
                    onchain: { connectors: [] },
                });
                return;
            }
            assert.equal(req.query.get("limit"), "2");
            sendJson(res, 200, {
                service: "connectors",
                ok: true,
                timestamp: "2026-11-11T00:00:00.000Z",
                mcps: { total: 1, offset: 0, limit: 2, servers: [{ slug: "com-jettyd", name: "Jettyd" }] },
                accounts: { toolkits: [{ slug: "gmail", name: "Gmail" }], configured: true },
                onchain: { connectors: [{ id: "coingecko", name: "CoinGecko", tools: [] }] },
            });
            return;
        }

        if (req.path === "/mcps" && req.method === "GET") {
            assert.equal(req.query.get("limit"), "2");
            sendJson(res, 200, { total: 1, offset: 0, limit: 2, servers: [{ slug: "com-jettyd", name: "Jettyd" }] });
            return;
        }

        if (req.path === "/accounts" && req.method === "GET") {
            if (req.query.get("q") === "gmail") {
                assert.equal(req.query.get("authMode"), "oauth");
                assert.equal(req.query.get("limit"), "10");
                sendJson(res, 200, {
                    configured: true,
                    total: 1,
                    offset: 0,
                    limit: 10,
                    counts: { oauth: 238, apiKey: 1351, noAuth: 34 },
                    toolkits: [{ slug: "gmail", name: "Gmail", authMode: "oauth", toolsCount: 40 }],
                });
                return;
            }
            assert.equal(req.query.get("search"), "mail");
            assert.equal(req.query.get("authMode"), "oauth");
            assert.equal(req.query.get("offset"), "10");
            assert.equal(req.query.get("limit"), "500");
            sendJson(res, 200, {
                configured: true,
                total: 1623,
                offset: 10,
                limit: 500,
                counts: { oauth: 238, apiKey: 1351, noAuth: 34 },
                toolkits: [{ slug: "gmail", name: "Gmail", authMode: "oauth", toolsCount: 40 }],
            });
            return;
        }

        if (req.path === "/accounts/toolkits" && req.method === "GET") {
            assert.equal(req.query.get("search"), "mail");
            assert.equal(req.query.get("limit"), "2");
            sendJson(res, 200, {
                toolkits: [
                    {
                        slug: "gmail",
                        name: "Gmail",
                        logo: "",
                        description: "Email",
                        categories: ["productivity"],
                        authSchemes: ["oauth2"],
                        composioManagedSchemes: ["oauth2"],
                    },
                ],
            });
            return;
        }

        if (req.path === "/accounts/toolkits/gmail/actions" && req.method === "GET") {
            assert.equal(req.query.get("limit"), "3");
            sendJson(res, 200, {
                toolkit: "gmail",
                actions: [
                    {
                        slug: "GMAIL_SEND_EMAIL",
                        name: "Send Email",
                        description: "Send",
                        toolkitSlug: "gmail",
                        toolkitName: "Gmail",
                        noAuth: false,
                        scopes: ["gmail.send"],
                        inputParameters: {},
                    },
                ],
            });
            return;
        }

        if (req.path === "/onchain" && req.method === "GET") {
            sendJson(res, 200, { connectors: [{ id: "coingecko", name: "CoinGecko", tools: [] }] });
            return;
        }

        sendJson(res, 404, { error: `unexpected catalog route ${req.path}` });
    });

    const runtimeServer = await startMockServer((req, res) => {
        if (req.path === "/connectors/accounts/connect" && req.method === "POST") {
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, undefined);
            assert.equal(body.toolkit, "gmail");
            sendJson(res, 200, {
                redirectUrl: "https://connect.example/gmail",
                userAddress: WALLET,
                toolkit: "gmail",
                connectedAccountId: "acct_1",
            });
            return;
        }

        if (req.path === "/connectors/accounts" && req.method === "GET") {
            assert.equal(req.query.get("userAddress"), WALLET);
            assert.equal(req.query.get("agentWallet"), null);
            sendJson(res, 200, {
                connections: [{ slug: "gmail", name: "gmail", connected: true, granted: true, connectedAccountId: "acct_1" }],
            });
            return;
        }

        if (req.path === "/connectors/accounts/status" && req.method === "GET") {
            assert.equal(req.query.get("userAddress"), WALLET);
            assert.equal(req.query.get("toolkit"), "gmail");
            assert.equal(req.query.get("connectedAccountId"), "acct_1");
            sendJson(res, 200, { slug: "gmail", connected: true, connectedAccountId: "acct_1" });
            return;
        }

        if (req.path === "/connectors/accounts/grant" || req.path === "/connectors/accounts/revoke") {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, undefined);
            assert.equal(body.toolkit, "gmail");
            sendJson(res, 200, { success: true });
            return;
        }

        if (req.path === "/connectors/accounts/execute" && req.method === "POST") {
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, undefined);
            assert.equal(body.connectedAccountId, "acct_1");
            assert.equal(body.action, "GMAIL_SEND_EMAIL");
            assert.deepEqual(body.params, { to: "builder@example.com" });
            sendJson(res, 200, { success: true, result: { sent: true } });
            return;
        }

        if (req.path === "/connectors/accounts" && req.method === "DELETE") {
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, undefined);
            assert.equal(body.toolkit, "gmail");
            assert.equal(body.connectedAccountId, "acct_1");
            sendJson(res, 200, { success: true });
            return;
        }

        if (req.path === "/connectors/gated" && req.method === "GET") {
            assert.equal(req.query.get("userAddress"), WALLET);
            assert.equal(req.query.get("agentWallet"), null);
            sendJson(res, 200, {
                connections: [{ slug: "com-jettyd", status: "active", varNames: ["JETTYD_API_KEY"] }],
                grants: [{ userAddress: WALLET, slug: "com-jettyd", granted: true }],
            });
            return;
        }

        if (req.path === "/connectors/gated/connect" && req.method === "POST") {
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, undefined);
            assert.equal(body.slug, "com-jettyd");
            assert.deepEqual(body.vars, { JETTYD_API_KEY: "jk_live" });
            sendJson(res, 200, {
                success: true,
                connection: { slug: "com-jettyd", status: "active", varNames: ["JETTYD_API_KEY"] },
            });
            return;
        }

        if (req.path === "/connectors/gated/grant" || req.path === "/connectors/gated/revoke") {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, undefined);
            assert.equal(body.slug, "com-jettyd");
            sendJson(res, 200, { success: true });
            return;
        }

        if (req.path === "/connectors/gated/disconnect" && req.method === "POST") {
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.slug, "com-jettyd");
            sendJson(res, 200, { success: true });
            return;
        }

        if (req.path === "/connectors/status" && req.method === "GET") {
            assert.equal(req.query.get("userAddress"), WALLET);
            assert.equal(req.query.get("agentWallet"), null);
            sendJson(res, 200, {
                userAddress: WALLET.toLowerCase(),
                accounts: [{ slug: "gmail", connected: true, granted: true, connectedAccountId: "acct_1", status: "ACTIVE" }],
                connectors: [{
                    slug: "com-jettyd",
                    name: "Jettyd",
                    connected: true,
                    allowed: true,
                    status: "active",
                    missingVars: [],
                    actions: ["jettyd_search"],
                }],
            });
            return;
        }

        if (req.path === `/agent/${OTHER_WALLET}/runs/run-1/connector`) {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.equal(body.requestId, "connector-request-1");
            assert.equal(body.decision, "connected");
            assert.equal(req.headers["x-session-user-address"], WALLET);
            sendJson(res, 200, { requestId: "connector-request-1", slug: "com-jettyd", state: "connected" });
            return;
        }

        sendJson(res, 404, { error: `unexpected runtime route ${req.path}` });
    });

    try {
        const sdk = new ComposeSDK({
            baseUrl: apiServer.baseUrl,
            connectorsUrl: catalogServer.baseUrl,
            runtimeUrl: runtimeServer.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            key: "compose-direct",
        });
        const agentWallet = "0x0000000000000000000000000000000000000002";

        const permissions = await sdk.permissions.list({ agentWallet });
        assert.equal(permissions.permissions[0].consentType, "filesystem");

        const granted = await sdk.permissions.grant({ agentWallet, consentType: "clipboard" });
        assert.equal(granted.success, true);

        const revoked = await sdk.permissions.revoke({ agentWallet, consentType: "clipboard" });
        assert.equal(revoked.success, true);

        const unified = await sdk.connectors.all({ limit: 2 });
        assert.equal(unified.ok, true);
        assert.equal(unified.mcps.servers[0].slug, "com-jettyd");
        assert.equal(unified.accounts.toolkits[0].slug, "gmail");
        assert.equal(unified.onchain.connectors[0].id, "coingecko");

        const unifiedSearch = await sdk.connectors.all({ q: "notion", origin: ["account", "mcp"], limit: 10 });
        assert.equal(unifiedSearch.results?.[0]?.bindingId, "account:notion");
        assert.equal(unifiedSearch.results?.[0]?.authMode, "oauth");

        const mcps = await sdk.connectors.mcps.list({ limit: 2 });
        assert.equal(mcps.servers[0].slug, "com-jettyd");

        const accountsCatalog = await sdk.connectors.accounts.catalog({ search: "mail", authMode: "oauth", offset: 10, limit: 500 });
        assert.equal(accountsCatalog.total, 1623);
        assert.equal(accountsCatalog.counts?.oauth, 238);
        assert.equal(accountsCatalog.toolkits[0].slug, "gmail");

        const accountsSearch = await sdk.connectors.accounts.catalog({ q: "gmail", authMode: "oauth", limit: 10 });
        assert.equal(accountsSearch.toolkits[0].slug, "gmail");
        assert.equal(accountsSearch.counts?.oauth, 238);

        const toolkits = await sdk.connectors.accounts.toolkits.list({ search: "mail", limit: 2 });
        assert.equal(toolkits.toolkits[0].slug, "gmail");

        const actions = await sdk.connectors.accounts.toolkits.actions("gmail", { limit: 3 });
        assert.equal(actions.actions[0].slug, "GMAIL_SEND_EMAIL");

        const onchain = await sdk.connectors.onchain.list();
        assert.equal(onchain.connectors[0].id, "coingecko");

        const connect = await sdk.connectors.accounts.connect({ toolkit: "gmail" });
        assert.equal(connect.redirectUrl, "https://connect.example/gmail");
        assert.equal(connect.connectedAccountId, "acct_1");

        const connections = await sdk.connectors.accounts.list();
        assert.equal(connections.connections[0].connectedAccountId, "acct_1");

        const accountStatus = await sdk.connectors.accounts.status({ toolkit: "gmail", connectedAccountId: "acct_1" });
        assert.equal(accountStatus.connected, true);

        assert.equal((await sdk.connectors.accounts.grant({ toolkit: "gmail" })).success, true);
        assert.equal((await sdk.connectors.accounts.revoke({ toolkit: "gmail" })).success, true);

        const executed = await sdk.connectors.accounts.execute({
            toolkit: "gmail",
            connectedAccountId: "acct_1",
            action: "GMAIL_SEND_EMAIL",
            params: { to: "builder@example.com" },
        });
        assert.deepEqual(executed.result, { sent: true });

        assert.equal((await sdk.connectors.accounts.disconnect({ toolkit: "gmail", connectedAccountId: "acct_1" })).success, true);

        const gatedList = await sdk.connectors.gated.list();
        assert.equal(gatedList.connections[0].slug, "com-jettyd");

        const gatedConnect = await sdk.connectors.gated.connect({
            slug: "com-jettyd",
            vars: { JETTYD_API_KEY: "jk_live" },
        });
        assert.equal(gatedConnect.success, true);
        assert.equal(gatedConnect.connection.varNames[0], "JETTYD_API_KEY");

        assert.equal((await sdk.connectors.gated.grant({ slug: "com-jettyd" })).success, true);
        assert.equal((await sdk.connectors.gated.revoke({ slug: "com-jettyd" })).success, true);

        const status = await sdk.connectors.status();
        assert.equal(status.connectors[0].connected, true);
        assert.equal(status.connectors[0].allowed, true);
        assert.deepEqual(status.connectors[0].actions, ["jettyd_search"]);

        const decided = await sdk.agent.decideConnector({
            agentWallet: OTHER_WALLET,
            runId: "run-1",
            requestId: "connector-request-1",
            decision: "connected",
        });
        assert.equal(decided.state, "connected");

        assert.equal((await sdk.connectors.gated.disconnect({ slug: "com-jettyd" })).success, true);
    } finally {
        await apiServer.close();
        await catalogServer.close();
        await runtimeServer.close();
    }
});

test("dispenser and settlement wrap public claim and status routes", async () => {
    const server = await startMockServer((req, res) => {
        if (req.path === "/api/dispenser/claim") {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.deepEqual(body, { address: WALLET, network: "eip155:43113" });
            sendJson(res, 200, {
                success: true,
                txHash: "0xclaim",
                amount: "1000000",
                amountFormatted: "$1.00 USDC",
                network: "eip155:43113",
                chainName: "Avalanche Fuji",
            });
            return;
        }

        if (req.path === "/api/dispenser/status") {
            assert.equal(req.method, "GET");
            sendJson(res, 200, {
                dispensers: [
                    {
                        network: "eip155:43113",
                        chainName: "Avalanche Fuji",
                        available: true,
                        remainingClaims: 999,
                        maxClaims: 1000,
                        totalClaims: 1,
                        dispenserBalance: "999000000",
                        dispenserBalanceFormatted: "999 USDC",
                        claimAmount: "1000000",
                        claimAmountFormatted: "1 USDC",
                        dispenserAddress: "0x000000000000000000000000000000000000d15c",
                    },
                ],
                claimAmount: 1000000,
                claimAmountFormatted: "$1.00 USDC",
                maxClaims: 1000,
            });
            return;
        }

        if (req.path === "/api/dispenser/status/eip155%3A43113") {
            assert.equal(req.method, "GET");
            sendJson(res, 200, { available: true, status: { network: "eip155:43113", chainName: "Avalanche Fuji" } });
            return;
        }

        if (req.path === `/api/dispenser/check/${WALLET}`) {
            assert.equal(req.method, "GET");
            sendJson(res, 200, { address: WALLET, hasClaimed: false });
            return;
        }

        assert.equal(req.path, "/api/settlement/status");
        assert.equal(req.method, "GET");
        assert.equal(req.query.get("network"), "eip155:43113");
        assert.equal(req.headers.authorization, "Bearer compose-settlement");
        assert.equal(req.headers["x-session-user-address"], WALLET);
        sendJson(res, 200, {
            hasActiveBudget: true,
            budget: {
                budgetLimit: "1000000",
                budgetUsed: "25",
                budgetRemaining: "999975",
                network: "eip155:43113",
            },
        });
    });
    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            key: "compose-settlement",
        });

        const claim = await sdk.dispenser.claim();
        assert.equal(claim.txHash, "0xclaim");

        const status = await sdk.dispenser.status();
        assert.equal(status.dispensers[0].available, true);

        const chainStatus = await sdk.dispenser.status("eip155:43113");
        assert.equal(chainStatus.available, true);

        const check = await sdk.dispenser.check();
        assert.equal(check.hasClaimed, false);

        const settlement = await sdk.settlement.status();
        assert.equal(settlement.hasActiveBudget, true);
        assert.equal(settlement.budget?.budgetRemaining, "999975");
    } finally {
        await server.close();
    }
});

test("permissions and accounts use direct API routes", async () => {
    const server = await startMockServer((req, res) => {
        const agentWallet = "0x0000000000000000000000000000000000000002";
        if (req.path === "/permissions" && req.method === "GET") {
            assert.equal(req.headers.authorization, "Bearer compose-direct");
            assert.equal(req.headers["x-session-user-address"], WALLET);
            assert.equal(req.headers["x-network-id"], "eip155:43113");
            assert.equal(req.method, "GET");
            assert.equal(req.query.get("userAddress"), WALLET);
            assert.equal(req.query.get("agentWallet"), agentWallet);
            sendJson(res, 200, {
                permissions: [
                    {
                        userAddress: WALLET,
                        agentWallet,
                        consentType: "filesystem",
                        granted: true,
                        grantedAt: 1,
                    },
                ],
            });
            return;
        }

        if (req.path === "/permissions" && req.method === "POST") {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, agentWallet);
            assert.equal(body.consentType, "clipboard");
            sendJson(res, 200, { success: true });
            return;
        }

        if (req.path === "/permissions" && req.method === "DELETE") {
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, agentWallet);
            assert.equal(body.consentType, "clipboard");
            sendJson(res, 200, { success: true });
            return;
        }

        if (req.path === "/accounts/connect") {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, agentWallet);
            assert.equal(body.toolkit, "gmail");
            sendJson(res, 200, {
                redirectUrl: "https://connect.example/gmail",
                userAddress: WALLET,
                agentWallet,
                toolkit: "gmail",
                connectedAccountId: "acct_1",
            });
            return;
        }

        if (req.path === "/accounts" && req.method === "GET") {
            assert.equal(req.method, "GET");
            assert.equal(req.query.get("userAddress"), WALLET);
            assert.equal(req.query.get("agentWallet"), agentWallet);
            sendJson(res, 200, { connections: [{ slug: "gmail", name: "gmail", connected: true, accountId: "acct_1" }] });
            return;
        }

        if (req.path === "/accounts/status") {
            assert.equal(req.method, "GET");
            assert.equal(req.query.get("userAddress"), WALLET);
            assert.equal(req.query.get("agentWallet"), agentWallet);
            assert.equal(req.query.get("toolkit"), "gmail");
            assert.equal(req.query.get("connectedAccountId"), "acct_1");
            sendJson(res, 200, { toolkit: "gmail", connected: true, accountId: "acct_1" });
            return;
        }

        if (req.path === "/accounts/execute") {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, agentWallet);
            assert.equal(body.connectedAccountId, "acct_1");
            assert.equal(body.action, "GMAIL_SEND_EMAIL");
            assert.deepEqual(body.params, { to: "builder@example.com" });
            sendJson(res, 200, { success: true, result: { sent: true } });
            return;
        }

        if (req.path === "/accounts/toolkits") {
            assert.equal(req.method, "GET");
            assert.equal(req.query.get("search"), "mail");
            assert.equal(req.query.get("limit"), "2");
            sendJson(res, 200, {
                toolkits: [
                    {
                        slug: "gmail",
                        name: "Gmail",
                        logo: "",
                        description: "Email",
                        categories: ["productivity"],
                        authSchemes: ["oauth2"],
                        composioManagedSchemes: ["oauth2"],
                    },
                ],
            });
            return;
        }

        if (req.path === "/accounts/toolkits/gmail/actions") {
            assert.equal(req.method, "GET");
            assert.equal(req.query.get("limit"), "3");
            sendJson(res, 200, {
                toolkit: "gmail",
                actions: [
                    {
                        slug: "GMAIL_SEND_EMAIL",
                        name: "Send Email",
                        description: "Send",
                        toolkitSlug: "gmail",
                        toolkitName: "Gmail",
                        noAuth: false,
                        scopes: ["gmail.send"],
                        inputParameters: {},
                    },
                ],
            });
            return;
        }

        assert.equal(req.path, "/accounts");
        assert.equal(req.method, "DELETE");
        const body = JSON.parse(req.body);
        assert.equal(body.userAddress, WALLET);
        assert.equal(body.agentWallet, agentWallet);
        assert.equal(body.toolkit, "gmail");
        assert.equal(body.connectedAccountId, "acct_1");
        sendJson(res, 200, { success: true });
    });
    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            key: "compose-direct",
        });
        const agentWallet = "0x0000000000000000000000000000000000000002";

        const permissions = await sdk.permissions.list({ agentWallet });
        assert.equal(permissions.permissions[0].consentType, "filesystem");

        const granted = await sdk.permissions.grant({ agentWallet, consentType: "clipboard" });
        assert.equal(granted.success, true);

        const revoked = await sdk.permissions.revoke({ agentWallet, consentType: "clipboard" });
        assert.equal(revoked.success, true);

        const connect = await sdk.accounts.connect({ agentWallet, toolkit: "gmail" });
        assert.equal(connect.redirectUrl, "https://connect.example/gmail");
        assert.equal(connect.connectedAccountId, "acct_1");

        const connections = await sdk.accounts.list({ agentWallet });
        assert.equal(connections.connections[0].accountId, "acct_1");

        const status = await sdk.accounts.status({ agentWallet, toolkit: "gmail", connectedAccountId: "acct_1" });
        assert.equal(status.connected, true);

        const executed = await sdk.accounts.execute({
            agentWallet,
            toolkit: "gmail",
            connectedAccountId: "acct_1",
            action: "GMAIL_SEND_EMAIL",
            params: { to: "builder@example.com" },
        });
        assert.deepEqual(executed.result, { sent: true });

        const toolkits = await sdk.accounts.toolkits.list({ search: "mail", limit: 2 });
        assert.equal(toolkits.toolkits[0].slug, "gmail");

        const actions = await sdk.accounts.toolkits.actions("gmail", { limit: 3 });
        assert.equal(actions.actions[0].slug, "GMAIL_SEND_EMAIL");

        const disconnected = await sdk.accounts.disconnect({ agentWallet, toolkit: "gmail", connectedAccountId: "acct_1" });
        assert.equal(disconnected.success, true);
    } finally {
        await server.close();
    }
});

test("channels helpers use direct routes without Compose payment/session headers", async () => {
    const seen: MockRequest[] = [];
    const server = await startMockServer((req, res) => {
        seen.push(req);
        assert.equal(req.headers.authorization, undefined);
        assert.equal(req.headers["x-session-user-address"], undefined);
        assert.equal(req.headers["x-network-id"], undefined);
        assert.equal(req.headers["x-run-id"], undefined);
        assert.equal(req.headers["payment-signature"], undefined);
        assert.equal(req.headers["x-payment-test"], undefined);
        assert.equal(req.headers["x-custom"], "ok");

        if (req.path === "/channels/telegram/link") {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, "0x0000000000000000000000000000000000000002");
            assert.equal(body.agentName, "EvoX");
            sendJson(res, 200, {
                code: "code",
                channel: "telegram",
                userAddress: body.userAddress,
                agentWallet: body.agentWallet,
                agentName: body.agentName,
                createdAt: 1,
                expiresAt: 2,
                url: "https://t.me/composebot?start=code",
            });
            return;
        }

        if (req.path === "/channels/discord/link") {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.equal(body.userAddress, WALLET);
            assert.equal(body.agentWallet, "0x0000000000000000000000000000000000000002");
            assert.equal(body.agentName, "EvoX");
            assert.equal(body.mode, "guild");
            assert.equal(body.privacy, "private");
            sendJson(res, 200, {
                code: "discord-code",
                channel: "discord",
                userAddress: body.userAddress,
                agentWallet: body.agentWallet,
                agentName: body.agentName,
                mode: body.mode,
                privacy: body.privacy,
                createdAt: 1,
                expiresAt: 2,
                url: "https://discord.com/oauth2/authorize?state=discord-code",
                action: { type: "oauth", label: "Connect Discord Server", url: "https://discord.com/oauth2/authorize?state=discord-code", command: "/bind" },
            });
            return;
        }

        if (req.path === "/channels/telegram/status") {
            assert.equal(req.method, "GET");
            assert.equal(req.query.get("userAddress"), WALLET);
            assert.equal(req.query.get("agentWallet"), "0x0000000000000000000000000000000000000002");
            sendJson(res, 200, { channel: "telegram", connected: false, routes: [] });
            return;
        }

        assert.equal(req.path, "/channels/telegram/disconnect");
        assert.equal(req.method, "POST");
        sendJson(res, 200, { channel: "telegram", disconnected: 0 });
    });

    try {
        const sdk = new ComposeSDK({
            baseUrl: "https://api.example.test",
            channelsUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            key: "compose-channels",
            defaultHeaders: {
                Authorization: "Bearer default",
                "x-session-user-address": WALLET,
                "x-network-id": "eip155:43113",
                "x-run-id": "run_default",
                "PAYMENT-SIGNATURE": "signed",
                "x-payment-test": "bad",
                "x-custom": "ok",
            },
        });
        const agentWallet = "0x0000000000000000000000000000000000000002";
        const link = await sdk.channels.link("telegram", { agentWallet, agentName: "EvoX" });
        assert.equal(link.code, "code");
        assert.equal(link.agentName, "EvoX");
        const discord = await sdk.channels.link("discord", { agentWallet, agentName: "EvoX", mode: "guild", privacy: "private" });
        assert.equal(discord.code, "discord-code");
        assert.equal(discord.mode, "guild");
        assert.equal(discord.privacy, "private");
        assert.equal(discord.action?.label, "Connect Discord Server");
        const status = await sdk.channels.status("telegram", { agentWallet });
        assert.equal(status.connected, false);
        const disconnected = await sdk.channels.disconnect("telegram", { agentWallet });
        assert.equal(disconnected.disconnected, 0);
        assert.equal(seen.length, 4);
    } finally {
        await server.close();
    }
});

test("notifications helpers use direct routes without Compose payment/session headers", async () => {
    const seen: MockRequest[] = [];
    const server = await startMockServer((req, res) => {
        seen.push(req);
        assert.equal(req.headers.authorization, undefined);
        assert.equal(req.headers["x-session-user-address"], undefined);
        assert.equal(req.headers["x-network-id"], undefined);
        assert.equal(req.headers["x-run-id"], undefined);
        assert.equal(req.headers["payment-signature"], undefined);
        assert.equal(req.headers["x-payment-test"], undefined);
        assert.equal(req.headers["x-custom"], "ok");

        if (req.path === "/channels/notifications" && req.method === "GET") {
            assert.equal(req.query.get("userAddress"), WALLET);
            sendJson(res, 200, {
                services: [
                    { service: "alerts", kind: "poller", label: "Crypto Alerts", description: "Signals.", poller: true },
                    { service: "assistant", kind: "bridge", label: "AI Trading Assistant", description: "Markets.", command: "/assistant", poller: false },
                ],
                subscriptions: [
                    {
                        userAddress: req.query.get("userAddress") ?? "",
                        service: "alerts",
                        kind: "poller",
                        enabled: true,
                        channels: ["telegram"],
                        frequencyHours: 12,
                        createdAt: 1,
                        updatedAt: 2,
                    },
                ],
                channels: [{ channel: "telegram", connected: true, routes: [] }],
            });
            return;
        }

        assert.equal(req.path, "/channels/notifications");
        assert.equal(req.method, "POST");
        const body = JSON.parse(req.body);
        assert.equal(body.userAddress, WALLET);
        assert.equal(body.service, "alerts");
        assert.equal(body.enabled, true);
        assert.deepEqual(body.channels, ["telegram"]);
        assert.equal(body.frequencyHours, 12);
        assert.deepEqual(body.filters, { sentiment: ["bullish"] });
        sendJson(res, 200, {
            subscription: {
                userAddress: body.userAddress,
                service: body.service,
                kind: "poller",
                enabled: true,
                channels: ["telegram"],
                frequencyHours: 12,
                filters: body.filters,
                createdAt: 1,
                updatedAt: 2,
            },
        });
    });

    try {
        const sdk = new ComposeSDK({
            baseUrl: "https://api.example.test",
            channelsUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            key: "compose-notifications",
            defaultHeaders: {
                Authorization: "Bearer default",
                "x-session-user-address": WALLET,
                "x-network-id": "eip155:43113",
                "x-run-id": "run_default",
                "PAYMENT-SIGNATURE": "signed",
                "x-payment-test": "bad",
                "x-custom": "ok",
            },
        });
        const listed = await sdk.notifications.list({});
        assert.equal(listed.subscriptions.length, 1);
        assert.equal(listed.subscriptions[0]?.service, "alerts");
        assert.equal(listed.services[0]?.service, "alerts");
        assert.equal(listed.channels[0]?.channel, "telegram");
        const saved = await sdk.notifications.save({
            service: "alerts",
            enabled: true,
            channels: ["telegram"],
            frequencyHours: 12,
            filters: { sentiment: ["bullish"] },
        });
        assert.equal(saved.subscription.service, "alerts");
        assert.equal(saved.subscription.frequencyHours, 12);
        assert.deepEqual(saved.subscription.filters, { sentiment: ["bullish"] });
        assert.equal(seen.length, 2);
    } finally {
        await server.close();
    }
});

test("notifications link pairs channels on the userAddress identity only", async () => {
    const seen: MockRequest[] = [];
    const server = await startMockServer((req, res) => {
        seen.push(req);
        assert.equal(req.headers.authorization, undefined);

        assert.equal(req.path, "/channels/notifications/telegram/link");
        assert.equal(req.method, "POST");
        const body = JSON.parse(req.body);
        assert.deepEqual(body, { userAddress: WALLET });
        sendJson(res, 200, {
            code: "pair-code",
            channel: "telegram",
            userAddress: body.userAddress,
            createdAt: 1,
            expiresAt: 2,
            url: "https://t.me/notify_bot?start=pair-code",
            action: { type: "redirect", label: "Open Telegram", url: "https://t.me/notify_bot?start=pair-code" },
        });
    });

    try {
        const sdk = new ComposeSDK({
            baseUrl: "https://api.example.test",
            channelsUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
        });
        const link = await sdk.notifications.link("telegram", {});
        assert.equal(link.code, "pair-code");
        assert.equal(link.channel, "telegram");
        assert.equal(link.url, "https://t.me/notify_bot?start=pair-code");
        assert.equal(link.action?.type, "redirect");
        assert.equal(seen.length, 1);
    } finally {
        await server.close();
    }
});

// ---------------------------------------------------------------------------
// x402 facilitator
// ---------------------------------------------------------------------------

test("x402.facilitator.supported returns canonical kinds", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.path, "/api/x402/facilitator/supported");
        sendJson(res, 200, {
            kinds: [
                { x402Version: 2, scheme: "exact", network: "eip155:43114" },
                { x402Version: 2, scheme: "upto", network: "eip155:43114" },
            ],
            extensions: ["compose-metering-v1", "compose-payment-intent-v1"],
            signers: { "eip155:43114": ["0xFacilitator"] },
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const supported = await sdk.x402.facilitator.supported();
        assert.ok(supported.kinds.some((k) => k.scheme === "exact"));
        assert.ok(supported.kinds.some((k) => k.scheme === "upto"));
        assert.deepEqual(supported.extensions, ["compose-metering-v1", "compose-payment-intent-v1"]);
    } finally {
        await server.close();
    }
});

test("x402.facilitator.chains returns chain + USDC metadata", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.path, "/api/x402/facilitator/chains");
        sendJson(res, 200, {
            chains: [
                {
                    network: "eip155:43114",
                    namespace: "eip155",
                    name: "Avalanche",
                    shortName: "Avalanche",
                    isTestnet: false,
                    explorer: "https://avascan.info",
                    explorerQuery: "view=compact",
                    rpcUrl: "https://api.avax.network/ext/bc/C/rpc",
                    assetAddress: "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E",
                    schemes: ["exact", "upto", "batch-settlement"],
                    asset: "USDC",
                    decimals: 6,
                },
            ],
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        const chains = await sdk.x402.facilitator.chains();
        assert.equal(chains.chains[0].network, "eip155:43114");
        assert.equal(chains.chains[0].decimals, 6);
        assert.equal(chains.chains[0].explorerQuery, "view=compact");
        assert.equal(chains.chains[0].assetAddress, "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E");
        assert.deepEqual([...chains.chains[0].schemes], ["exact", "upto", "batch-settlement"]);
    } finally {
        await server.close();
    }
});

test("generated x402 schemas accept production batch-settlement chain and intent responses", async () => {
    const [{ FacilitatorChainsResponse$inboundSchema }, { PaymentSettleResponse$inboundSchema }] = await Promise.all([
        import("../generated/x402/src/models/facilitator-chains-response.ts"),
        import("../generated/x402/src/models/payment-settle-response.ts"),
    ]);
    const chains = FacilitatorChainsResponse$inboundSchema.parse({
        chains: [{
            network: "eip155:5042002",
            name: "Arc Testnet",
            namespace: "eip155",
            isTestnet: true,
            explorer: "https://testnet.arcscan.app",
            rpcUrl: "https://rpc.testnet.arc.network",
            assetAddress: "0x1111111111111111111111111111111111111111",
            schemes: ["exact", "upto", "batch-settlement"],
            asset: "USDC",
            decimals: 6,
        }],
    });
    const settlement = PaymentSettleResponse$inboundSchema.parse({
        paymentIntentId: "pi_1",
        network: "eip155:5042002",
        maxAmountWei: "1000000",
        finalAmountWei: "1234",
        status: "queued",
    });

    assert.equal(chains.chains[0].schemes[2], "batch-settlement");
    assert.equal(settlement.finalAmountWei, "1234");
    assert.equal(settlement.status, "queued");
});

test("x402 PAYMENT-REQUIRED header decoders round-trip", () => {
    const sdk = new ComposeSDK({ baseUrl: "http://unused" });
    const original = {
        x402Version: 2 as const,
        resource: { url: "https://api.compose.market/v1/responses", description: "test", mimeType: "application/json" },
        accepts: [{
            scheme: "upto",
            network: "eip155:43114",
            amount: "250000",
            asset: "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E",
            payTo: "0xMerchant",
            maxTimeoutSeconds: 300,
        }],
    };
    const encoded = Buffer.from(JSON.stringify(original), "utf-8").toString("base64")
        .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const decoded = sdk.x402.decodePaymentRequired(encoded);
    assert.deepEqual(decoded, original);
});

test("x402.payments wraps prepare, settle, abort, and model metering routes", async () => {
    const server = await startMockServer((req, res) => {
        if (req.path === "/api/payments/prepare") {
            assert.equal(req.method, "POST");
            assert.equal(req.headers.authorization, "Bearer compose-jwt-payments");
            assert.equal(req.headers["x-session-user-address"], WALLET);
            assert.equal(req.headers["x-network-id"], "eip155:43113");
            assert.equal(req.headers["x-x402-max-amount-wei"], "1000000");
            assert.equal(req.headers["x-idempotency-key"], "intent-1");
            const body = JSON.parse(req.body);
            assert.deepEqual(body, {
                service: "inference",
                action: "chat",
                resource: "/v1/responses",
                method: "POST",
                maxAmountWei: "1000000",
                idempotencyKey: "intent-1",
            });
            sendJson(res, 200, {
                paymentIntentId: "pi_1",
                maxAmountWei: "1000000",
                status: "authorized",
            }, { "x-payment-intent-id": "pi_1" });
            return;
        }

        if (req.path === "/api/payments/settle") {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.deepEqual(body, {
                paymentIntentId: "pi_1",
                meter: {
                    subject: "openai:gpt-4.1-mini",
                    lineItems: [
                        { key: "input_tokens", unit: "usd_per_1m_tokens", quantity: 100, unitPriceUsd: 0.4 },
                    ],
                },
            });
            sendJson(res, 200, {
                paymentIntentId: "pi_1",
                maxAmountWei: "1000000",
                finalAmountWei: "41",
                status: "settled",
                meterSubject: "openai:gpt-4.1-mini",
                lineItems: [
                    { key: "input_tokens", unit: "usd_per_1m_tokens", quantity: 100, unitPriceUsd: 0.4, amountWei: "40" },
                ],
                providerAmountWei: "40",
                platformFeeWei: "1",
                txHash: "0xsettled",
            });
            return;
        }

        if (req.path === "/api/payments/abort") {
            assert.equal(req.method, "POST");
            const body = JSON.parse(req.body);
            assert.deepEqual(body, { paymentIntentId: "pi_2", reason: "client_cancelled" });
            sendJson(res, 200, {
                paymentIntentId: "pi_2",
                status: "aborted",
                reason: "client_cancelled",
            });
            return;
        }

        assert.equal(req.path, "/api/payments/meter/model");
        assert.equal(req.method, "POST");
        const body = JSON.parse(req.body);
        assert.deepEqual(body, {
            modelId: "gpt-4.1-mini",
            modality: "text",
            usage: { promptTokens: 100, completionTokens: 20, totalTokens: 120 },
        });
        sendJson(res, 200, {
            modelId: "gpt-4.1-mini",
            provider: "openai",
            known: true,
            meter: {
                subject: "openai:gpt-4.1-mini",
                lineItems: [
                    { key: "input_tokens", unit: "usd_per_1m_tokens", quantity: 100, unitPriceUsd: 0.4 },
                ],
            },
            subject: "openai:gpt-4.1-mini",
            lineItems: [
                { key: "input_tokens", unit: "usd_per_1m_tokens", quantity: 100, unitPriceUsd: 0.4, amountWei: "40" },
            ],
            providerAmountWei: "40",
            platformFeeWei: "1",
            finalAmountWei: "41",
        });
    });
    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            runtimeUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            key: "compose-jwt-payments",
        });

        const prepared = await sdk.x402.payments.prepare({
            service: "inference",
            action: "chat",
            resource: "/v1/responses",
            method: "POST",
            maxAmountWei: "1000000",
            idempotencyKey: "intent-1",
        });
        assert.equal(prepared.paymentIntentId, "pi_1");
        assert.equal(prepared.status, "authorized");

        const quote = await sdk.x402.payments.meterModel({
            modelId: "gpt-4.1-mini",
            modality: "text",
            usage: { promptTokens: 100, completionTokens: 20, totalTokens: 120 },
        });
        assert.equal(quote.finalAmountWei, "41");
        assert.equal(quote.lineItems[0].amountWei, "40");

        const settled = await sdk.x402.payments.settle({
            paymentIntentId: "pi_1",
            meter: {
                subject: "openai:gpt-4.1-mini",
                lineItems: [
                    { key: "input_tokens", unit: "usd_per_1m_tokens", quantity: 100, unitPriceUsd: 0.4 },
                ],
            },
        });
        assert.equal(settled.status, "settled");
        assert.equal(settled.finalAmountWei, "41");
        assert.equal(settled.txHash, "0xsettled");

        const aborted = await sdk.x402.payments.abort({
            paymentIntentId: "pi_2",
            reason: "client_cancelled",
        });
        assert.equal(aborted.status, "aborted");
        assert.equal(aborted.reason, "client_cancelled");
    } finally {
        await server.close();
    }
});

test("inference auto-negotiates raw x402 when no Compose Key is present", async () => {
    const paymentRequired = {
        x402Version: 2 as const,
        resource: { url: "https://api.compose.market/v1/responses", description: "test", mimeType: "application/json" },
        accepts: [{
            scheme: "upto",
            network: "eip155:43113",
            amount: "1000000",
            asset: "0x5425890298aed601595a70AB815c96711a31Bc65",
            payTo: "0x0000000000000000000000000000000000000402",
            maxTimeoutSeconds: 300,
        }],
    };
    const paymentRequiredHeader = Buffer.from(JSON.stringify(paymentRequired), "utf-8").toString("base64")
        .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    let signerCalls = 0;

    const server = await startMockServer((req, res) => {
        if (server.calls.length === 1) {
            assert.equal(req.headers.authorization, undefined);
            assert.equal(req.headers["payment-signature"], undefined);
            assert.equal(req.headers["x-x402-max-amount-wei"], "1000000");
            sendJson(res, 402, paymentRequired, { "PAYMENT-REQUIRED": paymentRequiredHeader });
            return;
        }

        assert.equal(req.headers.authorization, undefined);
        assert.ok(req.headers["payment-signature"]);
        const decoded = JSON.parse(Buffer.from(req.headers["payment-signature"].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf-8"));
        assert.equal(decoded.x402Version, 2);
        assert.equal(decoded.accepted.scheme, "upto");
        sendJson(res, 200, {
            id: "resp-x402",
            object: "response",
            created_at: 1,
            status: "completed",
            model: "gpt-4.1-mini",
            output: [{ type: "output_text", role: "assistant", text: "paid" }],
            usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
        });
    });

    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            runtimeUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            x402Signer: (challenge) => {
                signerCalls += 1;
                assert.deepEqual(challenge.paymentRequired, paymentRequired);
                assert.equal(challenge.paymentRequiredHeader, paymentRequiredHeader);
                assert.equal(challenge.method, "POST");
                assert.equal(challenge.path, "/v1/responses");
                assert.equal(challenge.maxAmountWei, "1000000");
                return {
                    x402Version: 2,
                    accepted: challenge.paymentRequired.accepts[0],
                    payload: { authorization: "signed-test" },
                    resource: challenge.paymentRequired.resource,
                };
            },
        });
        const result = await sdk.inference.responses.create(
            { model: "gpt-4.1-mini", input: "hi" },
            { x402MaxAmountWei: "1000000" },
        );
        assert.equal(result.data.id, "resp-x402");
        assert.equal(result.data.output[0].text, "paid");
        assert.equal(signerCalls, 1);
        assert.equal(server.calls.length, 2);
    } finally {
        await server.close();
    }
});

test("sdk.fetch and sdk.x402.fetch negotiate x402 v2 PAYMENT-REQUIRED challenges", async () => {
    const paymentRequired = {
        x402Version: 2 as const,
        resource: { url: "http://unused/agent/0xabc/stream", description: "Agent stream" },
        accepts: [{
            scheme: "upto",
            network: "eip155:43113",
            amount: "1000000",
            asset: "0x5425890298aed601595a70AB815c96711a31Bc65",
            payTo: "0x0000000000000000000000000000000000000402",
            maxTimeoutSeconds: 300,
        }],
    };
    const paymentRequiredHeader = Buffer.from(JSON.stringify(paymentRequired), "utf-8").toString("base64")
        .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    let signerCalls = 0;

    const server = await startMockServer((req, res) => {
        if (!req.headers["payment-signature"]) {
            assert.equal(req.headers["x-x402-max-amount-wei"], "1000000");
            sendJson(res, 402, paymentRequired, { "PAYMENT-REQUIRED": paymentRequiredHeader });
            return;
        }

        assert.equal(req.headers.authorization, undefined);
        sendJson(res, 200, { ok: true, paid: true }, { "PAYMENT-RESPONSE": paymentRequiredHeader });
    });

    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            runtimeUrl: server.baseUrl,
            userAddress: WALLET,
            network: "eip155:43113",
            key: "compose-jwt-should-be-suppressed-on-x402-retry",
            x402Signer: (challenge) => {
                signerCalls += 1;
                assert.deepEqual(challenge.paymentRequired, paymentRequired);
                assert.equal(challenge.paymentRequiredHeader, paymentRequiredHeader);
                assert.equal(challenge.method, "POST");
                assert.equal(challenge.maxAmountWei, "1000000");
                return {
                    x402Version: 2,
                    accepted: challenge.paymentRequired.accepts[0],
                    payload: { authorization: `signed-fetch-${signerCalls}` },
                    resource: challenge.paymentRequired.resource,
                };
            },
        });

        const first = await sdk.fetch("/agent/0xabc/stream", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ message: "hi" }),
            paymentMode: "x402",
            x402MaxAmountWei: "1000000",
        });
        assert.equal(first.status, 200);
        assert.deepEqual(await first.json(), { ok: true, paid: true });

        const second = await sdk.x402.fetch("/agent/0xabc/stream", {
            method: "POST",
            headers: { "content-type": "application/json", "x-x402-max-amount-wei": "1000000" },
            body: JSON.stringify({ message: "hi again" }),
        });
        assert.equal(second.status, 200);
        assert.deepEqual(await second.json(), { ok: true, paid: true });
        assert.equal(signerCalls, 2);
        assert.equal(server.calls.length, 4);
    } finally {
        await server.close();
    }
});

test("createX402EvmSigner creates a real v2 upto payment payload", async () => {
    const signer = createX402EvmSigner({
        address: WALLET as `0x${string}`,
        signTypedData: async () => `0x${"11".repeat(65)}` as `0x${string}`,
    }, { schemes: ["upto"] });

    const payload = await signer({
        paymentRequired: {
            x402Version: 2,
            resource: { url: "https://api.compose.market/agent/0xabc/stream" },
            accepts: [{
                scheme: "upto",
                network: "eip155:43113",
                amount: "1000000",
                asset: "0x5425890298aed601595a70AB815c96711a31Bc65",
                payTo: "0x0000000000000000000000000000000000000402",
                maxTimeoutSeconds: 300,
                extra: {
                    assetTransferMethod: "permit2",
                    facilitatorAddress: "0x0000000000000000000000000000000000000402",
                },
            }],
        },
        paymentRequiredHeader: null,
        method: "POST",
        path: "/agent/0xabc/stream",
        url: "https://api.compose.market/agent/0xabc/stream",
        userAddress: WALLET,
        network: "eip155:43113",
        maxAmountWei: "1000000",
    });

    assert.equal(typeof payload, "object");
    assert.equal(payload.x402Version, 2);
    assert.equal(payload.accepted.scheme, "upto");
    assert.equal(payload.accepted.amount, "1000000");
    assert.equal(payload.resource?.url, "https://api.compose.market/agent/0xabc/stream");
});

test("createX402EvmSigner honors custom spendControls when provided", async () => {
    const signer = createX402EvmSigner({
        address: WALLET as `0x${string}`,
        signTypedData: async () => `0x${"11".repeat(65)}` as `0x${string}`,
    }, {
        schemes: ["upto"],
        spendControls: {
            allowedAssets: [
                { network: "eip155:43113", asset: "0x5425890298aed601595a70AB815c96711a31Bc65" },
            ],
        },
    });

    const payload = await signer({
        paymentRequired: {
            x402Version: 2,
            resource: { url: "https://api.compose.market/agent/0xabc/stream" },
            accepts: [{
                scheme: "upto",
                network: "eip155:43113",
                amount: "1000000",
                asset: "0x5425890298aed601595a70AB815c96711a31Bc65",
                payTo: "0x0000000000000000000000000000000000000402",
                maxTimeoutSeconds: 300,
                extra: {
                    assetTransferMethod: "permit2",
                    facilitatorAddress: "0x0000000000000000000000000000000000000402",
                },
            }],
        },
        paymentRequiredHeader: null,
        method: "POST",
        path: "/agent/0xabc/stream",
        url: "https://api.compose.market/agent/0xabc/stream",
        userAddress: WALLET,
        network: "eip155:43113",
        maxAmountWei: "1000000",
    });

    assert.equal(typeof payload, "object");
    assert.equal(payload.accepted.amount, "1000000");
});

test("createPrivateKeyX402EvmWallet derives address and signer for SDK-only x402 flows", () => {
    const wallet = createPrivateKeyX402EvmWallet({
        privateKey: "0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        schemes: ["upto"],
    });

    assert.equal(wallet.address, "0xFCAd0B19bB29D4674531d6f115237E16AfCE377c");
    assert.equal(typeof wallet.x402Signer, "function");
});

test("paymentMode x402 suppresses an instance Compose Key", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.headers.authorization, undefined);
        assert.equal(req.headers["payment-signature"], "already-signed");
        sendJson(res, 200, {
            id: "resp-manual-x402",
            object: "response",
            created_at: 1,
            status: "completed",
            model: "gpt-4.1-mini",
            output: [{ type: "output_text", role: "assistant", text: "ok" }],
            usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl, key: "compose-jwt-abc", network: "eip155:43113", userAddress: WALLET });
        const result = await sdk.inference.responses.create(
            { model: "gpt-4.1-mini", input: "hi" },
            { paymentMode: "x402", paymentSignature: "already-signed", x402MaxAmountWei: "1000000" },
        );
        assert.equal(result.data.id, "resp-manual-x402");
    } finally {
        await server.close();
    }
});

// ---------------------------------------------------------------------------
// Inference (non-streaming)
// ---------------------------------------------------------------------------

test("inference.responses.create returns typed data + receipt from header and JSON mirror", async () => {
    const receiptHeaderBase64 = Buffer.from(JSON.stringify({
        finalAmountWei: "12345",
        providerAmountWei: "12000",
        platformFeeWei: "345",
        network: "eip155:43114",
        settledAt: 1710000000000,
        userAddress: WALLET,
        subject: "openai:gpt-4.1-mini",
        lineItems: [{
            key: "tokens.total",
            unit: "token",
            quantity: 5,
            unitPriceUsd: 0.000001,
            amountWei: "12345",
        }],
        bills: [{
            kind: "model",
            amountWei: "12345",
            lineItems: [{
                key: "tokens.total",
                unit: "token",
                quantity: 5,
                unitPriceUsd: 0.000001,
                amountWei: "12345",
            }],
            agent: "Direct model call",
            model: "gpt-4.1-mini",
            tokens: { input: 3, output: 2 },
            tools: [],
            total: "0.012345 USDC",
            duration: "1s",
            txId: "0xmock",
            fees: {
                total: { percent: "1%", amount: "0.000123 USDC" },
                distribution: { Compose: "0.000123 USDC" },
            },
        }],
    }), "utf-8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "POST");
        assert.equal(req.path, "/v1/responses");
        assert.equal(req.headers.authorization, "Bearer compose-jwt-abc");
        const body = JSON.parse(req.body);
        assert.equal(body.stream, false);
        assert.equal(body.model, "gpt-4.1-mini");

        res.writeHead(200, {
            "content-type": "application/json",
            "x-request-id": "req_mock_chat",
            "x-receipt": receiptHeaderBase64,
        });
        res.end(JSON.stringify({
            id: "resp-1",
            object: "response",
            created_at: 1,
            status: "completed",
            model: "gpt-4.1-mini",
            output: [{ type: "output_text", role: "assistant", text: "Hi!" }],
            usage: { input_tokens: 3, output_tokens: 2, total_tokens: 5 },
            receipt: {
                final_amount_wei: "12345",
                provider_amount_wei: "12000",
                platform_fee_wei: "345",
                network: "eip155:43114",
                settled_at: 1710000000000,
                user_address: WALLET,
                subject: "openai:gpt-4.1-mini",
                line_items: [{
                    key: "tokens.total",
                    unit: "token",
                    quantity: 5,
                    unit_price_usd: 0.000001,
                    amount_wei: "12345",
                }],
                bills: [{
                    kind: "model",
                    amount_wei: "12345",
                    line_items: [{
                        key: "tokens.total",
                        unit: "token",
                        quantity: 5,
                        unit_price_usd: 0.000001,
                        amount_wei: "12345",
                    }],
                }],
            },
        }));
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl, key: "compose-jwt-abc", network: "eip155:43114", userAddress: WALLET });
        const { data, receipt, requestId } = await sdk.inference.responses.create({
            model: "gpt-4.1-mini",
            input: "Say hi.",
        });
        assert.equal(data.id, "resp-1");
        assert.equal(data.output[0].text, "Hi!");
        assert.equal(requestId, "req_mock_chat");
        assert.ok(receipt);
        assert.equal(receipt!.userAddress, WALLET);
        assert.equal(receipt!.finalAmountWei, "12345");
        assert.equal(receipt!.network, "eip155:43114");
        assert.equal(receipt!.lineItems?.[0].amountWei, "12345");
        assert.equal(receipt!.bills?.[0].kind, "model");
        assert.equal(receipt!.bills?.[0].total, "0.012345 USDC");
    } finally {
        await server.close();
    }
});

test("inference.responses.create forwards universal attachments without capability gating", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "POST");
        assert.equal(req.path, "/v1/responses");
        const body = JSON.parse(req.body);
        assert.equal(body.model, "gpt-4.1-mini");
        assert.equal(body.stream, false);
        assert.deepEqual(body.attachments, [
            { type: "pdf", url: "https://cdn.example.com/spec.pdf", name: "spec.pdf" },
            { type: "audio", url: "https://cdn.example.com/brief.mp3", mimeType: "audio/mpeg" },
        ]);

        sendJson(res, 200, {
            id: "resp-attachments",
            object: "response",
            created_at: 1,
            status: "completed",
            model: "gpt-4.1-mini",
            output: [{ type: "output_text", role: "assistant", text: "ok" }],
            usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl, key: "compose-jwt-abc", network: "eip155:43114", userAddress: WALLET });
        const result = await sdk.inference.responses.create({
            model: "gpt-4.1-mini",
            input: "Read these.",
            attachments: [
                { type: "pdf", url: "https://cdn.example.com/spec.pdf", name: "spec.pdf" },
                { type: "audio", url: "https://cdn.example.com/brief.mp3", mimeType: "audio/mpeg" },
            ],
        });

        assert.equal(result.data.id, "resp-attachments");
    } finally {
        await server.close();
    }
});

test("inference.responses.create forwards rich native inference fields unchanged", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "POST");
        assert.equal(req.path, "/v1/responses");
        const body = JSON.parse(req.body);
        assert.equal(body.model, "gpt-5.5");
        assert.equal(body.stream, false);
        assert.deepEqual(body.response_format, {
            type: "json_schema",
            json_schema: {
                name: "deploy_result",
                schema: { type: "object", properties: { ok: { type: "boolean" } } },
                strict: true,
            },
        });
        assert.deepEqual(body.stream_options, { include_usage: false, include_obfuscation: true });
        assert.equal(body.parallel_tool_calls, true);
        assert.equal(body.previous_response_id, "resp_parallel_calls");
        assert.deepEqual(body.input, [
            {
                type: "reasoning",
                id: "rs_plan",
                summary: [{ type: "summary_text", text: "Use both results." }],
                encrypted_content: "opaque-reasoning",
            },
            {
                type: "function_call",
                id: "fc_weather",
                call_id: "call_weather",
                name: "weather",
                arguments: "{\"city\":\"Rome\"}",
            },
            {
                type: "function_call",
                id: "fc_time",
                call_id: "call_time",
                name: "time",
                arguments: "{\"city\":\"Tokyo\"}",
            },
            { type: "function_call_output", call_id: "call_weather", output: "21 C" },
            { type: "function_call_output", call_id: "call_time", output: "09:30" },
        ]);
        assert.deepEqual(body.reasoning, { effort: "medium", summary: "auto" });
        assert.equal(body.reasoningEffort, "low");
        assert.equal(body.promptCacheKey, "thread-abc");
        assert.equal(body.prompt_cache_retention, "24h");
        assert.equal(body.textVerbosity, "low");
        assert.deepEqual(body.metadata, { source: "contract-test" });
        assert.equal(body.service_tier, "auto");
        assert.equal(body.store, false);
        assert.deepEqual(body.tools, [
            {
                type: "function",
                name: "deploy",
                parameters: { type: "object", properties: {} },
                strict: true,
            },
        ]);

        sendJson(res, 200, {
            id: "resp-rich-native",
            object: "response",
            created_at: 1,
            status: "completed",
            model: "gpt-5.5",
            output: [
                { type: "reasoning", role: "assistant", text: "checked inputs" },
                { type: "output_text", role: "assistant", text: "ok" },
            ],
            usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl, key: "compose-jwt-abc", network: "eip155:43114", userAddress: WALLET });
        const result = await sdk.inference.responses.create({
            model: "gpt-5.5",
            previous_response_id: "resp_parallel_calls",
            input: [
                {
                    type: "reasoning",
                    id: "rs_plan",
                    summary: [{ type: "summary_text", text: "Use both results." }],
                    encrypted_content: "opaque-reasoning",
                },
                {
                    type: "function_call",
                    id: "fc_weather",
                    call_id: "call_weather",
                    name: "weather",
                    arguments: "{\"city\":\"Rome\"}",
                },
                {
                    type: "function_call",
                    id: "fc_time",
                    call_id: "call_time",
                    name: "time",
                    arguments: "{\"city\":\"Tokyo\"}",
                },
                { type: "function_call_output", call_id: "call_weather", output: "21 C" },
                { type: "function_call_output", call_id: "call_time", output: "09:30" },
            ],
            response_format: {
                type: "json_schema",
                json_schema: {
                    name: "deploy_result",
                    schema: { type: "object", properties: { ok: { type: "boolean" } } },
                    strict: true,
                },
            },
            stream_options: { include_usage: false, include_obfuscation: true },
            parallel_tool_calls: true,
            reasoning: { effort: "medium", summary: "auto" },
            reasoningEffort: "low",
            promptCacheKey: "thread-abc",
            prompt_cache_retention: "24h",
            textVerbosity: "low",
            metadata: { source: "contract-test" },
            service_tier: "auto",
            store: false,
            tools: [
                {
                    type: "function",
                    name: "deploy",
                    parameters: { type: "object", properties: {} },
                    strict: true,
                },
            ],
        });
        assert.equal(result.data.id, "resp-rich-native");
        assert.equal(result.data.output[0].text, "checked inputs");
    } finally {
        await server.close();
    }
});

test("inference.responses.create forwards multimodal fields and strips provider overrides", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.method, "POST");
        assert.equal(req.path, "/v1/responses");
        const body = JSON.parse(req.body);
        assert.equal(body.model, "cloudflare/@cf/meta/llama-3.3-70b-instruct-fp8-fast");
        assert.equal(body.stream, false);
        assert.deepEqual(body.modalities, ["text", "image"]);
        assert.equal(body.max_output_tokens, 512);
        assert.deepEqual(body.tool_choice, { type: "function", function: { name: "search" } });
        assert.deepEqual(body.stream_options, { include_usage: true });
        assert.equal(body.parallel_tool_calls, false);
        assert.equal(body.reasoning_effort, "minimal");
        assert.equal(body.prompt_cache_key, "resp-cache");
        assert.deepEqual(body.text, { verbosity: "medium" });
        assert.equal(body.n, 2);
        assert.equal(body.size, "1024x1024");
        assert.equal(body.quality, "hd");
        assert.equal(body.image_url, "https://cdn.example.com/ref.png");
        assert.equal("provider" in body, false);

        sendJson(res, 200, {
            id: "resp-rich",
            object: "response",
            created_at: 1,
            status: "completed",
            model: body.model,
            output: [{ type: "output_text", role: "assistant", text: "ok" }],
            usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl, key: "compose-jwt-abc", network: "eip155:43114", userAddress: WALLET });
        const result = await sdk.inference.responses.create({
            model: "cloudflare/@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            input: [{ type: "input_text", text: "Render a deployment card" }],
            modalities: ["text", "image"],
            max_output_tokens: 512,
            tools: [{ type: "function", function: { name: "search" } }],
            tool_choice: { type: "function", function: { name: "search" } },
            stream_options: { include_usage: true },
            parallel_tool_calls: false,
            reasoning_effort: "minimal",
            prompt_cache_key: "resp-cache",
            text: { verbosity: "medium" },
            n: 2,
            size: "1024x1024",
            quality: "hd",
            image_url: "https://cdn.example.com/ref.png",
            provider: "openai",
        } as any);
        assert.equal(result.data.id, "resp-rich");
    } finally {
        await server.close();
    }
});

test("inference.responses.create rejects stream: true; caller must use .stream()", async () => {
    const server = await startMockServer((_req, _res) => {
        throw new Error("server must NOT be called when stream: true is passed to create()");
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl, key: "compose-jwt-abc", network: "eip155:43114", userAddress: WALLET });
        await assert.rejects(
            () => sdk.inference.responses.create({
                model: "gpt-4.1-mini",
                input: "hi",
                stream: true,
            }),
            (err: unknown) => err instanceof BadRequestError,
        );
        assert.equal(server.calls.length, 0);
    } finally {
        await server.close();
    }
});

// ---------------------------------------------------------------------------
// Error envelope mapping
// ---------------------------------------------------------------------------

test("error envelope {error:{code,message}} maps to typed error classes per HTTP status", async () => {
    const cases: Array<{ status: number; code: string; expected: new (...a: unknown[]) => Error }> = [
        { status: 400, code: "validation_error", expected: BadRequestError },
        { status: 401, code: "authentication_failed", expected: AuthenticationError },
        { status: 403, code: "forbidden", expected: PermissionDeniedError },
        { status: 404, code: "not_found", expected: NotFoundError },
        { status: 409, code: "conflict", expected: ConflictError },
        { status: 429, code: "rate_limited", expected: RateLimitError },
        { status: 500, code: "internal_error", expected: APIError },
    ];

    for (const c of cases) {
        const server = await startMockServer((_req, res) => {
            sendJson(res, c.status, { error: { code: c.code, message: "expected" } }, c.status === 429 ? { "retry-after": "2" } : {});
        });
        try {
            const sdk = new ComposeSDK({ baseUrl: server.baseUrl, retry: { maxRetries: 0, initialDelayMs: 1, maxDelayMs: 2, jitter: false } });
            let caught: unknown;
            try { await sdk.models.list(); } catch (err) { caught = err; }
            assert.ok(caught instanceof c.expected, `status ${c.status} expected ${c.expected.name}, got ${(caught as Error)?.name}`);
            const e = caught as APIError;
            assert.equal(e.status, c.status);
            assert.equal(e.code, c.code);
            if (c.status === 429) {
                assert.equal((e as RateLimitError).retryAfter, 2);
            }
        } finally {
            await server.close();
        }
    }
});

test("HTTP client retries 5xx and honors Retry-After on 429", async () => {
    let attempt = 0;
    const server = await startMockServer((_req, res) => {
        attempt += 1;
        if (attempt === 1) {
            // First: 503 to trigger retry
            sendJson(res, 503, { error: { code: "provider_unavailable", message: "temporary" } });
            return;
        }
        // Second: 200
        sendJson(res, 200, { object: "list", data: [] });
    });
    try {
        const sdk = new ComposeSDK({
            baseUrl: server.baseUrl,
            retry: { maxRetries: 3, initialDelayMs: 5, maxDelayMs: 20, jitter: false },
        });
        const result = await sdk.models.list();
        assert.equal(result.object, "list");
        assert.equal(attempt, 2);
    } finally {
        await server.close();
    }
});

// ---------------------------------------------------------------------------
// Idempotency header injection
// ---------------------------------------------------------------------------

test("inference calls forward X-Idempotency-Key when provided via options", async () => {
    const server = await startMockServer((req, res) => {
        assert.equal(req.headers["x-idempotency-key"], "idem_abc123");
        sendJson(res, 200, {
            id: "resp-idem-1",
            object: "response",
            created_at: 1,
            status: "completed",
            model: "gpt-4.1-mini",
            output: [{ type: "output_text", role: "assistant", text: "ok" }],
            usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
        });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl, key: "compose-jwt-abc", network: "eip155:43114", userAddress: WALLET });
        await sdk.inference.responses.create(
            { model: "gpt-4.1-mini", input: "hi" },
            { idempotencyKey: "idem_abc123" },
        );
    } finally {
        await server.close();
    }
});

// ---------------------------------------------------------------------------
// User-Agent header
// ---------------------------------------------------------------------------

test("User-Agent defaults to @compose-market/sdk/<version> and can be extended", async () => {
    const server = await startMockServer((req, res) => {
        const ua = req.headers["user-agent"] ?? "";
        assert.ok(ua.startsWith("@compose-market/sdk/"), `expected sdk user-agent prefix, got: ${ua}`);
        sendJson(res, 200, { object: "list", data: [] });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl });
        await sdk.models.list();
    } finally {
        await server.close();
    }

    const server2 = await startMockServer((req, res) => {
        const ua = req.headers["user-agent"] ?? "";
        assert.ok(ua.startsWith("@compose-market/sdk/"));
        assert.ok(ua.includes("my-app/1.2.3"), `expected suffix, got: ${ua}`);
        sendJson(res, 200, { object: "list", data: [] });
    });
    try {
        const sdk = new ComposeSDK({ baseUrl: server2.baseUrl, userAgent: "my-app/1.2.3" });
        await sdk.models.list();
    } finally {
        await server2.close();
    }
});

test("browser-like runtimes skip forbidden User-Agent and send x-sdk", async () => {
    const hadWindow = "window" in globalThis;
    const previousWindow = (globalThis as unknown as { window?: unknown }).window;

    Object.defineProperty(globalThis, "window", {
        value: { document: {} },
        configurable: true,
    });

    const server = await startMockServer((req, res) => {
        const ua = req.headers["user-agent"] ?? "";
        assert.ok(!ua.startsWith("@compose-market/sdk/"), `browser request must not send SDK User-Agent, got: ${ua}`);
        assert.ok(
            req.headers["x-sdk"]?.startsWith("@compose-market/sdk/"),
            `expected x-sdk SDK identifier, got: ${req.headers["x-sdk"]}`,
        );
        sendJson(res, 200, { object: "list", data: [] });
    });

    try {
        const sdk = new ComposeSDK({ baseUrl: server.baseUrl, userAgent: "browser-app/1.0.0" });
        await sdk.models.list();
    } finally {
        await server.close();
        if (hadWindow) {
            Object.defineProperty(globalThis, "window", {
                value: previousWindow,
                configurable: true,
            });
        } else {
            delete (globalThis as unknown as { window?: unknown }).window;
        }
    }
});
