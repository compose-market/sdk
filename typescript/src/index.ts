/**
 * `@compose-market/sdk` — Official SDK for Compose Market.
 *
 * Exposes the canonical header contract (`Authorization: Bearer compose-<jwt>`,
 * `x-session-user-address`, `x-network-id`) that powers Compose's first-party
 * apps (web/, mesh/) and lets any third-party integrator embed:
 *
 *   - Compose Key lifecycle (create / list / get / revoke, session metadata)
 *   - Multi-provider model catalog (list / listAll / search / get / getParams)
 *   - Native Responses API inference with SSE streaming,
 *     typed tool-call deltas and reasoning deltas, typed cost receipts, and
 *     live session-budget updates emitted on every response.
 *   - x402 facilitator access (supported / chains / verify / settle) and typed
 *     decoders for PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-Receipt.
 *   - Agent-first runtime memory loop (`sdk.memory.context`,
 *     `sdk.memory.recordTurn`, `sdk.memory.remember`, `sdk.memory.loop`) for
 *     compact pre-turn recall, post-turn persistence, and durable facts.
 *   - SSE session events (`sdk.session.events`) for budget depletion and
 *     expiry notifications, dispatched on the typed event bus as well.
 *   - Webhook signature verification (HMAC-SHA256, Stripe-style header).
 *   - Feedback/reputation submission and summaries for x402 flows, endpoints,
 *     models, agents, and workflows without coupling feedback to settlement.
 *
 * Design:
 *   - The orchestration client uses platform `fetch`, WebCrypto, TextDecoder,
 *     and ReadableStream. Generated OpenAPI subpath clients use Speakeasy's
 *     Zod-backed runtime validation.
 *   - Identity is whatever the integrator already has. The SDK does NOT call a
 *     wallet, does NOT request signatures, does NOT run KYC. The end-user's
 *     wallet address — produced by whatever auth stack the integrator already
 *     uses — is trusted in the same exact way our first-party apps trust it —
 *     via the `x-session-user-address` header. The Compose Key JWT returned by
 *     `keys.create(...)` is the real cryptographic identity from that point on.
 *   - Every billable call returns a `Completion<T>` carrying the parsed
 *     body, the settlement receipt (if any), the request id, the live session
 *     budget snapshot, the session-invalid reason (if any), and the raw
 *     Response so integrators can read non-standard headers without parsing.
 *   - Persisted session tokens survive page reloads when a storage adapter is
 *     provided (browser `localStorage` is auto-detected).
 */

import {
    applySdkClientHeaders,
    extractPaymentRequired,
    HttpClient,
    normalizeAtomicAmount,
    normalizeUserAddress,
    type FetchLike,
    type HttpClientOptions,
    type RetryPolicy,
} from "./http.js";
import { KeysResource } from "./resources/keys.js";
import { Models } from "./resources/models.js";
import { Inference } from "./resources/inference.js";
import { X402 } from "./resources/x402.js";
import { WebhooksResource } from "./resources/webhooks.js";
import { SessionEventsResource, type SessionEventsOptions } from "./resources/session-events.js";
import { Agent } from "./resources/agent.js";
import { WorkflowResource } from "./resources/workflow.js";
import { Memory } from "./resources/memory.js";
import { FeedbackResource } from "./resources/feedback.js";
import { DirectoryResource } from "./resources/directory.js";
import { SystemResource } from "./resources/system.js";
import { LocalResource } from "./resources/local.js";
import { DispenserResource } from "./resources/dispenser.js";
import { PermissionsResource } from "./resources/permissions.js";
import { ConnectorsResource } from "./resources/connectors.js";
import { Channels } from "./resources/channels.js";
import { Notifications } from "./resources/notifications.js";
import { Receipts } from "./resources/receipts.js";
import { Analytics } from "./resources/analytics.js";
import { SvmResource } from "./resources/svm.js";
import { BotchainResource } from "./resources/botchain.js";
import { UserResource } from "./resources/user.js";
import { instrumentBillableResponse } from "./resources/instrumentation.js";
import { mergeSignals } from "./resources/shared.js";
import { encodePaymentSignature } from "./resources/x402.js";
import { BadRequestError } from "./errors.js";
import { createEventBus, type EventBus, type EventName, type EventListener } from "./events.js";
import {
    resolveStorage,
    createMemoryStorage,
    buildTokenStorageKey,
    DEFAULT_TOKEN_SCOPE,
    type Storage,
} from "./storage.js";
import { SDK_VERSION } from "./version.js";
import type { X402PaymentSigner, ActiveSessionMetadata } from "./types/index.js";
import type { CallOptions } from "./resources/inference.js";
import type { NetworkId } from "./chains/index.js";

