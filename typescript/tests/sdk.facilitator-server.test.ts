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