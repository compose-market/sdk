import { Error as SdkError } from "../errors.js";
import type { NetworkId } from "../chains/index.js";
import type { HttpClient } from "../http.js";
import type { EventBus } from "../events.js";
import type {
    AgentApprovalResponse,
    AgentConnectorDecisionInput,
    AgentConnectorDecisionResponse,
    AgentDecisionInput,
    AgentRunStateResponse,
    AgentStreamCreateParams,
    AgentWatchParams,
    X402PaymentSigner,
} from "../types/index.js";
import { streamEvents, type RunEvent, type StreamResult } from "@compose-market/core/sse/stream";
import { emitHeaders, mergeSignals } from "./shared.js";
import {
    buildCallHeaders,
    type CallOptions,
    requestResponseWithPayment,
} from "./inference.js";

export interface AgentContext {
    baseUrl: string;
    http: HttpClient;
    getWalletMaybe: () => { address: string | null; network: NetworkId | null };
    getTokenMaybe: () => string | null;
    getX402SignerMaybe?: () => X402PaymentSigner | null;
    events: EventBus;
    userAgent: string;
}

export class Agent {
    constructor(private readonly ctx: AgentContext) { }

    stream(
        params: AgentStreamCreateParams,
        options: CallOptions = {},
    ): AsyncGenerator<RunEvent, StreamResult, void> {
        return driveAgentStream(this.ctx, params, options);
    }

    /**
     * Durable run state for reattach/resume: the thread's current plan state
     * machine (plan + connector requests) persisted in Valkey.
     */
    async runState(params: {
        agentWallet: string;
        runId: string;
        threadId: string;
    }): Promise<AgentRunStateResponse> {
        const wallet = this.ctx.getWalletMaybe();
        const token = this.ctx.getTokenMaybe();
        const path = `/agent/${encodeURIComponent(params.agentWallet)}/runs/${encodeURIComponent(params.runId)}/state`
            + `?threadId=${encodeURIComponent(params.threadId)}`;
        return this.ctx.http.request<AgentRunStateResponse>({
            method: "GET",
            path,
            headers: {
                key: token,
                userAddress: wallet.address,
                network: wallet.network,
            },
        });
    }

    /**
     * Watch a run's plan lifecycle over SSE: snapshot of the current
     * proposal and connector requests, durable child-event replay, then
     * live transitions until the plan reaches a terminal state or the
     * watch times out. Unpaid — observation only.
     */
    watch(
        params: AgentWatchParams,
        options: CallOptions = {},
    ): AsyncGenerator<RunEvent, StreamResult, void> {
        return driveAgentWatch(this.ctx, params, options);
    }

    async stop(params: { agentWallet: string; runId: string; threadId?: string }): Promise<{ stopped: boolean }> {
        const wallet = this.ctx.getWalletMaybe();
        const token = this.ctx.getTokenMaybe();
        const path = `/agent/${encodeURIComponent(params.agentWallet)}/runs/${encodeURIComponent(params.runId)}/stop`;
        const response = await this.ctx.http.request<{ stopped: boolean }>({
            method: "POST",
            path,
            headers: {
                key: token,
                userAddress: wallet.address,
                network: wallet.network,
            },
            body: params.threadId ? { threadId: params.threadId } : {},
        }).withResponse();
        return { stopped: Boolean(response.data?.stopped) };
    }

    async decide(params: AgentDecisionInput): Promise<AgentApprovalResponse> {
        const wallet = this.ctx.getWalletMaybe();
        const token = this.ctx.getTokenMaybe();
        const path = `/agent/${encodeURIComponent(params.agentWallet)}/runs/${encodeURIComponent(params.runId)}/approval`;
        return this.ctx.http.request<AgentApprovalResponse>({
            method: "POST",
            path,
            headers: {
                key: token,
                userAddress: params.approver ?? wallet.address,
                network: wallet.network,
            },
            body: {
                ...(params.approvalId ? { approvalId: params.approvalId } : {}),
                proposalId: params.proposalId,
                ...(params.proposalVersion !== undefined ? { proposalVersion: params.proposalVersion } : {}),
                ...(params.decision ? { decision: params.decision } : {}),
                ...(params.approver ? { approver: params.approver } : {}),
                ...(params.reason ? { reason: params.reason } : {}),
                ...(params.feedback ? { feedback: params.feedback } : {}),
                ...(params.answer !== undefined ? { answer: params.answer } : {}),
            },
        });
    }

    async decideConnector(params: AgentConnectorDecisionInput): Promise<AgentConnectorDecisionResponse> {
        const wallet = this.ctx.getWalletMaybe();
        const token = this.ctx.getTokenMaybe();
        const path = `/agent/${encodeURIComponent(params.agentWallet)}/runs/${encodeURIComponent(params.runId)}/connector`;
        return this.ctx.http.request<AgentConnectorDecisionResponse>({
            method: "POST",
            path,
            headers: {
                key: token,
                userAddress: params.userAddress ?? wallet.address,
                network: wallet.network,
            },
            body: {
                requestId: params.requestId,
                decision: params.decision,
                ...(params.userAddress ? { userAddress: params.userAddress } : {}),
                ...(params.vars ? { vars: params.vars } : {}),
                ...(params.credentials ? { credentials: params.credentials } : {}),
                ...(params.credential ? { credential: params.credential } : {}),
                ...(params.apiKey ? { apiKey: params.apiKey } : {}),
            },
        });
    }
}

