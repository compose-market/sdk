import type { HttpClient, RequestOptions } from "../http.js";
import type { NetworkId } from "../chains/index.js";
import type {
    Receipt,
    PaymentMode,
    ResponseObject,
    ResponsesCreateParams,
    SessionBudgetSnapshot,
    SessionInvalidReason,
    X402PaymentSignature,
    X402PaymentSigner,
} from "../types/index.js";
import { AuthenticationError, BadRequestError, Error, PaymentRequiredError } from "../errors.js";
import { streamEvents, type RunEvent, type StreamResult } from "@compose-market/core/sse/stream";
import { encodePaymentSignature } from "./x402.js";
import { mergeSignals } from "./shared.js";
import {
    instrumentBillableResponse,
    type InferenceContext,
} from "./instrumentation.js";

export type { InferenceContext } from "./instrumentation.js";

export interface CallOptions {
    signal?: AbortSignal;
    timeoutMs?: number;
    idempotencyKey?: string;
    runId?: string;
    x402MaxAmountWei?: string;
    paymentSignature?: X402PaymentSignature;
    /**
     * Payment path for this call.
     * - auto: use Compose Key first when present, otherwise negotiate raw x402.
     * - key: require the Compose Key path and do not fall back to x402.
     * - x402: suppress Compose Key auth and negotiate raw x402.
     */
    paymentMode?: PaymentMode;
    /** Per-call signer used to answer a PAYMENT-REQUIRED challenge. */
    x402Signer?: X402PaymentSigner;
    /** Override the Compose Key for this call. Passing `null` forces the raw x402 path. */
    key?: string | null;
    /** Override the end-user wallet address for this call. */
    userAddress?: string;
    /** Override the chain id for this call. */
    network?: NetworkId;
    /** Extra protocol headers (for example `x-plan-approval`). */
    headers?: Record<string, string | undefined>;
}

/**
 * Typed wrapper returned by every billable, non-streaming inference call.
 *
 * `data`               — the parsed JSON body.
 * `receipt`            — the settlement receipt decoded from `X-Receipt`
 *                        (or mirrored from the `receipt` body field).
 * `requestId`          — the server-issued `X-Request-Id` for tracing.
 * `response`           — the raw `Response` (still-readable if the caller asked
 *                        for `.asResponse()` directly; consumed here).
 * `budget`             — live `x-session-budget-*` snapshot parsed from
 *                        response headers, or `null` if the endpoint did not
 *                        emit budget headers.
 * `sessionInvalidReason` — truthy `x-session-invalid` value when the
 *                        session must be torn down as a side effect of this
 *                        call (budget depleted, revoked, etc).
 */
export interface Completion<T> {
    data: T;
    receipt: Receipt | null;
    requestId: string | null;
    response: Response;
    budget: SessionBudgetSnapshot | null;
    sessionInvalidReason: SessionInvalidReason | null;
}

export function buildCallHeaders(
    options: CallOptions | undefined,
    ctxWallet: { address: string | null; network: NetworkId | null },
    ctxToken: string | null,
) {
    // When the caller explicitly passes `key: null`, force the raw x402
    // path by suppressing the instance-level token. Any other value (string or
    // undefined) falls back to the instance token.
    const tokenResolved = options?.paymentMode === "x402"
        ? null
        : options && "key" in options
            ? options.key
            : ctxToken;

    return {
        userAddress: options?.userAddress ?? ctxWallet.address ?? undefined,
        network: options?.network ?? ctxWallet.network ?? undefined,
        key: tokenResolved ?? undefined,
        paymentSignature: options?.paymentSignature ? encodePaymentSignature(options.paymentSignature) : undefined,
        x402MaxAmountWei: options?.x402MaxAmountWei,
        idempotencyKey: options?.idempotencyKey,
        runId: options?.runId,
        extra: options?.headers,
    };
}

function resolvePaymentMode(options: CallOptions | undefined): PaymentMode {
    return options?.paymentMode ?? "auto";
}

