/**
 * Shared instrumentation for billable inference responses.
 *
 * Every resource method that produces a `Completion<T>` routes through
 * `instrumentResponse(...)` to extract the settlement receipt and the live
 * session-budget snapshot from response headers, emit them on the SDK event
 * bus, and build the public return shape.
 */

import type { EventBus } from "../events.js";
import type { NetworkId } from "../chains/index.js";
import type {
    Receipt,
    SessionBudgetSnapshot,
    SessionInvalidReason,
    X402PaymentSigner,
} from "../types/index.js";
import { extractReceiptFromResponse } from "@compose-market/core/sse/receipt";
import { extractSessionBudgetFromResponse } from "@compose-market/core/sse/budget";

export interface InstrumentedResult<T> {
    data: T;
    response: Response;
    receipt: Receipt | null;
    requestId: string | null;
    budget: SessionBudgetSnapshot | null;
    sessionInvalidReason: SessionInvalidReason | null;
}

export interface InferenceContext {
    getWalletMaybe(): { address: string | null; network: NetworkId | null };
    getTokenMaybe(): string | null;
    getX402SignerMaybe?(): X402PaymentSigner | null;
    events: EventBus;
}

export function instrumentBillableResponse<T>(
    ctx: InferenceContext,
    response: Response,
    data: T,
): InstrumentedResult<T> {
    const requestId = response.headers.get("x-request-id") ?? response.headers.get("X-Request-Id");
    const receipt = extractReceiptFromResponse(response, data as unknown as Record<string, unknown>);
    const { budget, sessionInvalidReason } = extractSessionBudgetFromResponse(response);
    const walletCtx = ctx.getWalletMaybe();

    if (receipt) {
        ctx.events.emit("receipt", {
            userAddress: walletCtx.address,
            network: walletCtx.network,
            receipt,
            requestId,
            source: response.headers.get("x-receipt") ? "response-header" : "body",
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

    return { data, response, receipt, requestId, budget, sessionInvalidReason };
}
