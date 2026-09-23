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

function base64UrlEncode(value: string): string {
    if (typeof Buffer !== "undefined") {
        return Buffer.from(value, "utf-8").toString("base64")
            .replace(/\+/g, "-")
            .replace(/\//g, "_")
            .replace(/=+$/, "");
    }
    const bytes = new TextEncoder().encode(value);
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return globalThis.btoa(binary)
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
}

function calculateTotalAtomicAmount(pricing: X402ServerPricing): {
    sellerAmountWei: string;
    platformFeeWei: string;
    totalAmountWei: string;
} {
    let sellerWei = 0n;
    if (pricing.amountWei) {
        sellerWei = BigInt(pricing.amountWei);
    } else if (typeof pricing.amountUsd === "number") {
        sellerWei = BigInt(Math.round(pricing.amountUsd * Number(USDC_DECIMALS_SCALE)));
    } else if (pricing.meter?.lineItems?.length) {
        let totalMicro = 0n;
        for (const item of pricing.meter.lineItems) {
            const itemMicro = BigInt(Math.round(item.quantity * item.unitPriceUsd * Number(USDC_DECIMALS_SCALE)));
            totalMicro += itemMicro;
        }
        sellerWei = totalMicro;
    }

    if (sellerWei <= 0n) {
        return { sellerAmountWei: "0", platformFeeWei: "0", totalAmountWei: "0" };
    }

    const platformFee = (sellerWei * PLATFORM_FEE_BASIS_POINTS + 9999n) / 10000n;
    const total = sellerWei + platformFee;

    return {
        sellerAmountWei: sellerWei.toString(),
        platformFeeWei: platformFee.toString(),
        totalAmountWei: total.toString(),
    };
}

function resolveNetwork(explicit?: string, configured?: string): string {
    const picked = (explicit || configured || "").trim();
    if (!picked) {
        throw new Error("network is required (pass options.network or x-network-id / accepted.network)");
    }
    return picked;
}

/**
 * Builds a spec-compliant x402 v2 PaymentRequired challenge object.
 */
export async function buildPaymentRequired(
    options: X402ServerOptions,
    context: {
        resource: string;
        request?: unknown;
        network?: string;
        asset?: string;
    },
): Promise<{ paymentRequired: PaymentRequired; headerValue: string }> {
    const resolvedPricing = typeof options.pricing === "function"
        ? await options.pricing(context.request)
        : options.pricing;

    const { totalAmountWei } = calculateTotalAtomicAmount(resolvedPricing);
    const network = resolveNetwork(context.network, options.network);
    const maxTimeoutSeconds = options.timeoutSeconds ?? 300;
    const asset = (context.asset || options.asset || "").trim();

    const extra: Record<string, unknown> = {
        ...(options.extensions || {}),
    };

    if (resolvedPricing.meter) {
        extra.metering = resolvedPricing.meter;
    }

    const requirement: PaymentRequirements = {
        scheme: "exact",
        network,
        amount: totalAmountWei,
        asset,
        payTo: options.payTo,
        maxTimeoutSeconds,
        ...(Object.keys(extra).length > 0 ? { extra } : {}),
    };

    const resourceObj: PaymentRequiredResource = {
        url: options.resource || context.resource,
        ...(options.description ? { description: options.description } : {}),
        ...(options.mimeType ? { mimeType: options.mimeType } : { mimeType: "application/json" }),
    };

    const paymentRequired: PaymentRequired = {
        x402Version: 2,
        accepts: [requirement],
        resource: resourceObj,
    };

    const headerValue = base64UrlEncode(JSON.stringify(paymentRequired));
    return { paymentRequired, headerValue };
}

function resolveFacilitatorUrl(customUrl?: string): string {
    if (customUrl) return customUrl.replace(/\/+$/, "");
    if (typeof process !== "undefined" && process.env?.COMPOSE_API_URL) {
        return process.env.COMPOSE_API_URL.replace(/\/+$/, "");
    }
    return DEFAULT_FACILITATOR_URL;
}

function readHeader(
    headers: Headers | Record<string, string | string[] | undefined>,
    name: string,
): string | null {
    if (headers instanceof Headers) {
        return headers.get(name);
    }
    const target = name.toLowerCase();
    for (const [key, value] of Object.entries(headers)) {
        if (key.toLowerCase() === target) {
            return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
        }
    }
    return null;
}

function extractPaymentSignature(headers: Headers | Record<string, string | string[] | undefined>): string | null {
    const direct = readHeader(headers, "payment-signature");
    if (direct) return direct;
    const auth = readHeader(headers, "authorization");
    if (auth && auth.toLowerCase().startsWith("x402 ")) {
        return auth.slice(5).trim();
    }
    return null;
}

function parsePaymentPayload(rawSignature: string): PaymentPayload {
    try {
        if (rawSignature.startsWith("{")) {
            return JSON.parse(rawSignature) as PaymentPayload;
        }
        return JSON.parse(decodeBase64Utf8(rawSignature)) as PaymentPayload;
    } catch (err) {
        throw new Error(`Invalid x402 payment signature format: ${err instanceof Error ? err.message : String(err)}`);
    }
}

type PreparedPayment =
    | {
        ok: true;
        paymentPayload: PaymentPayload;
        requirements: PaymentRequirements;
        verifyData: VerifyResponse;
        context: X402PaymentContext;
    }
    | {
        ok: false;
        status: number;
        body: unknown;
        headers?: Record<string, string>;
    };

async function prepareAndVerify(
    options: X402ServerOptions,
    facilitatorUrl: string,
    input: {
        headers: Headers | Record<string, string | string[] | undefined>;
        resource: string;
        request: unknown;
    },
): Promise<PreparedPayment> {
    const rawSignature = extractPaymentSignature(input.headers);
    const headerNetwork = readHeader(input.headers, "x-network-id")?.trim() || undefined;

    if (!rawSignature) {
        try {
            const { paymentRequired, headerValue } = await buildPaymentRequired(options, {
                resource: input.resource,
                request: input.request,
                network: headerNetwork,
            });
            return {
                ok: false,
                status: 402,
                body: paymentRequired,
                headers: { "PAYMENT-REQUIRED": headerValue },
            };
        } catch (err) {
            return {
                ok: false,
                status: 400,
                body: {
                    error: {
                        code: "network_required",
                        message: err instanceof Error ? err.message : "network is required",
                    },
                },
            };
        }
    }

    let paymentPayload: PaymentPayload;
    try {
        paymentPayload = parsePaymentPayload(rawSignature);
    } catch (err) {
        return {
            ok: false,
            status: 400,
            body: {
                error: {
                    code: "invalid_payment_signature",
                    message: err instanceof Error ? err.message : "Malformed payment signature",
                },
            },
        };
    }

    const acceptedNetwork = paymentPayload.accepted?.network?.trim() || "";
    if (!acceptedNetwork) {
        return {
            ok: false,
            status: 400,
            body: {
                error: {
                    code: "network_required",
                    message: "Payment payload accepted.network is required",
                },
            },
        };
    }
    if (options.network && acceptedNetwork !== options.network) {
        return {
            ok: false,
            status: 402,
            body: {
                error: {
                    code: "network_mismatch",
                    message: `Payment network ${acceptedNetwork} does not match required network ${options.network}`,
                },
            },
        };
    }

    const { paymentRequired } = await buildPaymentRequired(options, {
        resource: input.resource,
        request: input.request,
        network: options.network || acceptedNetwork,
        asset: options.asset || paymentPayload.accepted?.asset,
    });
    const requirements = paymentRequired.accepts[0];

    const verifyRes = await fetch(`${facilitatorUrl}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ x402Version: 2, paymentPayload, paymentRequirements: requirements }),
    });

    if (!verifyRes.ok) {
        const errorBody = await verifyRes.json().catch(() => ({}));
        return { ok: false, status: verifyRes.status, body: errorBody };
    }

    const verifyData = (await verifyRes.json()) as VerifyResponse;
    if (!verifyData.isValid) {
        return {
            ok: false,
            status: 402,
            body: {
                error: {
                    code: verifyData.invalidReason || "invalid_payment",
                    message: verifyData.invalidMessage || "Payment verification failed",
                },
            },
        };
    }

    return {
        ok: true,
        paymentPayload,
        requirements,
        verifyData,
        context: {
            verified: true,
            payer: verifyData.payer,
            network: requirements.network,
            amountWei: requirements.amount,
            settled: false,
            mode: "x402",
        },
    };
}

async function settleVerified(
    facilitatorUrl: string,
    prepared: Extract<PreparedPayment, { ok: true }>,
): Promise<{ ok: true; settleData: SettleResponse; headers: Record<string, string> } | { ok: false; status: number; body: unknown }> {
    const settleRes = await fetch(`${facilitatorUrl}/settle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            x402Version: 2,
            paymentPayload: prepared.paymentPayload,
            paymentRequirements: prepared.requirements,
        }),
    });

    const settleData = settleRes.ok
        ? (await settleRes.json()) as SettleResponse
        : {
            success: false,
            errorReason: "settlement_failed",
            errorMessage: `Facilitator settlement failed with status ${settleRes.status}`,
        } satisfies SettleResponse;

    if (!settleData.success) {
        return {
            ok: false,
            status: 402,
            body: {
                error: {
                    code: settleData.errorReason || "settlement_failed",
                    message: settleData.errorMessage || "Payment settlement failed",
                },
            },
        };
    }

    prepared.context.payer = settleData.payer || prepared.verifyData.payer;
    prepared.context.network = settleData.network || prepared.requirements.network;
    prepared.context.amountWei = settleData.amount || prepared.requirements.amount;
    prepared.context.txHash = settleData.transaction;
    prepared.context.settled = true;

    const headers: Record<string, string> = {
        "PAYMENT-RESPONSE": base64UrlEncode(JSON.stringify(settleData)),
    };
    if (settleData.transaction) {
        headers["X-Transaction-Hash"] = settleData.transaction;
    }
    return { ok: true, settleData, headers };
}

