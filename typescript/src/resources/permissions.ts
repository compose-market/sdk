import type { APIPromise, HttpClient } from "../http.js";
import type { NetworkId } from "../chains/index.js";
import { BadRequestError } from "../errors.js";
import { resolveUserAddress, walletHeaders } from "./shared.js";
import type {
    PermissionGrantInput,
    PermissionListInput,
    PermissionListResponse,
    PermissionRevokeInput,
    PermissionWriteResponse,
} from "../types/index.js";

interface Context {
    getWalletMaybe(): { address: string | null; network: NetworkId | null };
    getTokenMaybe(): string | null;
}

interface Options {
    signal?: AbortSignal;
    timeoutMs?: number;
}

function agent(input: { agentWallet?: string }): string {
    if (!input.agentWallet) {
        throw new BadRequestError({ message: "agentWallet is required." });
    }
    return input.agentWallet;
}

export class PermissionsResource {
    constructor(
        private readonly client: HttpClient,
        private readonly ctx: Context,
    ) { }

    list(input: PermissionListInput, options: Options = {}): APIPromise<PermissionListResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const agentWallet = agent(input);
        return this.client.request<PermissionListResponse>({
            method: "GET",
            path: "/permissions",
            query: { userAddress, agentWallet },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    grant(input: PermissionGrantInput, options: Options = {}): APIPromise<PermissionWriteResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const agentWallet = agent(input);
        return this.client.request<PermissionWriteResponse>({
            method: "POST",
            path: "/permissions",
            body: { ...input, userAddress, agentWallet },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }

    revoke(input: PermissionRevokeInput, options: Options = {}): APIPromise<PermissionWriteResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const agentWallet = agent(input);
        return this.client.request<PermissionWriteResponse>({
            method: "DELETE",
            path: "/permissions",
            body: { ...input, userAddress, agentWallet },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }
}
