/**
 * Unit & Integration tests for Universal x402 Facilitator-as-a-Service server middleware.
 */

import assert from "node:assert/strict";
import test from "node:test";

import {
    buildPaymentRequired,
    createX402Middleware,
    withX402,
} from "../src/facilitator/index.js";
import type { PaymentPayload, VerifyResponse, SettleResponse } from "../src/types/index.js";

function base64UrlDecode(value: string): string {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    const padding = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
    return Buffer.from(normalized + padding, "base64").toString("utf-8");
}

function base64UrlEncode(value: string): string {
    return Buffer.from(value, "utf-8").toString("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
}

test("buildPaymentRequired calculates seller amount + 1% platform fee correctly from USD", async () => {
    const { paymentRequired, headerValue } = await buildPaymentRequired(
        {
            payTo: "0x1111111111111111111111111111111111111111",
            pricing: { amountUsd: 0.05 }, // $0.05 = 50,000 units. 1% fee = 500 units. Total = 50,500.
            network: "eip155:8453",
            asset: "USDC",
            description: "Premium Analysis Endpoint",
        },
        { resource: "/v1/premium-analysis" },
    );

    assert.equal(paymentRequired.x402Version, 2);
    assert.equal(paymentRequired.resource.url, "/v1/premium-analysis");
    assert.equal(paymentRequired.resource.description, "Premium Analysis Endpoint");
    assert.equal(paymentRequired.accepts.length, 1);

    const requirement = paymentRequired.accepts[0];
    assert.equal(requirement.scheme, "exact");
    assert.equal(requirement.network, "eip155:8453");
    assert.equal(requirement.payTo, "0x1111111111111111111111111111111111111111");
    assert.equal(requirement.amount, "50500");
    assert.equal(requirement.asset, "USDC");

    // Header decoding
    const decoded = JSON.parse(base64UrlDecode(headerValue));
    assert.deepEqual(decoded, paymentRequired);

    // Requires explicit network (zero hardcoded single-chain default)
    await assert.rejects(
        () => buildPaymentRequired(
            { payTo: "0x1111111111111111111111111111111111111111", pricing: { amountUsd: 0.05 } },
            { resource: "/v1/missing-net" },
        ),
        /network is required/i,
    );
});

test("buildPaymentRequired handles metered line items and attaches metering extension cleanly", async () => {
    const { paymentRequired } = await buildPaymentRequired(
        {
            payTo: "0x2222222222222222222222222222222222222222",
            pricing: {
                meter: {
                    subject: "custom-job-compute",
                    lineItems: [
                        { key: "compute-seconds", unit: "second", quantity: 10, unitPriceUsd: 0.01 }, // $0.10
                        { key: "output-mb", unit: "megabyte", quantity: 5, unitPriceUsd: 0.02 },       // $0.10
                    ],
                },
            },
            network: "eip155:10", // Optimism
            extensions: {
                customFeature: "enabled",
            },
        },
        { resource: "/jobs/compute" },
    );

    const requirement = paymentRequired.accepts[0];
    // Total seller = $0.20 = 200,000 units. 1% platform fee = 2,000. Total = 202,000.
    assert.equal(requirement.amount, "202000");
    assert.equal(requirement.extra?.customFeature, "enabled");

    // Clean metering extension: NO "compose-" prefix, NO "-v1" versioning suffix
    assert.ok(requirement.extra?.metering);
    assert.equal((requirement.extra?.metering as any).subject, "custom-job-compute");
    assert.equal((requirement.extra?.metering as any).lineItems.length, 2);
});

test("createX402Middleware returns 402 with challenge when no payment signature is present", async () => {
    const middleware = createX402Middleware({
        payTo: "0x3333333333333333333333333333333333333333",
        pricing: { amountUsd: 0.01 }, // $0.01 -> 10,000 units + 100 units fee = 10,100
        network: "eip155:8453",
        asset: "USDC",
        resource: "/api/data",
    });

    let statusCode = 0;
    const headers: Record<string, string> = {};
    let jsonBody: any = null;

    const mockReq = {
        headers: {},
        url: "/api/data",
    };
    const mockRes = {
        status(code: number) {
            statusCode = code;
            return this;
        },
        setHeader(key: string, value: string) {
            headers[key] = value;
        },
        json(data: any) {
            jsonBody = data;
        },
        end() {},
    };

    let nextCalled = false;
    await middleware(mockReq, mockRes, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(statusCode, 402);
    assert.ok(headers["PAYMENT-REQUIRED"]);
    assert.equal(jsonBody.x402Version, 2);
    assert.equal(jsonBody.accepts[0].amount, "10100");
});

test("createX402Middleware rejects malformed payment signature with 400", async () => {
    const middleware = createX402Middleware({
        payTo: "0x3333333333333333333333333333333333333333",
        pricing: { amountUsd: 0.01 },
    });

    let statusCode = 0;
    let jsonBody: any = null;

    const mockReq = {
        headers: {
            "payment-signature": "not-valid-base64-or-json!@#$",
        },
        url: "/api/data",
    };
    const mockRes = {
        status(code: number) {
            statusCode = code;
            return this;
        },
        setHeader() {},
        json(data: any) {
            jsonBody = data;
        },
        end() {},
    };

    let nextCalled = false;
    await middleware(mockReq, mockRes, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(statusCode, 400);
    assert.equal(jsonBody.error.code, "invalid_payment_signature");
});

test("createX402Middleware verifies, settles, attaches context, and calls next()", async () => {
    // Mock global fetch to simulate facilitator /verify and /settle
    const originalFetch = globalThis.fetch;
    const fetchCalls: Array<{ url: string; body: any }> = [];

    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const body = init?.body ? JSON.parse(String(init.body)) : null;
        fetchCalls.push({ url, body });

        if (url.endsWith("/verify")) {
            const verifyRes: VerifyResponse = {
                isValid: true,
                payer: "0xBuyerWalletAddress111111111111111111111111",
            };
            return new Response(JSON.stringify(verifyRes), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        if (url.endsWith("/settle")) {
            const settleRes: SettleResponse = {
                success: true,
                payer: "0xBuyerWalletAddress111111111111111111111111",
                network: "eip155:8453",
                amount: "10100",
                transaction: "0xTxHashSettled123456789",
            };
            return new Response(JSON.stringify(settleRes), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        return new Response("Not found", { status: 404 });
    };

    try {
        const middleware = createX402Middleware({
            payTo: "0xSellerWalletAddress222222222222222222222222",
            pricing: { amountUsd: 0.01 },
            facilitatorUrl: "https://mock-facilitator.internal",
        });

        const fakePayload: PaymentPayload = {
            x402Version: 2,
            accepted: {
                scheme: "exact",
                network: "eip155:8453",
                amount: "10100",
                asset: "USDC",
                payTo: "0xSellerWalletAddress222222222222222222222222",
                maxTimeoutSeconds: 300,
            },
            payload: {
                signature: "0xValidSignatureBytesHere",
            },
        };

        const headers: Record<string, string> = {};
        const mockReq: any = {
            headers: {
                "payment-signature": base64UrlEncode(JSON.stringify(fakePayload)),
            },
            url: "/api/protected",
        };
        const mockRes = {
            status() { return this; },
            setHeader(key: string, value: string) {
                headers[key] = value;
            },
            json() {},
            end() {},
        };

        let nextCalled = false;
        let finished: Promise<unknown> | unknown;
        await middleware(mockReq, mockRes, () => {
            nextCalled = true;
            assert.equal(mockReq.x402.verified, true);
            assert.equal(mockReq.x402.settled, false);
            finished = mockRes.status(200).json({ ok: true });
        });
        await finished;

        assert.equal(nextCalled, true);
        assert.ok(headers["PAYMENT-RESPONSE"]);
        assert.equal(headers["X-Transaction-Hash"], "0xTxHashSettled123456789");

        // Verify context on request
        assert.ok(mockReq.x402);
        assert.equal(mockReq.x402.verified, true);
        assert.equal(mockReq.x402.settled, true);
        assert.equal(mockReq.x402.payer, "0xBuyerWalletAddress111111111111111111111111");
        assert.equal(mockReq.x402.txHash, "0xTxHashSettled123456789");

        // Verify facilitator calls
        assert.equal(fetchCalls.length, 2);
        assert.equal(fetchCalls[0].url, "https://mock-facilitator.internal/verify");
        assert.equal(fetchCalls[1].url, "https://mock-facilitator.internal/settle");
        for (const { body } of fetchCalls) {
            assert.deepEqual(Object.keys(body).sort(), ["paymentPayload", "paymentRequirements", "x402Version"]);
            assert.equal(body.x402Version, 2);
            assert.deepEqual(body.paymentPayload, fakePayload);
            assert.deepEqual(body.paymentRequirements, fakePayload.accepted);
        }
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("withX402 wraps standard Request -> Response handler with post-handler settlement and skips settle on 5xx", async () => {
    const originalFetch = globalThis.fetch;
    const fetchCalls: Array<{ url: string; body: any }> = [];

    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        fetchCalls.push({ url, body: JSON.parse(String(init?.body)) });
        if (url.endsWith("/verify")) {
            return new Response(JSON.stringify({ isValid: true, payer: "0xBuyer1" }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        if (url.endsWith("/settle")) {
            return new Response(JSON.stringify({ success: true, payer: "0xBuyer1", transaction: "0xTxDone" }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        return new Response("Not found", { status: 404 });
    };

    try {
        const handler = withX402(
            async (req, ctx) => {
                if (new URL(req.url).searchParams.get("fail") === "1") {
                    return new Response(JSON.stringify({ error: "boom" }), { status: 500 });
                }
                return new Response(JSON.stringify({ message: "Hello paid user!", payer: ctx?.x402?.payer }), {
                    status: 200,
                    headers: { "Content-Type": "application/json" },
                });
            },
            {
                payTo: "0xSellerWalletAddress333333333333333333333333",
                pricing: { amountUsd: 0.10 },
                network: "eip155:8453",
                asset: "USDC",
                facilitatorUrl: "https://mock-facilitator.internal",
            },
        );

        // 1. Unauthenticated request -> Expect 402
        const unauthReq = new Request("https://myserver.com/api/greeting");
        const res402 = await handler(unauthReq);
        assert.equal(res402.status, 402);
        assert.ok(res402.headers.get("PAYMENT-REQUIRED"));

        // 2. Paid request with valid payment-signature -> Expect 200 with PAYMENT-RESPONSE
        const fakePayload: PaymentPayload = {
            x402Version: 2,
            accepted: {
                scheme: "exact",
                network: "eip155:8453",
                amount: "101000",
                asset: "USDC",
                payTo: "0xSellerWalletAddress333333333333333333333333",
                maxTimeoutSeconds: 300,
            },
            payload: { signature: "0xSig123" },
        };

        // 3. Failing handler (>= 400) must NOT trigger /settle
        const failRes = await handler(new Request("https://myserver.com/api/greeting?fail=1", {
            headers: { "payment-signature": base64UrlEncode(JSON.stringify(fakePayload)) },
        }));
        assert.equal(failRes.status, 500);
        assert.equal(fetchCalls.filter((c) => c.url.endsWith("/settle")).length, 0);
        fetchCalls.length = 0;

        const paidReq = new Request("https://myserver.com/api/greeting", {
            headers: {
                "payment-signature": base64UrlEncode(JSON.stringify(fakePayload)),
            },
        });
        const res200 = await handler(paidReq);
        assert.equal(res200.status, 200);
        assert.ok(res200.headers.get("PAYMENT-RESPONSE"));
        assert.equal(res200.headers.get("X-Transaction-Hash"), "0xTxDone");

        const body = await res200.json();
        assert.equal(body.message, "Hello paid user!");
        assert.equal(body.payer, "0xBuyer1");
        assert.deepEqual(fetchCalls.map(({ url }) => url), [
            "https://mock-facilitator.internal/verify",
            "https://mock-facilitator.internal/settle",
        ]);
        for (const { body: requestBody } of fetchCalls) {
            assert.deepEqual(Object.keys(requestBody).sort(), ["paymentPayload", "paymentRequirements", "x402Version"]);
            assert.equal(requestBody.x402Version, 2);
            assert.deepEqual(requestBody.paymentPayload, fakePayload);
            assert.deepEqual(requestBody.paymentRequirements, fakePayload.accepted);
        }
    } finally {
        globalThis.fetch = originalFetch;
    }
});
