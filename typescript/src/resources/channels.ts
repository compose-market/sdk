import type { APIPromise, HttpClient } from "../http.js";
import type { NetworkId } from "../chains/index.js";
import { BadRequestError } from "../errors.js";
import type {
    ChannelDisconnectInput,
    ChannelDisconnectResponse,
    ChannelGetResponse,
    ChannelLinkInput,
    ChannelLinkResponse,
    ChannelListResponse,
    ChannelName,
    ChannelStatusInput,
    ChannelStatusResponse,
} from "../types/index.js";
import { resolveUserAddress } from "./shared.js";

interface Context {
    getWalletMaybe(): { address: string | null; network: NetworkId | null };
}

interface Options {
    signal?: AbortSignal;
    timeoutMs?: number;
}

const CHANNEL_STRIPPED_HEADERS = [
    "authorization",
    "x-network-id",
    "x-run-id",
    "x-session-active",
    "x-session-budget-remaining",
    "x-session-user-address",
    "x-payment-intent-id",
    "payment-signature",
] as const;

function user(input: { userAddress?: string }, fallback: string | null): string {
    const resolved = input.userAddress ?? fallback;
    if (!resolved) {
        throw new BadRequestError({ message: "userAddress is required. Attach a wallet or pass userAddress." });
    }
    return resolved;
}

function agent(input: { agentWallet?: string }): string {
    if (!input.agentWallet) {
        throw new BadRequestError({ message: "agentWallet is required." });
    }
    return input.agentWallet;
}

export class Channels {
    constructor(
        private readonly client: HttpClient,
        private readonly ctx: Context,
    ) { }

    list(options: Options = {}): APIPromise<ChannelListResponse> {
        return this.client.request<ChannelListResponse>({
            method: "GET",
            path: "/channels",
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            stripDefaultHeaders: [...CHANNEL_STRIPPED_HEADERS],
        });
    }

    get(channel: ChannelName, options: Options = {}): APIPromise<ChannelGetResponse> {
        return this.client.request<ChannelGetResponse>({
            method: "GET",
            path: `/channels/${encodeURIComponent(channel)}`,
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            stripDefaultHeaders: [...CHANNEL_STRIPPED_HEADERS],
        });
    }

    link(channel: ChannelName, input: ChannelLinkInput, options: Options = {}): APIPromise<ChannelLinkResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const agentWallet = agent(input);
        return this.client.request<ChannelLinkResponse>({
            method: "POST",
            path: `/channels/${encodeURIComponent(channel)}/link`,
            body: { ...input, userAddress, agentWallet },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
            stripDefaultHeaders: [...CHANNEL_STRIPPED_HEADERS],
        });
    }

    status(channel: ChannelName, input: ChannelStatusInput, options: Options = {}): APIPromise<ChannelStatusResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const agentWallet = agent(input);
        return this.client.request<ChannelStatusResponse>({
            method: "GET",
            path: `/channels/${encodeURIComponent(channel)}/status`,
            query: { userAddress, agentWallet, accountId: input.accountId, threadId: input.threadId },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            stripDefaultHeaders: [...CHANNEL_STRIPPED_HEADERS],
        });
    }

    disconnect(channel: ChannelName, input: ChannelDisconnectInput, options: Options = {}): APIPromise<ChannelDisconnectResponse> {
        const userAddress = user(input, this.ctx.getWalletMaybe().address);
        const agentWallet = agent(input);
        return this.client.request<ChannelDisconnectResponse>({
            method: "POST",
            path: `/channels/${encodeURIComponent(channel)}/disconnect`,
            body: { ...input, userAddress, agentWallet },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
            stripDefaultHeaders: [...CHANNEL_STRIPPED_HEADERS],
        });
    }
}
