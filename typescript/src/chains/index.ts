/**
 * Chain types + `fetchChains()` — the SDK-side surface for the
 * `GET /api/x402/facilitator/chains` endpoint on `api.compose.market`.
 *
 * The API is the single source of truth for all chain definitions.
 * The SDK only exports types + a thin fetch function so that consumers
 * (web app, external integrators) can query the live chain table at
 * runtime without shipping a duplicate that can drift out of sync.
 */

// =============================================================================
// CAIP-2 Network ID Types
// =============================================================================

export type EvmNetworkId = `eip155:${number}`;
export type SolanaNetworkId = `solana:${string}`;
export type NearNetworkId = `near:${string}`;
export type NetworkId = EvmNetworkId | SolanaNetworkId | NearNetworkId;

// =============================================================================
// Facilitator Chains Response Types
// =============================================================================

export interface FacilitatorChain {
    /** Human-readable name. */
    name: string;
    /** The CAIP-2 network identifier. */
    network: NetworkId;
    /** The namespace of the network, either "eip155", "solana" or "near". */
    namespace: "eip155" | "solana" | "near";
    /** The short name of the network. */
    shortName?: string;
    /** Indicates whether the network is a testnet. */
    isTestnet: boolean;
    /** The URL of the block explorer. */
    explorer: string;
    /** Optional query string required to select the correct explorer cluster. */
    explorerQuery?: string;
    /** The RPC endpoint URL for this chain. */
    rpcUrl: string;
    assetAddress: string;
    schemes: readonly ("exact" | "upto" | "batch-settlement")[];
    asset: "USDC" | "USDT" | "OUSD";
    decimals: 6;
}

export interface FacilitatorChainsResponse {
    chains: FacilitatorChain[];
}

// =============================================================================
// fetchChains — calls GET /api/x402/facilitator/chains
// =============================================================================

export interface FetchChainsOptions {
    /** API base URL. Defaults to `https://api.compose.market`. */
    baseUrl?: string;
    /** Custom fetch implementation. */
    fetch?: typeof fetch;
    /** Abort signal. */
    signal?: AbortSignal;
}

export async function fetchChains(
    options?: FetchChainsOptions,
): Promise<FacilitatorChainsResponse> {
    const baseUrl = (options?.baseUrl ?? "https://api.compose.market").replace(/\/+$/, "");
    const fetchFn = options?.fetch ?? globalThis.fetch.bind(globalThis);

    const response = await fetchFn(`${baseUrl}/api/x402/facilitator/chains`, {
        signal: options?.signal,
    });

    if (!response.ok) {
        throw new Error(
            `Failed to fetch chains: ${response.status} ${response.statusText}`,
        );
    }

    return (await response.json()) as FacilitatorChainsResponse;
}

// =============================================================================
// Testnet Classification Helpers
// =============================================================================

export const TESTNET_NETWORKS: readonly NetworkId[] = [
    "eip155:84532", // Base Sepolia
    "eip155:421614", // Arbitrum Sepolia
    "eip155:43113", // Avalanche Fuji
    "eip155:1328", // Sei Testnet
    "eip155:42431", // Tempo Moderato
    "eip155:5042002", // Arc Testnet
    "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1", // Solana Devnet
    "near:testnet", // Near Testnet
] as const;

/**
 * Checks whether a network ID or FacilitatorChain represents a testnet.
 */
export function isTestnet(networkOrChain: NetworkId | FacilitatorChain | string): boolean {
    if (typeof networkOrChain === "object" && networkOrChain !== null) {
        if ("isTestnet" in networkOrChain && typeof networkOrChain.isTestnet === "boolean") {
            return networkOrChain.isTestnet;
        }
        if ("network" in networkOrChain && typeof networkOrChain.network === "string") {
            return isTestnet(networkOrChain.network);
        }
    }
    const network = typeof networkOrChain === "string" ? networkOrChain : "";
    return TESTNET_NETWORKS.includes(network as NetworkId);
}
