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