function resolveX402Signer(ctx: InferenceContext, options: CallOptions | undefined): X402PaymentSigner | null {
    return options?.x402Signer ?? ctx.getX402SignerMaybe?.() ?? null;
}

async function buildX402RetryConfig(
    error: unknown,
    config: RequestOptions,
    ctx: InferenceContext,
    options: CallOptions | undefined,
): Promise<RequestOptions | null> {
    if (!(error instanceof PaymentRequiredError) || !error.paymentRequired) {
        return null;
    }
    if (resolvePaymentMode(options) === "key") {
        return null;
    }
    const signer = resolveX402Signer(ctx, options);
    if (!signer) {
        return null;
    }

    const wallet = ctx.getWalletMaybe();
    const signed = await signer({
        paymentRequired: error.paymentRequired,
        paymentRequiredHeader: error.paymentRequiredHeader,
        method: config.method,
        path: config.path,
        url: error.paymentRequired.resource.url,
        body: config.body,
        userAddress: options?.userAddress ?? wallet.address,
        network: options?.network ?? wallet.network,
        maxAmountWei: options?.x402MaxAmountWei,
    });

    return {
        ...config,
        headers: {
            ...(config.headers ?? {}),
            key: null,
            paymentSignature: encodePaymentSignature(signed),
        },
    };
}

function shouldRetryInvalidKeyAsX402(
    error: unknown,
    ctx: InferenceContext,
    options: CallOptions | undefined,
): boolean {
    return error instanceof AuthenticationError
        && resolvePaymentMode(options) === "auto"
        && Boolean(ctx.getTokenMaybe())
        && Boolean(resolveX402Signer(ctx, options));
}

function suppressKey(config: RequestOptions): RequestOptions {
    return {
        ...config,
        headers: {
            ...(config.headers ?? {}),
            key: null,
            paymentSignature: undefined,
        },
    };
}

async function requestJsonWithPayment<T>(
    client: HttpClient,
    ctx: InferenceContext,
    config: RequestOptions,
    options: CallOptions | undefined,
): Promise<{ data: T; response: Response }> {
    try {
        return await client.request<T>(config).withResponse();
    } catch (error) {
        const retryConfig = await buildX402RetryConfig(error, config, ctx, options);
        if (retryConfig) return client.request<T>(retryConfig).withResponse();

        if (shouldRetryInvalidKeyAsX402(error, ctx, options)) {
            const challengeConfig = suppressKey(config);
            try {
                return await client.request<T>(challengeConfig).withResponse();
            } catch (challengeError) {
                const signedRetryConfig = await buildX402RetryConfig(challengeError, challengeConfig, ctx, options);
                if (signedRetryConfig) return client.request<T>(signedRetryConfig).withResponse();
                throw challengeError;
            }
        }

        throw error;
    }
}

export async function requestResponseWithPayment<T>(
    client: HttpClient,
    ctx: InferenceContext,
    config: RequestOptions,
    options: CallOptions | undefined,
): Promise<Response> {
    try {
        return await client.request<T>(config).asResponse();
    } catch (error) {
        const retryConfig = await buildX402RetryConfig(error, config, ctx, options);
        if (retryConfig) return client.request<T>(retryConfig).asResponse();

        if (shouldRetryInvalidKeyAsX402(error, ctx, options)) {
            const challengeConfig = suppressKey(config);
            try {
                return await client.request<T>(challengeConfig).asResponse();
            } catch (challengeError) {
                const signedRetryConfig = await buildX402RetryConfig(challengeError, challengeConfig, ctx, options);
                if (signedRetryConfig) return client.request<T>(signedRetryConfig).asResponse();
                throw challengeError;
            }
        }

        throw error;
    }
}

/**
 * Read the response header / body pair produced by a billable call, extract
 * receipt + budget + invalid-reason, emit them on the SDK event bus, and
 * return the public `Completion<T>` shape.
 */
