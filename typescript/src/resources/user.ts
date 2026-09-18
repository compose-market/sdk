import type { HttpClient } from "../http.js";
import { BadRequestError } from "../errors.js";

export interface WalletPairRecord {
    evmAddress: string;
    svmAddress: string;
    consentedAt?: string | null;
    consentVersion?: string | null;
    consentSignature?: string | null;
    consentMessage?: string | null;
    consentMetadata?: Record<string, unknown> | null;
}

export interface UserConsentRecord {
    evmAddress: string;
    svmAddress: string;
    policyVersion: string;
    signature: string;
    message: string;
    metadata?: Record<string, unknown>;
    signedAt: string;
}

export interface RecordConsentInput {
    address: string;
    svmAddress?: string;
    disclaimerType?: string;
    policyVersion?: string;
    signature: string;
    message: string;
    metadata?: Record<string, unknown>;
}

export interface ConsentStatusResult {
    consented: boolean;
    evmAddress?: string | null;
    svmAddress?: string | null;
    record: UserConsentRecord | null;
}

function pair(value: unknown): WalletPairRecord {
    if (!value || typeof value !== "object") {
        throw new BadRequestError({ message: "User pair response is invalid" });
    }
    const record = value as Record<string, unknown>;
    if (typeof record.evmAddress !== "string" || typeof record.svmAddress !== "string") {
        throw new BadRequestError({ message: "User pair response is invalid" });
    }
    const result: WalletPairRecord = {
        evmAddress: record.evmAddress,
        svmAddress: record.svmAddress,
    };
    if (typeof record.consentedAt === "string") result.consentedAt = record.consentedAt;
    if (typeof record.consentVersion === "string") result.consentVersion = record.consentVersion;
    if (typeof record.consentSignature === "string") result.consentSignature = record.consentSignature;
    if (typeof record.consentMessage === "string") result.consentMessage = record.consentMessage;
    if (record.consentMetadata && typeof record.consentMetadata === "object") {
        result.consentMetadata = record.consentMetadata as Record<string, unknown>;
    }
    return result;
}

export class UserResource {
    constructor(private readonly client: HttpClient) { }

    async set(input: WalletPairRecord): Promise<WalletPairRecord> {
        if (!input || typeof input.evmAddress !== "string" || typeof input.svmAddress !== "string") {
            throw new BadRequestError({ message: "evmAddress and svmAddress are required" });
        }
        const response = await this.client.request<unknown>({
            method: "PUT",
            path: "/api/user",
            body: {
                evmAddress: input.evmAddress,
                svmAddress: input.svmAddress,
            },
            stripDefaultHeaders: [
                "authorization",
                "payment-signature",
                "x-network-id",
                "x-session-user-address",
            ],
        });
        return pair(response);
    }

    async get(address: string): Promise<WalletPairRecord> {
        const lookup = typeof address === "string" ? address.trim() : "";
        if (!lookup) throw new BadRequestError({ message: "address is required" });
        const response = await this.client.request<unknown>({
            method: "GET",
            path: `/api/user/${encodeURIComponent(lookup)}`,
            stripDefaultHeaders: [
                "authorization",
                "payment-signature",
                "x-network-id",
                "x-session-user-address",
            ],
        });
        return pair(response);
    }

    async recordConsent(input: RecordConsentInput): Promise<UserConsentRecord> {
        if (!input || typeof input.address !== "string" || !input.signature || !input.message) {
            throw new BadRequestError({ message: "address, signature, and message are required" });
        }
        const response = await this.client.request<unknown>({
            method: "POST",
            path: "/api/user/consent",
            body: {
                address: input.address,
                svmAddress: input.svmAddress,
                disclaimerType: input.disclaimerType,
                policyVersion: input.policyVersion,
                signature: input.signature,
                message: input.message,
                metadata: input.metadata,
            },
            stripDefaultHeaders: [
                "authorization",
                "payment-signature",
                "x-network-id",
                "x-session-user-address",
            ],
        });
        return response as UserConsentRecord;
    }

    async getConsent(
        address: string,
        options?: { disclaimerType?: string; policyVersion?: string },
    ): Promise<ConsentStatusResult> {
        const lookup = typeof address === "string" ? address.trim() : "";
        if (!lookup) throw new BadRequestError({ message: "address is required" });
        const params = new URLSearchParams();
        if (options?.disclaimerType) params.set("type", options.disclaimerType);
        if (options?.policyVersion) params.set("version", options.policyVersion);
        const queryString = params.toString() ? `?${params.toString()}` : "";

        const response = await this.client.request<unknown>({
            method: "GET",
            path: `/api/user/consent/${encodeURIComponent(lookup)}${queryString}`,
            stripDefaultHeaders: [
                "authorization",
                "payment-signature",
                "x-network-id",
                "x-session-user-address",
            ],
        });
        return response as ConsentStatusResult;
    }
}
