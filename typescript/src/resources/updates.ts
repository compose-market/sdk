import { parseSSEStream, type SSEFrame } from "@compose-market/core/transport";

import type { HttpClient } from "../http.js";
import { BadRequestError } from "../errors.js";
import type {
    Event,
    EventDomain,
    InvalidationEvent,
    InvalidationReason,
} from "../types/index.js";

function isValidWalletAddress(value: string): boolean {
    if (/^(?:0x[a-fA-F0-9]{40}|0s[a-fA-F0-9]{40}|0u[0123456789abcdefghjkmnpqrstvwxyz]{51}[0g]|[1-9A-HJ-NP-Za-km-z]{32,64})$/u.test(value)) {
        return true;
    }
    if (value.length < 2 || value.length > 64) return false;
    return /^[0-9a-f]{64}$/u.test(value) || /^(([a-z\d]+[-_])*[a-z\d]+\.)+([a-z\d]+[-_])*[a-z\d]+$/u.test(value);
}

const WALLET_ADDRESS = /^(?:0x[a-fA-F0-9]{40}|[1-9A-HJ-NP-Za-km-z]{32,64})$/u;
const REASONS = new Set<InvalidationReason>([
    "created",
    "revoked",
    "budget",
    "expired",
    "telemetry",
]);

export interface EventsOptions {
    userAddress: string;
    signal?: AbortSignal;
}

interface ConsumeResult {
    retryAfterMs?: number;
}

export function fullJitterDelay(
    attempt: number,
    random: () => number = Math.random,
): number {
    const ceiling = Math.min(500 * (2 ** Math.max(0, attempt - 1)), 10_000);
    return Math.floor(Math.max(0, Math.min(0.999999999, random())) * ceiling);
}

function wait(delayMs: number, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted || delayMs <= 0) return Promise.resolve();
    return new Promise((resolve) => {
        const finish = () => {
            clearTimeout(timer);
            signal?.removeEventListener("abort", finish);
            resolve();
        };
        const timer = setTimeout(finish, delayMs);
        signal?.addEventListener("abort", finish, { once: true });
    });
}

function statusOf(error: unknown): number | undefined {
    return typeof error === "object"
        && error !== null
        && "status" in error
        && typeof error.status === "number"
        ? error.status
        : undefined;
}

function retryAfterMs(error: unknown): number | undefined {
    return typeof error === "object"
        && error !== null
        && "retryAfter" in error
        && typeof error.retryAfter === "number"
        && Number.isFinite(error.retryAfter)
        ? Math.max(0, error.retryAfter * 1_000)
        : undefined;
}

function parseFrame(frame: SSEFrame, domain: EventDomain): Event | null {
    let input: Record<string, unknown>;
    try {
        const parsed = JSON.parse(frame.data) as unknown;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
        input = parsed as Record<string, unknown>;
    } catch {
        return null;
    }
    if (input.domain !== domain || typeof input.timestamp !== "string" || !input.timestamp) return null;
    if (input.type === "ready") {
        return { type: "ready", domain, timestamp: input.timestamp };
    }
    if (input.type === "invalidate" && typeof input.reason === "string" && REASONS.has(input.reason as InvalidationReason)) {
        return {
            type: "invalidate",
            domain,
            reason: input.reason as InvalidationEvent["reason"],
            timestamp: input.timestamp,
        };
    }
    if (
        input.type === "lease"
        && typeof input.leaseMs === "number"
        && Number.isFinite(input.leaseMs)
        && input.leaseMs > 0
        && typeof input.retryAfterMs === "number"
        && Number.isFinite(input.retryAfterMs)
        && input.retryAfterMs >= 0
    ) {
        return {
            type: "lease",
            domain,
            timestamp: input.timestamp,
            leaseMs: input.leaseMs,
            retryAfterMs: input.retryAfterMs,
        };
    }
    return null;
}

export class EventsResource {
    constructor(
        private readonly client: HttpClient,
        private readonly domain: EventDomain,
        private readonly path: string,
    ) { }

    subscribe(options: EventsOptions): AsyncIterable<Event> {
        const userAddress = typeof options?.userAddress === "string" ? options.userAddress.trim() : "";
        if (!WALLET_ADDRESS.test(userAddress)) {
            throw new BadRequestError({ message: "domain subscription requires userAddress" });
        }
        const normalized = userAddress.startsWith("0x") ? userAddress.toLowerCase() : userAddress;
        const self = this;
        return {
            [Symbol.asyncIterator](): AsyncIterator<Event> {
                return self.stream({ ...options, userAddress: normalized });
            },
        };
    }

    private async *stream(options: EventsOptions): AsyncGenerator<Event, void, void> {
        let attempt = 0;
        while (!options.signal?.aborted) {
            try {
                const response = await this.client.request<unknown>({
                    method: "GET",
                    path: this.path,
                    query: { userAddress: options.userAddress },
                    expectStream: true,
                    doNotRetry: true,
                    signal: options.signal,
                    stripDefaultHeaders: [
                        "authorization",
                        "payment-signature",
                        "x-network-id",
                        "x-session-user-address",
                    ],
                    headers: { extra: { Accept: "text/event-stream" } },
                }).asResponse();
                if (!response.body) throw new Error("Domain event stream had no body");

                attempt = 0;
                const result = yield* this.consume(response.body, options.signal);
                if (options.signal?.aborted) return;
                if (result.retryAfterMs !== undefined) {
                    await wait(result.retryAfterMs, options.signal);
                    continue;
                }
                throw new Error("Domain event stream closed before lease rotation");
            } catch (error) {
                if (options.signal?.aborted) return;
                const status = statusOf(error);
                if (status !== undefined && status >= 400 && status < 500 && status !== 429) {
                    throw error;
                }
                attempt += 1;
                const delayMs = status === 429
                    ? retryAfterMs(error) ?? fullJitterDelay(attempt)
                    : fullJitterDelay(attempt);
                await wait(delayMs, options.signal);
            }
        }
    }

    private async *consume(
        body: ReadableStream<Uint8Array>,
        signal?: AbortSignal,
    ): AsyncGenerator<Event, ConsumeResult, void> {
        try {
            for await (const frame of parseSSEStream(body, { signal })) {
                const event = parseFrame(frame, this.domain);
                if (!event) continue;
                yield event;
                if (event.type === "lease") return { retryAfterMs: event.retryAfterMs };
            }
        } finally {
            try { await body.cancel(); } catch { /* best effort */ }
        }
        return {};
    }
}