export * from "./types/index.js";
export * from "./errors.js";
export type {
    APIPromise,
    HeaderBagInput,
    HttpClientOptions,
    RequestOptions,
    RetryPolicy,
} from "./http.js";
export type {
    CallOptions,
    Completion,
    InferenceContext,
} from "./resources/inference.js";
export type {
    WebhookEvent,
    VerifyWebhookInput,
} from "./resources/webhooks.js";
export type {
    BudgetEvent,
    EventBus,
    EventListener,
    EventMap,
    EventName,
    ReceiptEvent,
    SessionInvalidEvent,
} from "./events.js";
export type { Storage } from "./storage.js";
export type { SessionEventsOptions } from "./resources/session-events.js";
export type { Agent } from "./resources/agent.js";
export type { WorkflowEvent, WorkflowResource } from "./resources/workflow.js";
export type { Memory } from "./resources/memory.js";
export type { FeedbackResource } from "./resources/feedback.js";
export type { DirectoryResource } from "./resources/directory.js";
export type { SystemResource } from "./resources/system.js";
export type { LocalResource } from "./resources/local.js";
export type { DispenserResource } from "./resources/dispenser.js";
export type { SettlementResource } from "./resources/settlement.js";
export type { PermissionsResource } from "./resources/permissions.js";
export type { AccountsResource } from "./resources/accounts.js";
export type { Channels } from "./resources/channels.js";
export type { Receipts, ReceiptListOptions } from "./resources/receipts.js";
export type { Analytics } from "./resources/analytics.js";
export type { UserResource, WalletPairRecord } from "./resources/user.js";
export type { EventsOptions } from "./resources/updates.js";
export type * as InferenceAnalytics from "@compose-market/core/analytics/inference";
export * as chains from "./chains/index.js";

export { decodeReceiptHeader, extractReceiptFromResponse, parseReceiptEvent } from "@compose-market/core/sse/receipt";
export { parseSSEStream, parse, format, named, done } from "@compose-market/core/transport";
export type { Frame, SSEFrame } from "@compose-market/core/transport";
export {
    create as createModelState,
    decode as decodeModelEvent,
    reduce as reduceModelState,
} from "@compose-market/core/model";
export type {
    AssetKind,
    ModelAsset,
    ModelEvent,
    ModelState,
    ModelStatus,
} from "@compose-market/core/model";
export {
    create as createActivityState,
    decode as decodeActivityEvent,
    reduce as reduceActivityState,
} from "@compose-market/core/activity";
export type {
    ActivityEvent,
    ActivityKind,
    ActivityNode,
    ActivityState,
    ActivityStatus,
    ActivityTarget,
} from "@compose-market/core/activity";
export { extractSessionBudgetFromResponse } from "@compose-market/core/sse/budget";
export { streamEvents, createRunProjection, reduceRunProjection } from "@compose-market/core/sse/stream";
export type {
    RunEvent,
    RunProjection,
    RunToolCall,
    StreamOptions,
    StreamResult,
} from "@compose-market/core/sse/stream";
export {
    createPrivateKeyX402EvmSigner,
    createPrivateKeyX402EvmWallet,
    createX402EvmSigner,
    encodePaymentPayload,
    encodePaymentSignature,
} from "./resources/x402.js";
export { createMemoryStorage } from "./storage.js";

/**
 * Constructor options for `ComposeSDK`.
 */
