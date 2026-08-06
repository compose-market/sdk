import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

import {
    BadRequestError,
    ComposeSDK,
    type Event,
} from "../src/index.ts";
import { fullJitterDelay } from "../src/resources/updates.ts";

const WALLET = `0x${"11".repeat(20)}`;

async function listen(server: Server): Promise<string> {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
}

async function close(server: Server): Promise<void> {
    await new Promise<void>((resolve) => server.close(() => resolve()));
}

function frame(response: ServerResponse, event: Record<string, unknown>): void {
    response.write(`data: ${JSON.stringify(event)}\n\n`);
}

test("Keys domain subscriptions use only explicit identity, sanitize frames, and reconnect after leases", async () => {
    let calls = 0;
    const requests: IncomingMessage[] = [];
    const server = createServer((request, response) => {
        requests.push(request);
        calls += 1;
        const url = new URL(request.url ?? "/", "http://unused");
        assert.equal(url.pathname, "/api/keys/events");
        assert.equal(url.searchParams.get("userAddress"), WALLET);
        assert.equal(request.headers.authorization, undefined);
        assert.equal(request.headers["x-session-user-address"], undefined);
        assert.equal(request.headers["x-network-id"], undefined);
        response.writeHead(200, { "content-type": "text/event-stream", connection: "keep-alive" });
        frame(response, { type: "ready", domain: "keys", timestamp: `ready-${calls}`, address: WALLET });
        if (calls === 1) {
            frame(response, {
                type: "invalidate",
                domain: "keys",
                reason: "created",
                timestamp: "changed",
                token: "must-not-pass",
            });
            frame(response, {
                type: "lease",
                domain: "keys",
                timestamp: "rotate",
                leaseMs: 110_000,
                retryAfterMs: 1,
                signature: "must-not-pass",
            });
            response.end();
        }
    });

    const baseUrl = await listen(server);
    try {
        const sdk = new ComposeSDK({
            baseUrl,
            userAddress: `0x${"22".repeat(20)}`,
            network: "eip155:43114",
            key: "compose-secret",
            retry: { maxRetries: 0, initialDelayMs: 1, maxDelayMs: 1, jitter: false },
        });
        const controller = new AbortController();
        const iterator = sdk.keys.subscribe({ userAddress: WALLET, signal: controller.signal })[Symbol.asyncIterator]();

        const ready = await iterator.next();
        const invalidate = await iterator.next();
        const lease = await iterator.next();
        const reconnected = await iterator.next();
        controller.abort();
        const done = await iterator.next();

        assert.deepEqual(ready.value, { type: "ready", domain: "keys", timestamp: "ready-1" });
        assert.deepEqual(invalidate.value, { type: "invalidate", domain: "keys", reason: "created", timestamp: "changed" });
        assert.deepEqual(lease.value, {
            type: "lease", domain: "keys", timestamp: "rotate", leaseMs: 110_000, retryAfterMs: 1,
        });
        assert.deepEqual(reconnected.value, { type: "ready", domain: "keys", timestamp: "ready-2" });
        assert.equal(done.done, true);
        assert.equal(calls, 2);
        assert.equal(requests.length, 2);
    } finally {
        for (const request of requests) request.destroy();
        await close(server);
    }
});

