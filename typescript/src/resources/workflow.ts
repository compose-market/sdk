import { Error as SdkError } from "../errors.js";
import type { NetworkId } from "../chains/index.js";
import type { HttpClient } from "../http.js";
import type { EventBus } from "../events.js";
import type { Receipt, WorkflowStreamCreateParams, X402PaymentSigner } from "../types/index.js";
import { extractReceiptFromResponse } from "@compose-market/core/sse/receipt";
import { extractSessionBudgetFromResponse } from "@compose-market/core/sse/budget";
import { streamEvents, type RunEvent, type StreamResult } from "@compose-market/core/sse/stream";
import { buildCallHeaders, type CallOptions, requestResponseWithPayment } from "./inference.js";

export interface WorkflowResourceContext {
    baseUrl: string;
    http: HttpClient;
    fetch: typeof globalThis.fetch;
    getWalletMaybe: () => { address: string | null; network: NetworkId | null };
    getTokenMaybe: () => string | null;
    getX402SignerMaybe?: () => X402PaymentSigner | null;
    events: EventBus;
    userAgent: string;
}

export class WorkflowResource {
    constructor(private readonly ctx: WorkflowResourceContext) { }

    stream(
        params: WorkflowStreamCreateParams,
        options: CallOptions = {},
    ): AsyncGenerator<RunEvent, StreamResult, void> {
        return driveWorkflowStream(this.ctx, params, options);
    }

    stop(workflowWallet: string, threadId: string, options: { signal?: AbortSignal } = {}): Promise<Response> {
        const wallet = this.ctx.getWalletMaybe();
        const token = this.ctx.getTokenMaybe();
        const headers = new Headers({ "Content-Type": "application/json", "User-Agent": this.ctx.userAgent });
        if (token) headers.set("Authorization", `Bearer ${token}`);
        if (wallet.address) headers.set("x-session-user-address", wallet.address);
        if (wallet.network !== null) headers.set("x-network-id", String(wallet.network));
        return this.ctx.fetch(`${this.ctx.baseUrl}/workflow/${encodeURIComponent(workflowWallet)}/stop`, {
            method: "POST",
            headers,
            body: JSON.stringify({ threadId }),
            signal: options.signal,
        });
    }
}

async function* driveWorkflowStream(
    ctx: WorkflowResourceContext,
    params: WorkflowStreamCreateParams,
    options: CallOptions,
): AsyncGenerator<RunEvent, StreamResult, void> {
    const { workflowWallet, ...body } = params;
    const wallet = ctx.getWalletMaybe();
    const token = ctx.getTokenMaybe();
    const timeoutController = new AbortController();
    const timeoutMs = options.timeoutMs ?? 10 * 60 * 1000;
    const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
    const requestSignal = mergeSignals(options.signal, timeoutController.signal);
    let response: Response;

    try {
        response = await requestResponseWithPayment<unknown>(ctx.http, ctx, {
            method: "POST",
            path: `/workflow/${encodeURIComponent(workflowWallet)}/stream`,
            body,
            headers: {
                ...buildCallHeaders(options, wallet, token),
                runId: params.runId ?? options.runId,
            },
            signal: requestSignal.signal,
            timeoutMs,
            expectStream: true,
        }, options);
    } catch (error) {
        requestSignal.cleanup();
        clearTimeout(timer);
        if (error instanceof SdkError) throw error;
        throw new SdkError({ code: "network_error", message: error instanceof Error ? error.message : String(error) });
    }

    try {
        if (!response.ok) {
            const text = await response.text().catch(() => "");
            throw new SdkError({ code: "upstream_error", message: `Workflow runtime returned ${response.status}: ${text.slice(0, 500)}`, status: response.status });
        }
        if (!response.body) throw new SdkError({ code: "upstream_error", message: "Workflow runtime stream had no body" });

        const requestId = response.headers.get("x-request-id") ?? response.headers.get("X-Request-Id");
        const headerReceipt = emitHeaders(ctx, response, requestId, wallet);
        const result = yield* streamEvents(response.body, {
            ...(params.runId ? { runId: params.runId, rootId: params.runId } : {}),
            signal: requestSignal.signal,
        });
        return result.receipt ? result : headerReceipt ? { receipt: headerReceipt } : result;
    } finally {
        clearTimeout(timer);
        requestSignal.cleanup();
        try { await response.body?.cancel(); } catch { /* best effort */ }
    }
}

function emitHeaders(
    ctx: WorkflowResourceContext,
    response: Response,
    requestId: string | null,
    wallet: { address: string | null; network: NetworkId | null },
): Receipt | null {
    const receipt = extractReceiptFromResponse(response);
    const { budget, sessionInvalidReason } = extractSessionBudgetFromResponse(response);
    if (receipt) ctx.events.emit("receipt", { userAddress: wallet.address, network: wallet.network, receipt, requestId, source: "response-header" });
    if (budget) ctx.events.emit("budget", { userAddress: wallet.address, network: wallet.network, snapshot: budget, requestId });
    if (sessionInvalidReason) ctx.events.emit("sessionInvalid", { userAddress: wallet.address, network: wallet.network, reason: sessionInvalidReason, requestId });
    return receipt;
}

function mergeSignals(a: AbortSignal | undefined, b: AbortSignal): { signal: AbortSignal; cleanup: () => void } {
    if (!a) return { signal: b, cleanup: () => { } };
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (a.aborted || b.aborted) controller.abort();
    a.addEventListener("abort", abort, { once: true });
    b.addEventListener("abort", abort, { once: true });
    return { signal: controller.signal, cleanup: () => { a.removeEventListener("abort", abort); b.removeEventListener("abort", abort); } };
}

export type { WorkflowStreamCreateParams, RunEvent as WorkflowEvent };