export interface ComposeSDKOptions {
    /** API base URL (universal x402 facilitator + model inference). Defaults to `https://api.compose.market`. */
    baseUrl?: string;
    /** Public Agents catalog URL (`/agents`, `/agent/:wallet`). Defaults to `https://agents.compose.market`. */
    agentsUrl?: string;
    /** Public Connectors catalog URL (`/`, `/mcps`, `/accounts`, `/onchain`). Defaults to `https://connectors.compose.market`. */
    connectorsUrl?: string;
    /** Runtime service URL for `/agent/*`, `/api/memory/*`, `/api/workspace/*`, `/workflow*`, and brokered `/connectors/*` routes. Defaults to `https://runtime.compose.market`. */
    runtimeUrl?: string;
    /** Channels service URL. Defaults to `https://services.compose.market`. */
    channelsUrl?: string;
    /** Custom fetch implementation. Defaults to the global `fetch`. */
    fetch?: FetchLike;
    /**
     * End-user wallet address. Whatever identity stack you already use produced
     * this address — pass it through. The SDK relays it exactly as our
     * first-party apps do, and does not care how you obtained it.
     */
    userAddress?: string;
    /**
     * CAIP-2 network identifier (e.g. `"eip155:43113"`).
     * Required for Compose Key creation, session lookup, and payment routing.
     * When a Compose Key is present, its JWT `payload.network` takes precedence.
     */
    network?: NetworkId;
    /**
     * A previously-issued Compose Key JWT. The SDK stores this in-memory and
     * attaches it as `Authorization: Bearer compose-<jwt>` on every call.
     *
     * When a `storage` adapter is present, the token is also persisted under
     * the scoped key `<tokenScope>:<address>:<network>` so that it survives
     * page reloads. If `key` is omitted at construction, the SDK
     * attempts to hydrate from storage.
     */
    key?: string;
    /** Default timeout for each HTTP call, in milliseconds. Default 60_000. */
    timeoutMs?: number;
    /** Retry policy applied to transient errors (5xx, 429, network). */
    retry?: Partial<RetryPolicy>;
    /** Headers merged into every request. */
    defaultHeaders?: Record<string, string>;
    /**
     * `User-Agent` suffix so Compose analytics can distinguish integrators.
     * The base string is `@compose-market/sdk/<version>`.
     */
    userAgent?: string;
    /** Optional debug/logging hooks. */
    logger?: HttpClientOptions["logger"];
    /**
     * Pluggable persistent storage. Auto-detects `globalThis.localStorage` on
     * browsers/Workers. Pass an explicit adapter on Node/server runtimes if
     * you want the session token to survive process restarts.
     */
    storage?: Storage;
    /**
     * Namespace prefix for persisted tokens. The full key shape is
     * `<tokenScope>:<lower-address>:<network>`. Defaults to
     * `compose.sdk.token`. Bump this only if you need to invalidate every
     * persisted token at once (e.g. after a breaking server auth change).
     */
    tokenScope?: string;
    /**
     * Provider-agnostic x402 signer. The SDK calls this only after receiving a
     * real PAYMENT-REQUIRED challenge, then retries the request with the
     * returned PAYMENT-SIGNATURE. Integrators can back this with Thirdweb,
     * Privy, Dynamic, a browser wallet, a server wallet, or any other signer.
     */
    x402Signer?: X402PaymentSigner;
}

const DEFAULT_RETRY: RetryPolicy = {
    maxRetries: 2,
    initialDelayMs: 500,
    maxDelayMs: 8_000,
    jitter: true,
};

function normalizeBaseUrl(value: string | undefined): string {
    return (value || "https://api.compose.market").replace(/\/+$/, "");
}

function normalizeAgentsUrl(value: string | undefined): string {
    return (value || "https://agents.compose.market").replace(/\/+$/, "");
}

function normalizeConnectorsUrl(value: string | undefined): string {
    return (value || "https://connectors.compose.market").replace(/\/+$/, "");
}

function normalizeRuntimeUrl(value: string | undefined): string {
    return (value || "https://runtime.compose.market").replace(/\/+$/, "");
}

function normalizeChannelsUrl(value: string | undefined): string {
    return (value || "https://services.compose.market").replace(/\/+$/, "");
}

function channelHeaders(headers: Record<string, string> | undefined): Record<string, string> {
    const blocked = new Set([
        "authorization",
        "payment-signature",
        "x-network-id",
        "x-run-id",
        "x-session-user-address",
        "x-x402-max-amount-wei",
        "x-idempotency-key",
    ]);
    const kept: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers || {})) {
        const lower = key.toLowerCase();
        if (blocked.has(lower) || lower.startsWith("x-session-") || lower.startsWith("x-payment-")) {
            continue;
        }
        kept[key] = value;
    }
    return kept;
}

const EVM_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/u;
const SVM_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,64}$/u;

const NETWORK_ID_RE = /^(?:eip155:[1-9]\d*|solana:[1-9A-HJ-NP-Za-km-z]{32,64}|near:(?:mainnet|testnet))$/u;

function normalizeUserAddress(value: string): string {
    const trimmed = value.trim();
    if (!trimmed || /[\s\u0000-\u001F\u007F]/u.test(trimmed)) {
        throw new BadRequestError({ message: "userAddress must be a valid wallet address" });
    }
    if (EVM_ADDRESS_RE.test(trimmed)) {
        return trimmed.toLowerCase();
    }
    if (SVM_ADDRESS_RE.test(trimmed)) {
        return trimmed;
    }
    throw new BadRequestError({ message: "userAddress must be a valid wallet address" });
}

function normalizeNetwork(value: NetworkId | undefined | null): NetworkId | null {
    if (value === undefined || value === null) return null;
    if (typeof value !== "string" || !NETWORK_ID_RE.test(value.trim())) {
        throw new BadRequestError({ message: "network must be a CAIP-2 network identifier" });
    }
    return value.trim() as NetworkId;
}

export class ComposeSDK {
    /** The SDK version, sourced from package.json at build time. */
    readonly version: string = SDK_VERSION;

