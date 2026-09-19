import type { HttpClient } from "../http.js";
import type { NetworkId } from "../chains/index.js";
import type {
    ActiveSessionMetadata,
    KeyCreateResponse,
    KeyPurpose,
    KeyRecord,
} from "../types/index.js";
import { BadRequestError } from "../errors.js";
import { EventsResource, type EventsOptions } from "./updates.js";
import type { Event } from "../types/index.js";

export interface KeyCreateParams {
    purpose: KeyPurpose;
    /** Decimal USD amount, serialized exactly to 6-decimal USDC atomic units. */
    budgetUsd?: string;
    /** 6-decimal USDC atomic amount. Must be a base-10 integer string. */
    budgetWei?: string;
    durationHours?: number;
    expiresAt?: number;
    network?: NetworkId;
    name?: string;
}

export interface KeyListParams {
    userAddress: string;
}

function assertPositiveAtomicString(value: string, fieldName: string): string {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) {
        throw new BadRequestError({ message: `${fieldName} must be a positive integer string` });
    }
    if (BigInt(trimmed) <= 0n) {
        throw new BadRequestError({ message: `${fieldName} must be a positive integer string` });
    }
    return trimmed.replace(/^0+(?=\d)/, "");
}

function usdDecimalToAtomicString(value: string): string {
    const trimmed = value.trim();
    const match = /^(0|[1-9]\d*)(?:\.(\d{1,6}))?$/.exec(trimmed);
    if (!match) {
        throw new BadRequestError({
            message: "budgetUsd must be a positive decimal string with at most 6 fractional digits",
        });
    }
    const whole = BigInt(match[1]);
    const fractional = (match[2] ?? "").padEnd(6, "0");
    const atomic = whole * 1_000_000n + BigInt(fractional || "0");
    if (atomic <= 0n) {
        throw new BadRequestError({
            message: "budgetUsd must be a positive decimal string with at most 6 fractional digits",
        });
    }
    return atomic.toString();
}

function toBudgetWei(input: Pick<KeyCreateParams, "budgetUsd" | "budgetWei">): string {
    const hasUsd = input.budgetUsd !== undefined;
    const hasWei = input.budgetWei !== undefined;

    if (Number(hasUsd) + Number(hasWei) !== 1) {
        throw new BadRequestError({ message: "provide exactly one of budgetUsd or budgetWei" });
    }

    if (hasUsd) {
        if (typeof input.budgetUsd !== "string") {
            throw new BadRequestError({
                message: "budgetUsd must be a positive decimal string with at most 6 fractional digits",
            });
        }
        return usdDecimalToAtomicString(input.budgetUsd);
    }

    if (typeof input.budgetWei !== "string") {
        throw new BadRequestError({ message: "budgetWei must be a positive integer string" });
    }
    return assertPositiveAtomicString(input.budgetWei, "budgetWei");
}

function resolveExpiresAt(input: Pick<KeyCreateParams, "durationHours" | "expiresAt">): number {
    const hasDuration = typeof input.durationHours === "number";
    const hasExpires = typeof input.expiresAt === "number";

    if (Number(hasDuration) + Number(hasExpires) !== 1) {
        throw new BadRequestError({ message: "provide exactly one of durationHours or expiresAt" });
    }

    if (hasExpires) {
        if (!Number.isInteger(input.expiresAt) || input.expiresAt! <= Date.now()) {
            throw new BadRequestError({ message: "expiresAt must be a future unix timestamp in milliseconds" });
        }
        return input.expiresAt!;
    }

    const hours = input.durationHours!;
    if (!Number.isFinite(hours) || hours <= 0) {
        throw new BadRequestError({ message: "durationHours must be a positive number" });
    }
    return Date.now() + Math.round(hours * 60 * 60 * 1000);
}

export class KeysResource {
    private readonly events: EventsResource;

    constructor(
        private readonly client: HttpClient,
        private readonly ctx: {
            getWallet(): { address: string; network: NetworkId };
            getWalletMaybe(): { address: string | null; network: NetworkId | null };
            setToken(token: string): void;
            getToken(): string | null;
            clearToken(): void;
        },
    ) {
        this.events = new EventsResource(client, "keys", "/api/keys/events");
    }