async function* driveAgentStream(
    ctx: AgentContext,
    params: AgentStreamCreateParams,
    options: CallOptions,
): AsyncGenerator<RunEvent, StreamResult, void> {
    const { agentWallet, ...body } = params;
    const wallet = ctx.getWalletMaybe();
    const token = ctx.getTokenMaybe();
    const explicitTimeoutMs = typeof options.timeoutMs === "number" && Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
        ? options.timeoutMs
        : undefined;
    const timeoutController = explicitTimeoutMs !== undefined ? new AbortController() : undefined;
    const timer = timeoutController && explicitTimeoutMs !== undefined
        ? setTimeout(() => timeoutController.abort(), explicitTimeoutMs)
        : undefined;
    const requestSignal = timeoutController
        ? mergeSignals(options.signal, timeoutController.signal)
        : { signal: options.signal, cleanup: () => {} };
    let response: Response;

    try {
        response = await requestResponseWithPayment<unknown>(ctx.http, ctx, {
            method: "POST",
            path: `/agent/${encodeURIComponent(agentWallet)}/stream`,
            body,
            headers: {
                ...buildCallHeaders(options, wallet, token),
                runId: params.runId ?? options.runId,
            },
            signal: requestSignal.signal,
            timeoutMs: explicitTimeoutMs ?? Number.POSITIVE_INFINITY,
            expectStream: true,
        }, options);
    } catch (error) {
        requestSignal.cleanup();
        if (timer !== undefined) clearTimeout(timer);
        if (error instanceof SdkError) throw error;
        throw new SdkError({
            code: "network_error",
            message: error instanceof Error ? error.message : String(error),
        });
    }

    try {
        if (!response.ok) {
            const text = await response.text().catch(() => "");
            throw new SdkError({
                code: "upstream_error",
                message: `Agent runtime returned ${response.status}: ${text.slice(0, 500)}`,
                status: response.status,
            });
        }
        if (!response.body) {
            throw new SdkError({ code: "upstream_error", message: "Agent runtime stream had no body" });
        }

        const requestId = response.headers.get("x-request-id") ?? response.headers.get("X-Request-Id");
        const headerReceipt = emitHeaders(ctx, response, requestId, wallet);
        const result = yield* streamEvents(response.body, {
            ...(params.runId ? { runId: params.runId, rootId: params.runId } : {}),
            signal: requestSignal.signal,
        });
        if (result.receipt && !headerReceipt) {
            ctx.events.emit("receipt", {
                userAddress: wallet.address,
                network: wallet.network,
                receipt: result.receipt,
                requestId,
                source: "stream",
            });
        }
        return result.receipt ? result : headerReceipt ? { receipt: headerReceipt } : result;
    } finally {
        if (timer !== undefined) clearTimeout(timer);
        requestSignal.cleanup();
        try { await response.body?.cancel(); } catch { /* best effort */ }
    }
}

async function* driveAgentWatch(
    ctx: AgentContext,
    params: AgentWatchParams,
    options: CallOptions,
): AsyncGenerator<RunEvent, StreamResult, void> {
    const wallet = ctx.getWalletMaybe();
    const token = ctx.getTokenMaybe();
    const explicitTimeoutMs = typeof options.timeoutMs === "number" && Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
        ? options.timeoutMs
        : undefined;
    const timeoutController = explicitTimeoutMs !== undefined ? new AbortController() : undefined;
    const timer = timeoutController && explicitTimeoutMs !== undefined
        ? setTimeout(() => timeoutController.abort(), explicitTimeoutMs)
        : undefined;
    const requestSignal = timeoutController
        ? mergeSignals(options.signal, timeoutController.signal)
        : { signal: options.signal, cleanup: () => {} };
    const query = new URLSearchParams({ threadId: params.threadId });
    if (params.timeoutMs) query.set("timeoutMs", String(params.timeoutMs));
    if (params.afterSeq !== undefined && Number.isFinite(params.afterSeq)) {
        query.set("afterSeq", String(Math.max(0, Math.floor(params.afterSeq))));
    }
    const callHeaders = buildCallHeaders(options, wallet, token);
    if (params.afterSeq !== undefined && Number.isFinite(params.afterSeq)) {
        callHeaders.extra = {
            ...(callHeaders.extra ?? {}),
            "Last-Event-ID": String(Math.max(0, Math.floor(params.afterSeq))),
        };
    }
    let response: Response;

    try {
        response = await requestResponseWithPayment<unknown>(ctx.http, ctx, {
            method: "GET",
            path: `/agent/${encodeURIComponent(params.agentWallet)}/runs/${encodeURIComponent(params.runId)}/events`
                + `?${query.toString()}`,
            headers: callHeaders,
            signal: requestSignal.signal,
            timeoutMs: explicitTimeoutMs ?? Number.POSITIVE_INFINITY,
            expectStream: true,
        }, options);
    } catch (error) {
        requestSignal.cleanup();
        if (timer !== undefined) clearTimeout(timer);
        if (error instanceof SdkError) throw error;
        throw new SdkError({
            code: "network_error",
            message: error instanceof Error ? error.message : String(error),
        });
    }

    try {
        if (!response.ok) {
            const text = await response.text().catch(() => "");
            throw new SdkError({
                code: "upstream_error",
                message: `Agent runtime watch returned ${response.status}: ${text.slice(0, 500)}`,
                status: response.status,
            });
        }
        if (!response.body) {
            throw new SdkError({ code: "upstream_error", message: "Agent runtime watch had no body" });
        }

        return yield* streamEvents(response.body, {
            ...(params.runId ? { runId: params.runId, rootId: params.runId } : {}),
            signal: requestSignal.signal,
        });
    } finally {
        if (timer !== undefined) clearTimeout(timer);
        requestSignal.cleanup();
        try { await response.body?.cancel(); } catch { /* best effort */ }
    }
}

export type { AgentConnectorDecisionInput, AgentDecisionInput, AgentRunStateResponse, AgentStreamCreateParams, AgentWatchParams, RunEvent };