    /** Resolved API base URL, trimmed of trailing slashes. */
    readonly baseUrl: string;
    /** Resolved public Agents catalog base URL (`https://agents.compose.market`), trimmed of trailing slashes. */
    readonly agentsUrl: string;
    /** Resolved public Connectors catalog base URL (`https://connectors.compose.market`), trimmed of trailing slashes. */
    readonly connectorsUrl: string;
    /** Resolved runtime base URL (`https://runtime.compose.market`), trimmed of trailing slashes. */
    readonly runtimeUrl: string;
    /** Resolved channels service URL, trimmed of trailing slashes. */
    readonly channelsUrl: string;

    readonly keys: KeysResource;
    readonly models: Models;
    readonly inference: Inference;
    readonly x402: X402;
    readonly webhooks: WebhooksResource;
    readonly session: SessionEventsNamespace;
    readonly agent: Agent;
    readonly workflow: WorkflowResource;
    readonly memory: Memory;
    readonly feedback: FeedbackResource;
    readonly directory: DirectoryResource;
    readonly system: SystemResource;
    readonly local: LocalResource;
    readonly dispenser: DispenserResource;
    readonly settlement: SettlementResource;
    readonly permissions: PermissionsResource;
    readonly connectors: ConnectorsResource;
    readonly accounts: AccountsResource;
    readonly channels: Channels;
    readonly notifications: Notifications;
    readonly receipts: Receipts;
    readonly analytics: Analytics;
    readonly svm: SvmResource;
    readonly botchain: BotchainResource;
    readonly user: UserResource;

    readonly wallets: {
        attach: (input: { address: string; network: NetworkId; signer?: X402PaymentSigner }) => void;
        current: () => { address: string | null; network: NetworkId | null };
        clear: () => void;
    };

    /**
     * Typed, in-memory event bus. Listeners registered here receive:
     *   - `budget`         — live `x-session-budget-*` snapshot on every billable call.
     *   - `sessionInvalid` — `x-session-invalid` header set by the server.
     *   - `sessionActive`  — SSE `session-active` heartbeat from `/api/session/events`.
     *   - `sessionExpired` — SSE `session-expired` frame from `/api/session/events`.
     *   - `receipt`        — settlement receipt on every billable response / stream.
     */
    readonly events: EventBus;

    private readonly http: HttpClient;
    private readonly storage: Storage;
    private readonly tokenScope: string;
    private userAddress: string | null;
    private network: NetworkId | null;
    private key: string | null;
    private x402Signer: X402PaymentSigner | null;
    private readonly rawFetch: FetchLike;
    private readonly userAgent: string;