function toCompletion<T>(
    ctx: InferenceContext,
    response: Response,
    data: T,
): Completion<T> {
    const result = instrumentBillableResponse(ctx, response, data);
    return {
        data: result.data,
        receipt: result.receipt,
        requestId: result.requestId,
        response: result.response,
        budget: result.budget,
        sessionInvalidReason: result.sessionInvalidReason,
    };
}

/**
 * Emit budget / receipt / invalid events for a streaming response. The receipt
 * is attached optionally because streaming calls produce it via the in-band
 * `receipt` SSE frame, not necessarily via the header.
 */
function emitStreamingEvents(
    ctx: InferenceContext,
    response: Response,
    receipt: Receipt | null,
    requestId: string | null,
): { budget: SessionBudgetSnapshot | null; sessionInvalidReason: SessionInvalidReason | null } {
    const walletCtx = ctx.getWalletMaybe();
    // Budget / session-invalid headers are set on the initial SSE response
    // (before the stream body), so extracting them from `response` is fine.
    const { extractSessionBudgetFromResponse } = budgetExtractor;
    const { budget, sessionInvalidReason } = extractSessionBudgetFromResponse(response);

    if (receipt) {
        ctx.events.emit("receipt", {
            userAddress: walletCtx.address,
            network: walletCtx.network,
            receipt,
            requestId,
            source: "stream",
        });
    }
    if (budget) {
        ctx.events.emit("budget", {
            userAddress: walletCtx.address,
            network: walletCtx.network,
            snapshot: budget,
            requestId,
        });
    }
    if (sessionInvalidReason) {
        ctx.events.emit("sessionInvalid", {
            userAddress: walletCtx.address,
            network: walletCtx.network,
            reason: sessionInvalidReason,
            requestId,
        });
    }
    return { budget, sessionInvalidReason };
}

// Lazy-loaded to avoid a circular import through instrumentation.ts -> budget.ts
// (budget.ts is a pure leaf, so we just import it directly).
import * as budgetExtractor from "@compose-market/core/sse/budget";

function mergeSignals(a: AbortSignal | undefined, b: AbortSignal): { signal: AbortSignal; cleanup: () => void } {
    if (!a) return { signal: b, cleanup: () => { } };
    const c = new AbortController();
    const forward = () => c.abort();
    if (a.aborted || b.aborted) c.abort();
    a.addEventListener("abort", forward, { once: true });
    b.addEventListener("abort", forward, { once: true });
    return {
        signal: c.signal,
        cleanup: () => {
            a.removeEventListener("abort", forward);
            b.removeEventListener("abort", forward);
        },
    };
}

function cleanse<T extends Record<string, unknown>>(params: T): T {
    const { provider: _provider, ...body } = params;
    return body as T;
}

// ---------------------------------------------------------------------------
// Responses API
// ---------------------------------------------------------------------------

class ResponsesNamespace {
    constructor(
        private readonly client: HttpClient,
        private readonly ctx: InferenceContext,
    ) { }

    async create(
        params: ResponsesCreateParams,
        options?: CallOptions,
    ): Promise<Completion<ResponseObject>> {
        if (params.stream === true) {
            throw new BadRequestError({
                message: "Pass stream: true only to responses.stream(). Use create() for non-streaming calls.",
            });
        }
        const { data, response } = await requestJsonWithPayment<ResponseObject>(this.client, this.ctx, {
            method: "POST",
            path: "/v1/responses",
            body: { ...cleanse(params), stream: false },
            headers: buildCallHeaders(options, this.ctx.getWalletMaybe(), this.ctx.getTokenMaybe()),
            signal: options?.signal,
            timeoutMs: options?.timeoutMs,
        }, options);
        return toCompletion(this.ctx, response, data);
    }

    stream(
        params: ResponsesCreateParams,
        options?: CallOptions,
    ): AsyncGenerator<RunEvent, StreamResult, void> {
        return streamResponses(this.client, this.ctx, params, options);
    }