/**
 * Creates Express / Connect compatible middleware to gate endpoints with x402.
 * Verifies payment before invoking downstream handlers and settles strictly
 * when the handler succeeds (`statusCode < 400`).
 */
export function createX402Middleware(options: X402ServerOptions) {
    const facilitatorUrl = resolveFacilitatorUrl(options.facilitatorUrl);

    return async function x402Middleware(
        req: {
            headers: Record<string, string | string[] | undefined>;
            method?: string;
            originalUrl?: string;
            url?: string;
            x402?: X402PaymentContext;
        },
        res: {
            statusCode?: number;
            status(code: number): typeof res;
            setHeader(key: string, value: string): void;
            json(data: unknown): unknown;
            end(data?: unknown): unknown;
            headersSent?: boolean;
        },
        next: (err?: unknown) => void,
    ): Promise<void> {
        const resource = options.resource || req.originalUrl || req.url || "/";
        try {
            const prepared = await prepareAndVerify(options, facilitatorUrl, {
                headers: req.headers,
                resource,
                request: req,
            });
            if (!prepared.ok) {
                for (const [k, v] of Object.entries(prepared.headers ?? {})) {
                    res.setHeader(k, v);
                }
                res.status(prepared.status).json(prepared.body);
                return;
            }

            req.x402 = prepared.context;

            let trackedStatus = res.statusCode ?? 200;
            let settledOrSkipped = false;
            const origStatus = res.status.bind(res);
            const origJson = res.json.bind(res);
            const origEnd = res.end.bind(res);

            res.status = (code: number) => {
                trackedStatus = code;
                res.statusCode = code;
                return origStatus(code);
            };

            const finalizeWithSettlement = async (send: () => unknown): Promise<unknown> => {
                if (settledOrSkipped) return send();
                settledOrSkipped = true;
                const code = res.statusCode ?? trackedStatus;
                if (code >= 400) {
                    return send();
                }
                const settled = await settleVerified(facilitatorUrl, prepared);
                if (!settled.ok) {
                    origStatus(settled.status);
                    return origJson(settled.body);
                }
                for (const [k, v] of Object.entries(settled.headers)) {
                    res.setHeader(k, v);
                }
                return send();
            };

            res.json = (data: unknown) => finalizeWithSettlement(() => origJson(data));
            res.end = (data?: unknown) => finalizeWithSettlement(() => origEnd(data));

            next();
        } catch (err) {
            next(err);
        }
    };
}