    constructor(options: ComposeSDKOptions = {}) {
        this.userAddress = options.userAddress ? normalizeUserAddress(options.userAddress) : null;
        this.network = normalizeNetwork(options.network);
        this.baseUrl = normalizeBaseUrl(options.baseUrl);
        this.agentsUrl = normalizeAgentsUrl(options.agentsUrl);
        this.connectorsUrl = normalizeConnectorsUrl(options.connectorsUrl);
        this.runtimeUrl = normalizeRuntimeUrl(options.runtimeUrl);
        this.channelsUrl = normalizeChannelsUrl(options.channelsUrl);
        this.tokenScope = options.tokenScope ?? DEFAULT_TOKEN_SCOPE;
        this.storage = resolveStorage(options.storage) ?? createMemoryStorage();

        this.events = createEventBus({ logger: options.logger });

        // Seed `key` in this priority:
        //   1. explicit constructor option
        //   2. persistent storage scoped to (address, network) if both known
        //   3. null
        if (options.key) {
            this.key = options.key;
            this.persistToken(options.key);
        } else if (this.userAddress && this.network) {
            this.key = this.storage.getItem(
                buildTokenStorageKey(this.tokenScope, this.userAddress, this.network),
            );
        } else {
            this.key = null;
        }

        const userAgent = options.userAgent
            ? `@compose-market/sdk/${SDK_VERSION} ${options.userAgent}`
            : `@compose-market/sdk/${SDK_VERSION}`;

        this.rawFetch = options.fetch ?? globalThis.fetch.bind(globalThis);
        this.userAgent = userAgent;
        this.x402Signer = options.x402Signer ?? null;

        this.http = new HttpClient({
            baseUrl: this.baseUrl,
            fetch: this.rawFetch,
            timeoutMs: options.timeoutMs ?? 60_000,
            defaultHeaders: { ...(options.defaultHeaders ?? {}) },
            retry: { ...DEFAULT_RETRY, ...(options.retry ?? {}) },
            userAgent,
            logger: options.logger,
        });
        const agentsHttp = new HttpClient({
            baseUrl: this.agentsUrl,
            fetch: this.rawFetch,
            timeoutMs: options.timeoutMs ?? 60_000,
            defaultHeaders: channelHeaders(options.defaultHeaders),
            retry: { ...DEFAULT_RETRY, ...(options.retry ?? {}) },
            userAgent,
            logger: options.logger,
        });
        const connectorsHttp = new HttpClient({
            baseUrl: this.connectorsUrl,
            fetch: this.rawFetch,
            timeoutMs: options.timeoutMs ?? 60_000,
            defaultHeaders: channelHeaders(options.defaultHeaders),
            retry: { ...DEFAULT_RETRY, ...(options.retry ?? {}) },
            userAgent,
            logger: options.logger,
        });
        const runtimeHttp = new HttpClient({
            baseUrl: this.runtimeUrl,
            fetch: this.rawFetch,
            timeoutMs: options.timeoutMs ?? 60_000,
            defaultHeaders: { ...(options.defaultHeaders ?? {}) },
            retry: { ...DEFAULT_RETRY, ...(options.retry ?? {}) },
            userAgent,
            logger: options.logger,
        });
        const channelHttp = new HttpClient({
            baseUrl: this.channelsUrl,
            fetch: this.rawFetch,
            timeoutMs: options.timeoutMs ?? 60_000,
            defaultHeaders: channelHeaders(options.defaultHeaders),
            retry: { ...DEFAULT_RETRY, ...(options.retry ?? {}) },
            userAgent,
            logger: options.logger,
        });

        this.wallets = {
            attach: (input) => {
                this.userAddress = normalizeUserAddress(input.address);
                this.network = normalizeNetwork(input.network);
                if (input.signer) this.x402Signer = input.signer;
                const stored = this.storage.getItem(
                    buildTokenStorageKey(this.tokenScope, this.userAddress, this.network!),
                );
                this.key = stored;
            },
            current: () => ({ address: this.userAddress, network: this.network }),
            clear: () => {
                this.userAddress = null;
                this.network = null;
                this.key = null;
            },
        };

        const getWallet = (): { address: string; network: NetworkId } => {
            if (!this.userAddress) {
                throw new BadRequestError({
                    message: "Wallet context is required. Call sdk.wallets.attach({ address, network }) first, or pass userAddress + network to the constructor.",
                });
            }
            if (!this.network) {
                throw new BadRequestError({
                    message: "network is required. Call sdk.wallets.attach(...) or pass network to the constructor.",
                });
            }
            return { address: this.userAddress, network: this.network };
        };
        const getWalletMaybe = (): { address: string | null; network: NetworkId | null } => ({
            address: this.userAddress,
            network: this.network,
        });

        this.keys = new KeysResource(this.http, {
            getWallet,
            getWalletMaybe,
            setToken: (token) => {
                this.key = token;
                this.persistToken(token);
            },
            getToken: () => this.key,
            clearToken: () => {
                this.key = null;
                this.deletePersistedToken();
            },
        });
        this.models = new Models(this.http);
        this.inference = new Inference(this.http, {
            getWalletMaybe,
            getTokenMaybe: () => this.key,
            getX402SignerMaybe: () => this.x402Signer,
            events: this.events,
        });
        this.x402 = new X402(
            this.http,
            {
                getWalletMaybe,
                getTokenMaybe: () => this.key,
            },
            (input, init) => this.fetch(input, { ...(init ?? {}), paymentMode: "x402" } as RequestInit & CallOptions),
        );
        this.webhooks = new WebhooksResource();
        this.feedback = new FeedbackResource(this.http, {
            getWalletMaybe,
            getTokenMaybe: () => this.key,
        });
        this.directory = new DirectoryResource(agentsHttp, runtimeHttp, this.http, this.agentsUrl);
        this.system = new SystemResource(this.http);
        this.local = new LocalResource(this.http, {
            getWalletMaybe,
            getTokenMaybe: () => this.key,
        });
        this.dispenser = new DispenserResource(this.http, { getWalletMaybe });
        this.permissions = new PermissionsResource(this.http, {
            getWalletMaybe,
            getTokenMaybe: () => this.key,
        });
        this.connectors = new ConnectorsResource(connectorsHttp, runtimeHttp, {
            getWalletMaybe,
            getTokenMaybe: () => this.key,
        });
        this.channels = new Channels(channelHttp, {
            getWalletMaybe,
        });
        this.notifications = new Notifications(channelHttp, {
            getWalletMaybe,
        });
        this.receipts = new Receipts(this.http, {
            getWalletMaybe,
            getTokenMaybe: () => this.key,
        });
        this.analytics = new Analytics(this.http, {
            getTokenMaybe: () => this.key,
        });
        this.svm = new SvmResource(this.http);
        this.botchain = new BotchainResource(this.http);
        this.user = new UserResource(this.http);
        this.session = new SessionEventsNamespace(
            new SessionEventsResource(this.http, this.events),
            getWalletMaybe,
            this.keys,
        );

        const agentWorkflowContext = {
            baseUrl: this.runtimeUrl,
            fetch: this.rawFetch,
            http: runtimeHttp,
            getWalletMaybe,
            getTokenMaybe: () => this.key,
            getX402SignerMaybe: () => this.x402Signer,
            events: this.events,
            userAgent,
        };
        this.agent = new Agent(agentWorkflowContext);
        this.workflow = new WorkflowResource(agentWorkflowContext);
        this.memory = new Memory(runtimeHttp, {
            getWalletMaybe,
            getTokenMaybe: () => this.key,
        });
    }

