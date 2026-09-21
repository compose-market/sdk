/**
 * Universal x402 Facilitator-as-a-Service Server Middleware & Utilities.
 *
 * Enables third-party developers, platforms, and creators to monetize arbitrary
 * HTTP endpoints with instant x402 crypto micropayments, custom pricing, and
 * automated platform fee settlement out of the box.
 */

import { decodeBase64Utf8 } from "@compose-market/core";
import type { NetworkId } from "../chains/index.js";
import type {
    PaymentPayload,
    PaymentRequired,
    PaymentRequirements,
    PaymentRequiredResource,
    VerifyResponse,
    SettleResponse,
    MeterLineItem,
} from "../types/index.js";

const DEFAULT_FACILITATOR_URL = "https://api.compose.market";
const PLATFORM_FEE_BASIS_POINTS = 100n; // 1% fee
const USDC_DECIMALS_SCALE = 1_000_000n; // $1.00 = 1,000,000 units

export interface X402ServerPricing {
    /** Fixed price in USD (e.g. 0.05 for $0.05) */
    amountUsd?: number;
    /** Fixed atomic amount in token base units (e.g. "50000" for $0.05) */
    amountWei?: string;
    /** Metered line items for usage-based billing */
    meter?: {
        subject: string;
        lineItems: MeterLineItem[];
    };
}

export interface X402ServerOptions {
    /** The recipient wallet address (EVM 0x..., SVM Base58, or NEAR) for payment settlement */
    payTo: string;
    /** Pricing configuration or dynamic resolver function */
    pricing: X402ServerPricing | ((req: unknown) => X402ServerPricing | Promise<X402ServerPricing>);
    /** Base URL of the Facilitator service. Defaults to process.env.COMPOSE_API_URL or https://api.compose.market */
    facilitatorUrl?: string;
    /** Explicit CAIP-2 network required for payment (required unless supplied per request) */
    network?: NetworkId | string;
    /** Token asset address or symbol */
    asset?: string;
    /** Human-readable description of the service / resource */
    description?: string;
    /** Canonical resource URI / path (default: current request URL) */
    resource?: string;
    /** Response mime type (default: application/json) */
    mimeType?: string;
    /** Custom x402 extensions passed cleanly without project prefixes or version suffixes */
    extensions?: Record<string, unknown>;
    /** Maximum timeout allowed for signature verification in seconds (default: 300) */
    timeoutSeconds?: number;
}

export interface X402PaymentContext {
    verified: boolean;
    payer?: string;
    network?: string;
    amountWei?: string;
    txHash?: string;
    settled: boolean;
    mode: "x402" | "session";
}