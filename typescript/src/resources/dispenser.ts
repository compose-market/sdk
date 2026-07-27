import type { APIPromise, HttpClient } from "../http.js";
import type { NetworkId } from "../chains/index.js";
import { BadRequestError } from "../errors.js";
import type {
    DispenserCheckResponse,
    DispenserClaimInput,
    DispenserClaimResponse,
    DispenserStatusByChainResponse,
    DispenserStatusResponse,
} from "../types/index.js";

interface DispenserContext {
    getWalletMaybe(): { address: string | null; network: NetworkId | null };
}

interface DispenserRequestOptions {
    signal?: AbortSignal;
    timeoutMs?: number;
}

function address(input: { address?: string }, fallback: string | null): string {
    const resolved = input.address ?? fallback;
    if (!resolved) {
        throw new BadRequestError({ message: "address is required. Attach a wallet or pass address." });
    }
    return resolved;
}

export class DispenserResource {
    constructor(
        private readonly client: HttpClient,
        private readonly ctx: DispenserContext,
    ) {}

    claim(input: DispenserClaimInput = {}, options: DispenserRequestOptions = {}): APIPromise<DispenserClaimResponse> {
        const wallet = this.ctx.getWalletMaybe();
        const resolvedAddress = address(input, wallet.address);
        const network = input.network ?? wallet.network;
        if (network === null || network === undefined) {
            throw new BadRequestError({ message: "network is required. Attach a wallet or pass network." });
        }
        return this.client.request<DispenserClaimResponse>({
            method: "POST",
            path: "/api/dispenser/claim",
            body: {
                address: resolvedAddress,
                network,
            },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }

    status(options?: DispenserRequestOptions): APIPromise<DispenserStatusResponse>;
    status(network: NetworkId, options?: DispenserRequestOptions): APIPromise<DispenserStatusByChainResponse>;
    status(
        networkOrOptions?: NetworkId | DispenserRequestOptions,
        maybeOptions: DispenserRequestOptions = {},
    ): APIPromise<DispenserStatusResponse | DispenserStatusByChainResponse> {
        const network = typeof networkOrOptions === "string" ? networkOrOptions : undefined;
        const options = typeof networkOrOptions === "string" ? maybeOptions : networkOrOptions ?? {};
        return this.client.request<DispenserStatusResponse | DispenserStatusByChainResponse>({
            method: "GET",
            path: network === undefined ? "/api/dispenser/status" : `/api/dispenser/status/${encodeURIComponent(network)}`,
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    check(input: { address?: string } = {}, options: DispenserRequestOptions = {}): APIPromise<DispenserCheckResponse> {
        const wallet = this.ctx.getWalletMaybe();
        const resolvedAddress = address(input, wallet.address);
        return this.client.request<DispenserCheckResponse>({
            method: "GET",
            path: `/api/dispenser/check/${encodeURIComponent(resolvedAddress)}`,
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }
}
