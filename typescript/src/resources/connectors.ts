import type { APIPromise, HttpClient } from "../http.js";
import type { NetworkId } from "../chains/index.js";
import { BadRequestError } from "../errors.js";
import { resolveUserAddress, walletHeaders } from "./shared.js";
import type {
    AccountConnectInput,
    AccountConnectResponse,
    AccountDisconnectInput,
    AccountDisconnectResponse,
    AccountExecuteInput,
    AccountExecuteResponse,
    AccountGrantInput,
    AccountListInput,
    AccountListResponse,
    AccountStatusInput,
    AccountStatusResponse,
    AccountToolkitActionsInput,
    AccountToolkitActionsResponse,
    AccountToolkitsInput,
    AccountToolkitsResponse,
    AccountWriteResponse,
    ConnectorsCatalogInput,
    ConnectorsCatalogResponse,
    ConnectorsStatusInput,
    ConnectorsStatusResponse,
    GatedConnectInput,
    GatedConnectResponse,
    GatedDisconnectInput,
    GatedGrantInput,
    GatedListInput,
    GatedListResponse,
    GatedWriteResponse,
    McpActionsResponse,
    McpCategoriesResponse,
    McpExecuteInput,
    McpExecuteResponse,
    McpInspectInput,
    McpInspectResponse,
    McpListInput,
    McpListResponse,
    McpMetaResponse,
    McpSearchInput,
    McpSearchResponse,
    McpServerCard,
    McpSpawnResponse,
    McpTagsResponse,
    OnchainActionResponse,
    OnchainConnector,
    OnchainExecuteInput,
    OnchainExecuteResponse,
    OnchainListInput,
    OnchainListResponse,
} from "../types/index.js";

interface Context {
    getWalletMaybe(): { address: string | null; network: NetworkId | null };
    getTokenMaybe(): string | null;
}

export interface ConnectorsRequestOptions {
    signal?: AbortSignal;
    timeoutMs?: number;
}

function requiredString(value: string | undefined, name: string): string {
    const trimmed = value?.trim();
    if (!trimmed) {
        throw new BadRequestError({ message: `${name} is required.` });
    }
    return trimmed;
}

export class ConnectorsMcpsNamespace {
    constructor(
        private readonly catalogClient: HttpClient,
        private readonly runtimeClient: HttpClient,
        private readonly ctx: Context,
    ) { }

