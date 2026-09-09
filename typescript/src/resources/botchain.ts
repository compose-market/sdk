import type { APIPromise, HttpClient } from "../http.js";
import { BadRequestError } from "../errors.js";
import type {
    BotchainCreateAccountInput,
    BotchainCreateAccountResponse,
    BotchainPrepareSessionApprovalInput,
    BotchainPrepareSessionApprovalResponse,
    BotchainSubmitSessionApprovalInput,
    BotchainSubmitSessionApprovalResponse,
} from "../types/index.js";

export interface BotchainRequestOptions {
    signal?: AbortSignal;
    timeoutMs?: number;
}

const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/u;

/** Validate any EVM address casing (checksummed or lowercase) and normalize to lowercase. */
function evmAddress(value: string, field: "owner" | "account" | "userOperation.sender"): string {
    if (typeof value !== "string" || !EVM_ADDRESS.test(value)) {
        throw new BadRequestError({ message: `${field} must be a 0x-prefixed EVM address` });
    }
    return value.toLowerCase();
}

/** Validate hex bytes in any casing (empty "0x" allowed) and normalize to lowercase. */
function hexBytes(value: string, field: string): string {
    if (typeof value !== "string" || !/^0x[0-9a-fA-F]*$/u.test(value)) {
        throw new BadRequestError({ message: `${field} must be 0x-prefixed hex bytes` });
    }
    return value.toLowerCase();
}

/**
 * Botchain Mainnet (eip155:677) smart-account lifecycle. Account creation
 * is paid by the Compose merchant wallet through the existing Thirdweb
 * account factory; already-deployed accounts return `status: "ready"`.
 */
export class BotchainResource {
    constructor(private readonly client: HttpClient) {}

    createAccount(
        input: BotchainCreateAccountInput,
        options: BotchainRequestOptions = {},
    ): APIPromise<BotchainCreateAccountResponse> {
        const owner = evmAddress(input.owner, "owner");
        const account = evmAddress(input.account, "account");
        return this.client.request<BotchainCreateAccountResponse>({
            method: "POST",
            path: "/api/botchain/account/create",
            body: { owner, account },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }
}