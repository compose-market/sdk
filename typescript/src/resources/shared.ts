/**
 * Shared resource-level helpers.
 *
 * One implementation of the small utilities every hand-written resource
 * needs: resolving the acting user, building wallet-scoped header bags,
 * merging abort signals, and emitting receipt/budget headers on the SDK
 * event bus. Resources used to carry private copies of each; they now
 * import them from here.
 */

import { BadRequestError } from "../errors.js";
import type { EventBus } from "../events.js";
import type { NetworkId } from "../chains/index.js";
import type { Receipt } from "../types/index.js";
import { extractReceiptFromResponse } from "@compose-market/core/sse/receipt";
import { extractSessionBudgetFromResponse } from "@compose-market/core/sse/budget";

export interface WalletContext {
    getWalletMaybe(): { address: string | null; network: NetworkId | null };
    getTokenMaybe(): string | null;
}

export interface EventedContext extends WalletContext {
    events: EventBus;
}

export function resolveUserAddress(
    input: { userAddress?: string },
    fallback: string | null,
): string {
    const resolved = input.userAddress ?? fallback;
    if (!resolved) {
        throw new BadRequestError({ message: "userAddress is required. Attach a wallet or pass userAddress." });
    }
    return resolved;
}

export function walletHeaders(
    ctx: WalletContext,
    userAddress?: string,
    network?: NetworkId,
): { key?: string; userAddress?: string; network?: NetworkId } {
    const wallet = ctx.getWalletMaybe();
    return {
        key: ctx.getTokenMaybe() ?? undefined,
        userAddress: userAddress ?? wallet.address ?? undefined,
        network: network ?? wallet.network ?? undefined,
    };
}

export function mergeSignals(
    a: AbortSignal | undefined,
    b: AbortSignal,
): { signal: AbortSignal; cleanup: () => void } {
    if (!a) return { signal: b, cleanup: () => { } };
    const controller = new AbortController();
    const forward = () => controller.abort();
    if (a.aborted || b.aborted) controller.abort();
    a.addEventListener("abort", forward, { once: true });
    b.addEventListener("abort", forward, { once: true });
    return {
        signal: controller.signal,
        cleanup: () => {
            a.removeEventListener("abort", forward);
            b.removeEventListener("abort", forward);
        },
    };
}

export function emitHeaders(
    ctx: EventedContext,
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