    private persistToken(token: string): void {
        if (!this.userAddress || !this.network) return;
        this.storage.setItem(
            buildTokenStorageKey(this.tokenScope, this.userAddress, this.network),
            token,
        );
    }

    private deletePersistedToken(): void {
        if (!this.userAddress || !this.network) return;
        this.storage.removeItem(
            buildTokenStorageKey(this.tokenScope, this.userAddress, this.network),
        );
    }

    private resolveServiceBaseUrlForPath(normalizedPath: string): string {
        const pathname = normalizedPath.split("?")[0] || "/";
        if (
            pathname === "/agents"
            || pathname.startsWith("/agents/")
            || pathname === "/agent/register"
            || /^\/agent\/[^/]+\/avatar$/u.test(pathname)
            || /^\/agent\/[^/]+$/u.test(pathname)
        ) {
            return this.agentsUrl;
        }
        if (
            pathname.startsWith("/agent/")
            || pathname === "/workflows"
            || pathname.startsWith("/workflow/")
            || pathname.startsWith("/api/workflow/")
            || pathname.startsWith("/api/memory/")
            || pathname.startsWith("/api/workspace/")
            || pathname.startsWith("/connectors/")
        ) {
            return this.runtimeUrl;
        }
        return this.baseUrl;
    }

    /**
     * Drop-in `fetch` wrapper that attaches the canonical Compose header
     * contract (`Authorization`, `x-session-user-address`, `x-network-id`,
     * SDK client headers) on every request and emits `budget` / `sessionInvalid` /
     * `receipt` events on every response via the SDK event bus.
     *
     * Use this when you need to hit a Compose endpoint that isn't covered
     * by a typed resource yet (agent/workflow runtime endpoints, workspace
     * indexing, custom api/ routes). The URL may be absolute or relative to
     * the SDK's `baseUrl`.
     *
     * Non-Compose URLs (absolute URLs whose host differs from `baseUrl`) are
     * still passed through so this method is safe as a general-purpose fetch
     * replacement; the budget event extraction is a no-op when the response
     * doesn't carry `x-session-budget-*` headers.
     */
    private isTrustedOrigin(targetUrl: string): boolean {
        try {
            const origin = new URL(targetUrl).origin;
            for (const base of [this.baseUrl, this.runtimeUrl, this.agentsUrl, this.connectorsUrl, this.channelsUrl]) {
                try {
                    if (new URL(base).origin === origin) return true;
                } catch {
                    // ignore unparseable configured base
                }
            }
            return false;
        } catch {
            return false;
        }
    }