    async create(input: KeyCreateParams): Promise<KeyCreateResponse> {
        const wallet = this.ctx.getWallet();
        const network = input.network ?? wallet.network;

        const body = {
            budgetLimit: toBudgetWei(input),
            expiresAt: resolveExpiresAt(input),
            network,
            purpose: input.purpose,
            ...(input.name ? { name: input.name } : {}),
        };

        const response = await this.client.request<KeyCreateResponse>({
            method: "POST",
            path: "/api/keys",
            body,
            headers: {
                userAddress: wallet.address,
                network,
            },
        });

        // The token is returned exactly once by POST /api/keys. We persist it
        // on the client so subsequent calls carry Authorization automatically.
        this.ctx.setToken(response.token);
        return response;
    }

    async getActive(input: { network?: NetworkId } = {}): Promise<ActiveSessionMetadata> {
        const wallet = this.ctx.getWallet();
        const network = input.network ?? wallet.network;
        const response = await this.client.request<ActiveSessionMetadata>({
            method: "GET",
            path: "/api/session",
            headers: {
                userAddress: wallet.address,
                network: network ?? undefined,
            },
        });
        if (typeof response.token === "string" && response.token.length > 0) {
            this.ctx.setToken(response.token);
        }
        return response;
    }

    /**
     * Refreshes active session metadata from `/api/session` and automatically
     * updates the internal session token stored in the SDK.
     */
    async refresh(input: { network?: NetworkId } = {}): Promise<ActiveSessionMetadata> {
        return this.getActive(input);
    }

    /**
     * Alias for `keys.refresh()`. Refetches active session metadata from `/api/session`.
     */
    async refetch(input: { network?: NetworkId } = {}): Promise<ActiveSessionMetadata> {
        return this.getActive(input);
    }

    async list(input: KeyListParams): Promise<KeyRecord[]> {
        const userAddress = input?.userAddress;
        if (!userAddress) {
            throw new BadRequestError({
                message: "keys.list() requires userAddress.",
            });
        }
        const result = await this.client.request<{ keys: KeyRecord[] }>({
            method: "GET",
            path: "/api/keys",
            headers: {
                userAddress,
            },
            stripDefaultHeaders: ["authorization", "payment-signature", "x-network-id"],
        });
        return result.keys;
    }

    subscribe(options: EventsOptions): AsyncIterable<Event> {
        return this.events.subscribe(options);
    }

    /**
     * Inspect a specific key. Requires the SDK to hold a valid Compose Key
     * token (via `keys.use(token)`, `keys.create(...)`, or the constructor).
     * The server authorises based on JWT-owner matching the key's owner, so
     * any live token for the same wallet is sufficient.
     */
    async get(keyId: string): Promise<KeyRecord> {
        const token = this.ctx.getToken();
        if (!token) {
            throw new BadRequestError({
                message: "keys.get() requires a Compose Key token. Call keys.use(token) first or pass key via options.",
            });
        }
        const wallet = this.ctx.getWalletMaybe();
        return this.client.request<KeyRecord>({
            method: "GET",
            path: `/api/keys/${encodeURIComponent(keyId)}`,
            headers: {
                key: token,
                userAddress: wallet.address ?? undefined,
                network: wallet.network ?? undefined,
            },
        });
    }

    /**
     * Revoke a key. Requires the SDK to hold a valid Compose Key token for
     * the same wallet. The server accepts either the target key's own JWT or
     * any other live JWT belonging to the same owner (so users can revoke
     * their API keys using their active session token, and vice versa).
     */
    async revoke(keyId: string): Promise<{ success: boolean; keyId: string }> {
        const token = this.ctx.getToken();
        if (!token) {
            throw new BadRequestError({
                message: "keys.revoke() requires a Compose Key token. Call keys.use(token) first or pass key via options.",
            });
        }
        const wallet = this.ctx.getWalletMaybe();
        const result = await this.client.request<{ success: boolean; keyId: string }>({
            method: "DELETE",
            path: `/api/keys/${encodeURIComponent(keyId)}`,
            headers: {
                key: token,
                userAddress: wallet.address ?? undefined,
                network: wallet.network ?? undefined,
            },
            doNotRetry: true,
        });
        return result;
    }

    use(token: string): void {
        this.ctx.setToken(token);
    }

    currentToken(): string | null {
        return this.ctx.getToken();
    }

    clearToken(): void {
        this.ctx.clearToken();
    }
}
