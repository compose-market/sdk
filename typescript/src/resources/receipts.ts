import type { APIPromise, HttpClient } from "../http.js";
import type { NetworkId } from "../chains/index.js";
import { BadRequestError } from "../errors.js";
import type { ListResponse } from "../types/index.js";

interface ReceiptsContext {
    getWalletMaybe(): { address: string | null; network: NetworkId | null };
}

export interface ReceiptListOptions {
    network?: NetworkId;
    limit?: number;
    signal?: AbortSignal;
    timeoutMs?: number;
}

function normalizeLimit(value: number | undefined): number | undefined {
    if (value === undefined) return undefined;
    if (!Number.isInteger(value) || value <= 0) {
        throw new BadRequestError({ message: "limit must be a positive integer" });
    }
    return Math.min(value, 100);
}

export class Receipts {
    constructor(
        private readonly client: HttpClient,
        private readonly ctx: ReceiptsContext,
    ) { }

    list(input: ReceiptListOptions = {}): APIPromise<ListResponse> {
        const wallet = this.ctx.getWalletMaybe();
        if (!wallet.address) {
            throw new BadRequestError({
                message: "receipts.list() requires wallet context. Call sdk.wallets.attach({ address, network }) first, or pass userAddress to the constructor.",
            });
        }
        const network = input.network ?? wallet.network;
        if (!network) {
            throw new BadRequestError({
                message: "receipts.list() needs a network, either in options or via sdk.wallets.attach(...).",
            });
        }

        return this.client.request<ListResponse>({
            method: "GET",
            path: "/api/receipts",
            query: {
                network,
                limit: normalizeLimit(input.limit),
            },
            headers: {
                userAddress: wallet.address,
                network: network ?? undefined,
            },
            signal: input.signal,
            timeoutMs: input.timeoutMs,
        });
    }
}