    async fetch(input: RequestInfo | URL, init: RequestInit & CallOptions = {}): Promise<Response> {
        const {
            x402MaxAmountWei,
            paymentSignature,
            paymentMode = "auto",
            x402Signer,
            key,
            userAddress,
            idempotencyKey,
            runId,
            timeoutMs,
            ...fetchInit
        } = init;

        // Resolve target URL first so credentials & x402 signing are strictly scoped to trusted Compose origins.
        let resolvedInput: RequestInfo | URL = input;
        let resolvedOriginBaseUrl = this.baseUrl;
        let isRelative = false;
        if (typeof input === "string") {
            if (input.startsWith("http://") || input.startsWith("https://")) {
                resolvedInput = input;
            } else {
                isRelative = true;
                const normalizedPath = input.startsWith("/") ? input : `/${input}`;
                resolvedOriginBaseUrl = this.resolveServiceBaseUrlForPath(normalizedPath);
                resolvedInput = `${resolvedOriginBaseUrl}${normalizedPath}`;
            }
        }
        const resolvedTargetUrl = resolveUrlForFetchInput(resolvedOriginBaseUrl, resolvedInput);
        const trustedOrigin = isRelative || this.isTrustedOrigin(resolvedTargetUrl);

        // Preserve Request.headers when input is a Request and init.headers is not supplied.
        const headers = new Headers(
            fetchInit.headers ?? (typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined),
        );
        const resolvedX402MaxAmountWei = x402MaxAmountWei
            ?? headers.get("x-x402-max-amount-wei")
            ?? undefined;
        const resolvedUserAddress = userAddress ? normalizeUserAddress(userAddress) : this.userAddress;
        const resolvedNetwork = normalizeNetwork((init as { network?: NetworkId }).network ?? this.network);

        if (trustedOrigin) {
            const token = paymentMode === "x402"
                ? null
                : "key" in init
                    ? key
                    : this.key;
            if (token && !headers.has("Authorization")) {
                headers.set("Authorization", `Bearer ${token}`);
            }
            if (resolvedUserAddress && !headers.has("x-session-user-address")) {
                headers.set("x-session-user-address", resolvedUserAddress);
            }
            if (resolvedNetwork && !headers.has("x-network-id")) {
                headers.set("x-network-id", resolvedNetwork);
            }
            if (paymentSignature && !headers.has("PAYMENT-SIGNATURE")) {
                headers.set("PAYMENT-SIGNATURE", encodePaymentSignature(paymentSignature));
            }
            if (resolvedX402MaxAmountWei && !headers.has("x-x402-max-amount-wei")) {
                headers.set("x-x402-max-amount-wei", normalizeAtomicAmount(resolvedX402MaxAmountWei, "x402MaxAmountWei"));
            }
            if (idempotencyKey && !headers.has("x-idempotency-key")) {
                headers.set("x-idempotency-key", idempotencyKey);
            }
            if (runId && !headers.has("x-run-id")) {
                headers.set("x-run-id", runId);
            }
            applySdkClientHeaders(headers, this.userAgent);
        }

        const runWithTimeout = async (reqHeaders: Headers): Promise<Response> => {
            if (typeof timeoutMs !== "number" || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
                return this.rawFetch(resolvedInput, { ...fetchInit, headers: reqHeaders });
            }
            const timeoutController = new AbortController();
            const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
            const combined = mergeSignals(fetchInit.signal ?? undefined, timeoutController.signal);
            try {
                return await this.rawFetch(resolvedInput, {
                    ...fetchInit,
                    headers: reqHeaders,
                    signal: combined.signal,
                });
            } finally {
                clearTimeout(timer);
                combined.cleanup();
            }
        };

        const response = await runWithTimeout(headers);

        const signer = x402Signer ?? this.x402Signer;
        if (trustedOrigin && response.status === 402 && paymentMode !== "key" && signer) {
            const paymentRequiredHeader = response.headers.get("payment-required") ?? response.headers.get("PAYMENT-REQUIRED");
            const paymentRequired = extractPaymentRequired(await safeReadJson(response.clone()), paymentRequiredHeader);
            if (paymentRequired) {
                const signed = await signer({
                    paymentRequired,
                    paymentRequiredHeader,
                    method: resolveMethodForFetchInput(input, fetchInit),
                    path: resolvePathForSigner(resolvedOriginBaseUrl, resolvedTargetUrl),
                    url: resolvedTargetUrl,
                    body: fetchInit.body,
                    userAddress: resolvedUserAddress,
                    network: resolvedNetwork,
                    maxAmountWei: resolvedX402MaxAmountWei
                        ? normalizeAtomicAmount(resolvedX402MaxAmountWei, "x402MaxAmountWei")
                        : undefined,
                });
                const retryHeaders = new Headers(headers);
                retryHeaders.delete("Authorization");
                retryHeaders.set("PAYMENT-SIGNATURE", encodePaymentSignature(signed));
                const retryResponse = await runWithTimeout(retryHeaders);
                instrumentBillableResponse({ getWalletMaybe: () => ({ address: this.userAddress, network: this.network }), getTokenMaybe: () => this.key, events: this.events }, retryResponse, undefined);
                return retryResponse;
            }
        }

        if (trustedOrigin) {
            instrumentBillableResponse({ getWalletMaybe: () => ({ address: this.userAddress, network: this.network }), getTokenMaybe: () => this.key, events: this.events }, response, undefined);
        }

        return response;
    }
}

async function safeReadJson(response: Response): Promise<unknown> {
    try {
        const text = await response.text();
        if (!text) return null;
        try {
            return JSON.parse(text);
        } catch {
            return text;
        }
    } catch {
        return null;
    }
}

function resolveUrlForFetchInput(baseUrl: string, input: RequestInfo | URL): string {
    if (typeof input === "string") return input.startsWith("http://") || input.startsWith("https://") ? input : `${baseUrl}${input.startsWith("/") ? input : `/${input}`}`;
    if (input instanceof URL) return input.toString();
    return input.url;
}