/**
 * Universal Web Fetch Request -> Response wrapper for x402 monetization.
 * Verifies payment before invoking `handler` and settles strictly when
 * `response.status < 400`.
 */
export function withX402(
    handler: (req: Request, context?: { x402?: X402PaymentContext }) => Promise<Response>,
    options: X402ServerOptions,
): (req: Request) => Promise<Response> {
    const facilitatorUrl = resolveFacilitatorUrl(options.facilitatorUrl);

    return async function handleWithX402(req: Request): Promise<Response> {
        const url = new URL(req.url);
        const resource = options.resource || url.pathname;

        const prepared = await prepareAndVerify(options, facilitatorUrl, {
            headers: req.headers,
            resource,
            request: req,
        });
        if (!prepared.ok) {
            return new Response(JSON.stringify(prepared.body), {
                status: prepared.status,
                headers: {
                    "Content-Type": "application/json",
                    ...(prepared.headers ?? {}),
                },
            });
        }

        const response = await handler(req, { x402: prepared.context });
        if (response.status >= 400) {
            return response;
        }

        const settled = await settleVerified(facilitatorUrl, prepared);
        if (!settled.ok) {
            return new Response(JSON.stringify(settled.body), {
                status: settled.status,
                headers: { "Content-Type": "application/json" },
            });
        }

        const newHeaders = new Headers(response.headers);
        for (const [k, v] of Object.entries(settled.headers)) {
            newHeaders.set(k, v);
        }

        return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers: newHeaders,
        });
    };
}
