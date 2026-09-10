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

    /**
     * Build the merchant-relayed v0.6 UserOperation for the session approval.
     * The facilitator owns the approval intent (asset, spender, encoding) —
     * only the budget amount comes from the client. The returned `userOpHash`
     * is signed by the admin wallet off-chain and submitted via
     * `submitSessionApproval`.
     */
    prepareSessionApproval(
        input: BotchainPrepareSessionApprovalInput,
        options: BotchainRequestOptions = {},
    ): APIPromise<BotchainPrepareSessionApprovalResponse> {
        const owner = evmAddress(input.owner, "owner");
        const account = evmAddress(input.account, "account");
        if (typeof input.amount !== "string" || !/^\d+$/u.test(input.amount)) {
            throw new BadRequestError({ message: "amount must be a decimal string" });
        }
        return this.client.request<BotchainPrepareSessionApprovalResponse>({
            method: "POST",
            path: "/api/botchain/session/prepare",
            body: { owner, account, amount: input.amount },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }

    /**
     * Relay the admin-signed session approval UserOperation. The merchant
     * wallet pays the submission transaction (topping up the account's
     * EntryPoint gas escrow in the same transaction when needed).
     */
    submitSessionApproval(
        input: BotchainSubmitSessionApprovalInput,
        options: BotchainRequestOptions = {},
    ): APIPromise<BotchainSubmitSessionApprovalResponse> {
        const owner = evmAddress(input.owner, "owner");
        const account = evmAddress(input.account, "account");
        const sender = evmAddress(input.userOperation.sender, "userOperation.sender");
        if (sender !== account) {
            throw new BadRequestError({ message: "userOperation.sender must match account" });
        }
        const userOperation = {
            ...input.userOperation,
            sender,
            initCode: hexBytes(input.userOperation.initCode, "userOperation.initCode"),
            callData: hexBytes(input.userOperation.callData, "userOperation.callData"),
            paymasterAndData: hexBytes(input.userOperation.paymasterAndData, "userOperation.paymasterAndData"),
            signature: hexBytes(input.userOperation.signature, "userOperation.signature"),
        };
        return this.client.request<BotchainSubmitSessionApprovalResponse>({
            method: "POST",
            path: "/api/botchain/session/submit",
            body: { owner, account, userOperation },
            signal: options.signal,
            timeoutMs: options.timeoutMs ?? 120_000,
            doNotRetry: true,
        });
    }
}