test("Analytics domain subscriptions retry 429 and 5xx but terminate on other 4xx", async () => {
    let retryCalls = 0;
    const retryServer = createServer((_request, response) => {
        retryCalls += 1;
        if (retryCalls === 1) {
            response.writeHead(429, { "content-type": "application/json", "retry-after": "0" });
            response.end(JSON.stringify({ error: { code: "rate_limited", message: "retry" } }));
            return;
        }
        if (retryCalls === 2) {
            response.writeHead(503, { "content-type": "application/json" });
            response.end(JSON.stringify({ error: { code: "upstream_error", message: "retry" } }));
            return;
        }
        response.writeHead(200, { "content-type": "text/event-stream" });
        frame(response, { type: "ready", domain: "inference-analytics", timestamp: "ready" });
    });
    const retryBaseUrl = await listen(retryServer);
    try {
        const sdk = new ComposeSDK({ baseUrl: retryBaseUrl });
        const controller = new AbortController();
        const iterator = sdk.analytics.subscribe({ userAddress: WALLET, signal: controller.signal })[Symbol.asyncIterator]();
        const ready = await iterator.next();
        controller.abort();
        await iterator.next();
        assert.deepEqual(ready.value, { type: "ready", domain: "inference-analytics", timestamp: "ready" });
        assert.equal(retryCalls, 3);
    } finally {
        await close(retryServer);
    }

    let terminalCalls = 0;
    const terminalServer = createServer((_request, response) => {
        terminalCalls += 1;
        response.writeHead(404, { "content-type": "application/json" });
        response.end(JSON.stringify({ error: { code: "not_found", message: "pair missing" } }));
    });
    const terminalBaseUrl = await listen(terminalServer);
    try {
        const sdk = new ComposeSDK({ baseUrl: terminalBaseUrl });
        const iterator = sdk.analytics.subscribe({ userAddress: WALLET })[Symbol.asyncIterator]();
        await assert.rejects(iterator.next(), (error: unknown) => (
            typeof error === "object" && error !== null && "status" in error && error.status === 404
        ));
        assert.equal(terminalCalls, 1);
    } finally {
        await close(terminalServer);
    }
});

test("domain subscriptions require explicit identity and full jitter is capped at ten seconds", () => {
    const sdk = new ComposeSDK({
        baseUrl: "http://127.0.0.1:1",
        userAddress: WALLET,
        network: "eip155:43114",
    });
    assert.throws(
        () => sdk.keys.subscribe({} as { userAddress: string }),
        (error: unknown) => error instanceof BadRequestError,
    );
    assert.throws(
        () => sdk.analytics.subscribe({} as { userAddress: string }),
        (error: unknown) => error instanceof BadRequestError,
    );
    assert.equal(fullJitterDelay(1, () => 0.5), 250);
    assert.equal(fullJitterDelay(20, () => 0.5), 5_000);
});

test("domain event public type accepts only sanitized ready, invalidate, and lease variants", () => {
    const events: Event[] = [
        { type: "ready", domain: "keys", timestamp: "now" },
        { type: "invalidate", domain: "inference-analytics", reason: "telemetry", timestamp: "now" },
        { type: "lease", domain: "keys", timestamp: "now", leaseMs: 110_000, retryAfterMs: 1 },
    ];
    assert.deepEqual(events.map((event) => event.type), ["ready", "invalidate", "lease"]);
});

test("x402 source and generated list contracts require owner only and every KeyRecord network", async () => {
    const [spec, operation, request, model] = await Promise.all([
        readFile(join(process.cwd(), "../shared/specs/x402.openapi.yaml"), "utf8"),
        readFile(join(process.cwd(), "generated/x402/src/funcs/keys-list.ts"), "utf8"),
        readFile(join(process.cwd(), "generated/x402/src/models/operations/list.ts"), "utf8"),
        readFile(join(process.cwd(), "generated/x402/src/models/key-record.ts"), "utf8"),
    ]);
    const keysPath = spec.slice(spec.indexOf('  "/api/keys":'), spec.indexOf('  "/api/keys/{keyId}":'));
    const listOperation = keysPath.slice(keysPath.indexOf("    get:"));
    assert.match(listOperation, /SessionUserAddressHeader/);
    assert.doesNotMatch(listOperation, /NetworkHeader/);
    const keyRecord = spec.slice(spec.indexOf("    KeyRecord:"), spec.indexOf("    ActiveSessionMetadata:"));
    assert.match(keyRecord, /required:[^]*- network/);

    assert.doesNotMatch(operation, /x-network-id/);
    assert.doesNotMatch(request, /xNetworkId|x-network-id/);
    assert.match(model, /network: string;/);
    assert.match(model, /network: types\.string\(\)/);
    assert.doesNotMatch(model, /network\?:|network: types\.optional/);
});