    async get(responseId: string, options?: CallOptions): Promise<ResponseObject> {
        return this.client.request<ResponseObject>({
            method: "GET",
            path: `/v1/responses/${encodeURIComponent(responseId)}`,
            headers: buildCallHeaders(options, this.ctx.getWalletMaybe(), this.ctx.getTokenMaybe()),
            signal: options?.signal,
            timeoutMs: options?.timeoutMs,
        });
    }

    async inputItems(responseId: string, options?: CallOptions): Promise<{ object: "list"; data: Record<string, unknown>[] }> {
        return this.client.request({
            method: "GET",
            path: `/v1/responses/${encodeURIComponent(responseId)}/input_items`,
            headers: buildCallHeaders(options, this.ctx.getWalletMaybe(), this.ctx.getTokenMaybe()),
            signal: options?.signal,
            timeoutMs: options?.timeoutMs,
        });
    }

    async append(
        responseId: string,
        params: { input?: unknown; params?: Record<string, unknown>; custom_params?: Record<string, unknown>;[key: string]: unknown } | unknown,
        options?: CallOptions,
    ): Promise<{ object: "list"; data: Record<string, unknown>[] }> {
        const body = params && typeof params === "object" && !Array.isArray(params)
            ? params as Record<string, unknown>
            : { input: params };
        return this.client.request({
            method: "POST",
            path: `/v1/responses/${encodeURIComponent(responseId)}/input_items`,
            body,
            headers: buildCallHeaders(options, this.ctx.getWalletMaybe(), this.ctx.getTokenMaybe()),
            signal: options?.signal,
            timeoutMs: options?.timeoutMs,
        });
    }

    async cancel(responseId: string, options?: CallOptions): Promise<ResponseObject> {
        return this.client.request<ResponseObject>({
            method: "POST",
            path: `/v1/responses/${encodeURIComponent(responseId)}/cancel`,
            headers: buildCallHeaders(options, this.ctx.getWalletMaybe(), this.ctx.getTokenMaybe()),
            signal: options?.signal,
            timeoutMs: options?.timeoutMs,
        });
    }
}

async function* streamResponses(
    client: HttpClient,
    ctx: InferenceContext,
    params: ResponsesCreateParams,
    options: CallOptions | undefined,
): AsyncGenerator<RunEvent, StreamResult, void> {
    const timeoutController = new AbortController();
    const timeoutMs = options?.timeoutMs ?? 10 * 60 * 1000;
    const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
    const requestSignal = mergeSignals(options?.signal, timeoutController.signal);

    let response: Response;
    try {
        response = await requestResponseWithPayment<unknown>(client, ctx, {
            method: "POST",
            path: "/v1/responses",
            body: { ...cleanse(params), stream: true },
            headers: buildCallHeaders(options, ctx.getWalletMaybe(), ctx.getTokenMaybe()),
            signal: requestSignal.signal,
            timeoutMs,
            expectStream: true,
        }, options);
    } catch (fetchError) {
        requestSignal.cleanup();
        clearTimeout(timer);
        throw fetchError;
    }

    if (!response.body) {
        throw new Error({ code: "upstream_error", message: "Streaming response had no body" });
    }

    try {
        const requestId = response.headers.get("x-request-id") ?? response.headers.get("X-Request-Id");
        const streamOptions = {
            ...(options?.runId ? { runId: options.runId, rootId: options.runId } : {}),
            signal: requestSignal.signal,
            terminationMode: "inference" as const,
        };
        const result = yield* streamEvents(response.body, streamOptions);
        emitStreamingEvents(ctx, response, result.receipt ?? null, requestId);
        return result;
    } finally {
        clearTimeout(timer);
        requestSignal.cleanup();
        try { response.body?.cancel(); } catch { /* best-effort */ }
    }
}


// ---------------------------------------------------------------------------
// Top-level inference resource
// ---------------------------------------------------------------------------

export class Inference {
    readonly responses: ResponsesNamespace;

    constructor(
        client: HttpClient,
        ctx: InferenceContext,
    ) {
        this.responses = new ResponsesNamespace(client, ctx);
    }
}
