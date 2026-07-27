import type { APIPromise, HttpClient } from "../http.js";
import { BadRequestError } from "../errors.js";
import type {
    SvmFeePayerResponse,
    SvmRelayInput,
    SvmRelayResponse,
} from "../types/index.js";

export interface SvmRequestOptions {
    signal?: AbortSignal;
    timeoutMs?: number;
}

export class SvmResource {
    constructor(private readonly client: HttpClient) {}

    feePayer(options: SvmRequestOptions = {}): APIPromise<SvmFeePayerResponse> {
        return this.client.request<SvmFeePayerResponse>({
            method: "GET",
            path: "/api/svm/fee-payer",
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    relay(input: SvmRelayInput, options: SvmRequestOptions = {}): APIPromise<SvmRelayResponse> {
        if (typeof input.unsignedTransaction !== "string" || input.unsignedTransaction.length === 0) {
            throw new BadRequestError({ message: "unsignedTransaction (base64) is required" });
        }
        if (typeof input.network !== "string" || !input.network.startsWith("solana:")) {
            throw new BadRequestError({ message: "network must be a solana: CAIP-2 identifier" });
        }
        return this.client.request<SvmRelayResponse>({
            method: "POST",
            path: "/api/svm/relay",
            body: {
                unsignedTransaction: input.unsignedTransaction,
                network: input.network,
            },
            signal: options.signal,
            timeoutMs: options.timeoutMs ?? 120_000,
            doNotRetry: true,
        });
    }
}