    list(input: McpListInput = {}, options: ConnectorsRequestOptions = {}): APIPromise<McpListResponse> {
        return this.catalogClient.request<McpListResponse>({
            method: "GET",
            path: "/mcps",
            query: {
                q: input.q,
                search: input.search,
                limit: input.limit,
                offset: input.offset,
                category: input.category,
                status: input.status,
            },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    search(input: McpSearchInput, options: ConnectorsRequestOptions = {}): APIPromise<McpSearchResponse> {
        const q = requiredString(input.q, "q");
        return this.catalogClient.request<McpSearchResponse>({
            method: "GET",
            path: "/mcps/search",
            query: { q, limit: input.limit },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    categories(options: ConnectorsRequestOptions = {}): APIPromise<McpCategoriesResponse> {
        return this.catalogClient.request<McpCategoriesResponse>({
            method: "GET",
            path: "/mcps/categories",
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    tags(options: ConnectorsRequestOptions = {}): APIPromise<McpTagsResponse> {
        return this.catalogClient.request<McpTagsResponse>({
            method: "GET",
            path: "/mcps/tags",
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    meta(options: ConnectorsRequestOptions = {}): APIPromise<McpMetaResponse> {
        return this.catalogClient.request<McpMetaResponse>({
            method: "GET",
            path: "/mcps/meta",
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    get(slug: string, options: ConnectorsRequestOptions = {}): APIPromise<McpServerCard> {
        const normalizedSlug = requiredString(slug, "slug");
        return this.catalogClient.request<McpServerCard>({
            method: "GET",
            path: `/mcps/${encodeURIComponent(normalizedSlug)}`,
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    actions(slug: string, options: ConnectorsRequestOptions = {}): APIPromise<McpActionsResponse> {
        const normalizedSlug = requiredString(slug, "slug");
        return this.catalogClient.request<McpActionsResponse>({
            method: "GET",
            path: `/mcps/${encodeURIComponent(normalizedSlug)}/actions`,
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    spawn(slug: string, options: ConnectorsRequestOptions = {}): APIPromise<McpSpawnResponse> {
        const normalizedSlug = requiredString(slug, "slug");
        return this.catalogClient.request<McpSpawnResponse>({
            method: "GET",
            path: `/mcps/${encodeURIComponent(normalizedSlug)}/spawn`,
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    execute(
        slug: string,
        tool: string,
        body: McpExecuteInput = {},
        options: ConnectorsRequestOptions = {},
    ): APIPromise<McpExecuteResponse> {
        const normalizedSlug = requiredString(slug, "slug");
        const normalizedTool = requiredString(tool, "tool");
        return this.runtimeClient.request<McpExecuteResponse>({
            method: "POST",
            path: `/connectors/mcps/${encodeURIComponent(normalizedSlug)}/execute/${encodeURIComponent(normalizedTool)}`,
            body: {
                args: body.args ?? {},
                ...(body.identity ? { identity: body.identity } : {}),
                ...(body.deadlineMs !== undefined ? { deadlineMs: body.deadlineMs } : {}),
            },
            headers: walletHeaders(this.ctx, body.identity?.userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }

    inspect(
        slug: string,
        body: McpInspectInput,
        options: ConnectorsRequestOptions = {},
    ): APIPromise<McpInspectResponse> {
        const normalizedSlug = requiredString(slug, "slug");
        return this.runtimeClient.request<McpInspectResponse>({
            method: "POST",
            path: `/connectors/mcps/${encodeURIComponent(normalizedSlug)}/inspect`,
            body,
            headers: walletHeaders(this.ctx),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }
}

export class ConnectorsOnchainNamespace {
    constructor(
        private readonly catalogClient: HttpClient,
        private readonly runtimeClient: HttpClient,
        private readonly ctx: Context,
    ) { }

    list(
        inputOrOptions: OnchainListInput & ConnectorsRequestOptions = {},
        options: ConnectorsRequestOptions = {},
    ): APIPromise<OnchainListResponse> {
        return this.catalogClient.request<OnchainListResponse>({
            method: "GET",
            path: "/onchain",
            query: {
                q: inputOrOptions.q,
                search: inputOrOptions.search,
            },
            signal: options.signal ?? inputOrOptions.signal,
            timeoutMs: options.timeoutMs ?? inputOrOptions.timeoutMs,
        });
    }

    get(slug: string, options: ConnectorsRequestOptions = {}): APIPromise<OnchainConnector> {
        const normalizedSlug = requiredString(slug, "slug");
        return this.catalogClient.request<OnchainConnector>({
            method: "GET",
            path: `/onchain/${encodeURIComponent(normalizedSlug)}`,
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    action(slug: string, tool: string, options: ConnectorsRequestOptions = {}): APIPromise<OnchainActionResponse> {
        const normalizedSlug = requiredString(slug, "slug");
        const normalizedTool = requiredString(tool, "tool");
        return this.catalogClient.request<OnchainActionResponse>({
            method: "GET",
            path: `/onchain/${encodeURIComponent(normalizedSlug)}/actions/${encodeURIComponent(normalizedTool)}`,
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    execute(
        slug: string,
        tool: string,
        body: OnchainExecuteInput = {},
        options: ConnectorsRequestOptions = {},
    ): APIPromise<OnchainExecuteResponse> {
        const normalizedSlug = requiredString(slug, "slug");
        const normalizedTool = requiredString(tool, "tool");
        return this.runtimeClient.request<OnchainExecuteResponse>({
            method: "POST",
            path: `/connectors/onchain/${encodeURIComponent(normalizedSlug)}/execute/${encodeURIComponent(normalizedTool)}`,
            body: {
                args: body.args ?? {},
                ...(body.identity ? { identity: body.identity } : {}),
                ...(body.deadlineMs !== undefined ? { deadlineMs: body.deadlineMs } : {}),
            },
            headers: walletHeaders(this.ctx, body.identity?.userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }
}

export class ConnectorsAccountToolkitsNamespace {
    constructor(private readonly catalogClient: HttpClient) { }

    list(input: AccountToolkitsInput = {}, options: ConnectorsRequestOptions = {}): APIPromise<AccountToolkitsResponse> {
        return this.catalogClient.request<AccountToolkitsResponse>({
            method: "GET",
            path: "/accounts/toolkits",
            query: {
                q: input.q,
                search: input.search,
                limit: input.limit,
                offset: input.offset,
                authMode: input.authMode,
                category: input.category,
            },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    actions(
        toolkit: string,
        input: AccountToolkitActionsInput = {},
        options: ConnectorsRequestOptions = {},
    ): APIPromise<AccountToolkitActionsResponse> {
        const normalizedToolkit = requiredString(toolkit, "toolkit");
        return this.catalogClient.request<AccountToolkitActionsResponse>({
            method: "GET",
            path: `/accounts/toolkits/${encodeURIComponent(normalizedToolkit)}/actions`,
            query: { limit: input.limit },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }
}

export class ConnectorsAccountsNamespace {
    readonly toolkits: ConnectorsAccountToolkitsNamespace;

    constructor(
        private readonly catalogClient: HttpClient,
        private readonly runtimeClient: HttpClient,
        private readonly ctx: Context,
    ) {
        this.toolkits = new ConnectorsAccountToolkitsNamespace(catalogClient);
    }

    catalog(input: AccountToolkitsInput = {}, options: ConnectorsRequestOptions = {}): APIPromise<AccountToolkitsResponse> {
        return this.catalogClient.request<AccountToolkitsResponse>({
            method: "GET",
            path: "/accounts",
            query: {
                q: input.q,
                search: input.search,
                limit: input.limit,
                offset: input.offset,
                authMode: input.authMode,
                category: input.category,
            },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    list(input: AccountListInput = {}, options: ConnectorsRequestOptions = {}): APIPromise<AccountListResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        return this.runtimeClient.request<AccountListResponse>({
            method: "GET",
            path: "/connectors/accounts",
            query: { userAddress, toolkit: input.toolkit },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    status(input: AccountStatusInput, options: ConnectorsRequestOptions = {}): APIPromise<AccountStatusResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const toolkit = requiredString(input.toolkit, "toolkit");
        const connectedAccountId = requiredString(input.connectedAccountId, "connectedAccountId");
        return this.runtimeClient.request<AccountStatusResponse>({
            method: "GET",
            path: "/connectors/accounts/status",
            query: { userAddress, toolkit, connectedAccountId },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    connect(input: AccountConnectInput, options: ConnectorsRequestOptions = {}): APIPromise<AccountConnectResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const toolkit = requiredString(input.toolkit, "toolkit");
        return this.runtimeClient.request<AccountConnectResponse>({
            method: "POST",
            path: "/connectors/accounts/connect",
            body: {
                userAddress,
                toolkit,
                ...(input.callbackUrl ? { callbackUrl: input.callbackUrl } : {}),
            },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }

    grant(input: AccountGrantInput, options: ConnectorsRequestOptions = {}): APIPromise<AccountWriteResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const toolkit = requiredString(input.toolkit, "toolkit");
        return this.runtimeClient.request<AccountWriteResponse>({
            method: "POST",
            path: "/connectors/accounts/grant",
            body: { userAddress, toolkit },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }

    revoke(input: AccountGrantInput, options: ConnectorsRequestOptions = {}): APIPromise<AccountWriteResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const toolkit = requiredString(input.toolkit, "toolkit");
        return this.runtimeClient.request<AccountWriteResponse>({
            method: "POST",
            path: "/connectors/accounts/revoke",
            body: { userAddress, toolkit },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }

    execute(input: AccountExecuteInput, options: ConnectorsRequestOptions = {}): APIPromise<AccountExecuteResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const toolkit = requiredString(input.toolkit, "toolkit");
        const action = requiredString(input.action, "action");
        return this.runtimeClient.request<AccountExecuteResponse>({
            method: "POST",
            path: "/connectors/accounts/execute",
            body: {
                userAddress,
                toolkit,
                ...(input.connectedAccountId ? { connectedAccountId: input.connectedAccountId } : {}),
                action,
                ...(input.params ? { params: input.params } : {}),
                ...(input.text ? { text: input.text } : {}),
            },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }

    disconnect(input: AccountDisconnectInput, options: ConnectorsRequestOptions = {}): APIPromise<AccountDisconnectResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const toolkit = requiredString(input.toolkit, "toolkit");
        const connectedAccountId = requiredString(input.connectedAccountId, "connectedAccountId");
        return this.runtimeClient.request<AccountDisconnectResponse>({
            method: "DELETE",
            path: "/connectors/accounts",
            body: { userAddress, toolkit, connectedAccountId },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }
}

export class ConnectorsGatedNamespace {
    constructor(
        private readonly runtimeClient: HttpClient,
        private readonly ctx: Context,
    ) { }

    list(input: GatedListInput = {}, options: ConnectorsRequestOptions = {}): APIPromise<GatedListResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        return this.runtimeClient.request<GatedListResponse>({
            method: "GET",
            path: "/connectors/gated",
            query: { userAddress },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    connect(input: GatedConnectInput, options: ConnectorsRequestOptions = {}): APIPromise<GatedConnectResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const slug = requiredString(input.slug, "slug");
        return this.runtimeClient.request<GatedConnectResponse>({
            method: "POST",
            path: "/connectors/gated/connect",
            body: {
                userAddress,
                slug,
                vars: input.vars,
            },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }

    grant(input: GatedGrantInput, options: ConnectorsRequestOptions = {}): APIPromise<GatedWriteResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const slug = requiredString(input.slug, "slug");
        return this.runtimeClient.request<GatedWriteResponse>({
            method: "POST",
            path: "/connectors/gated/grant",
            body: { userAddress, slug },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }

    revoke(input: GatedGrantInput, options: ConnectorsRequestOptions = {}): APIPromise<GatedWriteResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const slug = requiredString(input.slug, "slug");
        return this.runtimeClient.request<GatedWriteResponse>({
            method: "POST",
            path: "/connectors/gated/revoke",
            body: { userAddress, slug },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }

    disconnect(input: GatedDisconnectInput, options: ConnectorsRequestOptions = {}): APIPromise<GatedWriteResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const slug = requiredString(input.slug, "slug");
        return this.runtimeClient.request<GatedWriteResponse>({
            method: "POST",
            path: "/connectors/gated/disconnect",
            body: { userAddress, slug },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
        });
    }
}

export class ConnectorsResource {
    readonly mcps: ConnectorsMcpsNamespace;
    readonly onchain: ConnectorsOnchainNamespace;
    readonly accounts: ConnectorsAccountsNamespace;
    readonly gated: ConnectorsGatedNamespace;

    constructor(
        private readonly catalogClient: HttpClient,
        private readonly runtimeClient: HttpClient,
        private readonly ctx: Context,
    ) {
        this.mcps = new ConnectorsMcpsNamespace(catalogClient, runtimeClient, ctx);
        this.onchain = new ConnectorsOnchainNamespace(catalogClient, runtimeClient, ctx);
        this.accounts = new ConnectorsAccountsNamespace(catalogClient, runtimeClient, ctx);
        this.gated = new ConnectorsGatedNamespace(runtimeClient, ctx);
    }

    all(input: ConnectorsCatalogInput = {}, options: ConnectorsRequestOptions = {}): APIPromise<ConnectorsCatalogResponse> {
        const origin = Array.isArray(input.origin) ? input.origin.join(",") : input.origin;
        return this.catalogClient.request<ConnectorsCatalogResponse>({
            method: "GET",
            path: "/",
            query: {
                q: input.q,
                search: input.search,
                limit: input.limit,
                offset: input.offset,
                origin,
                authMode: input.authMode,
                category: input.category,
            },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }

    catalog(input: ConnectorsCatalogInput = {}, options: ConnectorsRequestOptions = {}): APIPromise<ConnectorsCatalogResponse> {
        return this.all(input, options);
    }

    status(input: ConnectorsStatusInput = {}, options: ConnectorsRequestOptions = {}): APIPromise<ConnectorsStatusResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        return this.runtimeClient.request<ConnectorsStatusResponse>({
            method: "GET",
            path: "/connectors/status",
            query: { userAddress },
            headers: walletHeaders(this.ctx, userAddress),
            signal: options.signal,
            timeoutMs: options.timeoutMs,
        });
    }
}