function resolvePathForSigner(baseUrl: string, resolvedUrl: string): string {
    const parsed = new URL(resolvedUrl, baseUrl);
    const base = new URL(baseUrl);
    return parsed.origin === base.origin ? `${parsed.pathname}${parsed.search}` : parsed.toString();
}

function resolveMethodForFetchInput(input: RequestInfo | URL, init: RequestInit): string {
    if (init.method) return init.method.toUpperCase();
    if (typeof input !== "string" && !(input instanceof URL)) return input.method.toUpperCase();
    return "GET";
}

/**
 * Thin ergonomic wrapper around `SessionEventsResource` so callers write
 * `sdk.session.events({ ... })` with wallet defaults inferred from the SDK
 * instance.
 */
class SessionEventsNamespace {
    constructor(
        private readonly resource: SessionEventsResource,
        private readonly getWalletMaybe: () => { address: string | null; network: NetworkId | null },
        private readonly keys?: KeysResource,
    ) { }

    /**
     * Query the server for active session metadata (`GET /api/session`)
     * and automatically update the active session token stored in the SDK.
     */
    async get(opts: { network?: NetworkId } = {}): Promise<ActiveSessionMetadata> {
        if (!this.keys) {
            throw new BadRequestError({ message: "keys resource unavailable" });
        }
        return this.keys.getActive(opts);
    }

    /**
     * Refreshes active session metadata from `/api/session` and automatically
     * updates the internal session token stored in the SDK.
     */
    async refresh(opts: { network?: NetworkId } = {}): Promise<ActiveSessionMetadata> {
        return this.get(opts);
    }

    /**
     * Alias for `session.refresh()`. Refetches active session metadata from `/api/session`.
     */
    async refetch(opts: { network?: NetworkId } = {}): Promise<ActiveSessionMetadata> {
        return this.get(opts);
    }

    /**
     * Subscribe to `/api/session/events`. Yields `SessionActiveEvent` and
     * `SessionExpiredEvent` until the signal aborts or the server ends the
     * stream. The same events are also emitted on `sdk.events`.
     *
     * When `userAddress` / `network` are omitted, the SDK's currently attached
     * wallet context is used. Abort via an `AbortController.signal`.
     */
    subscribe(opts: Partial<SessionEventsOptions> = {}) {
        const wallet = this.getWalletMaybe();
        const userAddress = opts.userAddress ?? wallet.address;
        const network = opts.network ?? wallet.network;
        if (!userAddress) {
            throw new BadRequestError({
                message: "session.subscribe() needs a userAddress (either in opts or via sdk.wallets.attach).",
            });
        }
        if (!network) {
            throw new BadRequestError({
                message: "session.subscribe() needs a network (either in opts or via sdk.wallets.attach).",
            });
        }
        return this.resource.subscribe({
            userAddress,
            network,
            signal: opts.signal,
            reconnectMaxDelayMs: opts.reconnectMaxDelayMs,
        });
    }

    /**
     * Shortcut: register a listener on the `sessionActive` + `sessionExpired`
     * events produced by a subscription. Returns a disposer that aborts the
     * underlying stream AND removes the listeners.
     */
    on(handlers: {
        active?: EventListener<"sessionActive">;
        expired?: EventListener<"sessionExpired">;
    }, opts: Partial<SessionEventsOptions> = {}): () => void {
        const controller = new AbortController();
        const signal = mergeAbortSignals(opts.signal, controller.signal);
        const iterable = this.subscribe({ ...opts, signal });

        const unsubActive = handlers.active
            ? (this.resource as unknown as { events: EventBus }).events.on("sessionActive" as EventName, handlers.active as EventListener<EventName>)
            : () => { /* noop */ };
        const unsubExpired = handlers.expired
            ? (this.resource as unknown as { events: EventBus }).events.on("sessionExpired" as EventName, handlers.expired as EventListener<EventName>)
            : () => { /* noop */ };

        // Drive the iterator in the background; if the caller never reads it
        // explicitly, the events still flow through the event bus.
        (async () => {
            try {
                for await (const _event of iterable) {
                    void _event;
                }
            } catch { /* aborted / retries exhausted */ }
        })();

        return () => {
            unsubActive();
            unsubExpired();
            controller.abort();
        };
    }
}

function mergeAbortSignals(a: AbortSignal | undefined, b: AbortSignal): AbortSignal {
    if (!a) return b;
    const c = new AbortController();
    const forward = () => c.abort();
    if (a.aborted || b.aborted) c.abort();
    a.addEventListener("abort", forward, { once: true });
    b.addEventListener("abort", forward, { once: true });
    return c.signal;
}

export default ComposeSDK;
