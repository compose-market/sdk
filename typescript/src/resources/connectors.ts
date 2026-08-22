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