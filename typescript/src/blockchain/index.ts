import {
    AccountRole,
    address,
    getAddressDecoder,
    getAddressEncoder,
    getProgramDerivedAddress,
    type Address as SolanaAddress,
    type Instruction,
} from "@solana/kit";
import { encodeFunctionData, encodePacked, keccak256, type Abi, type Address as EvmAddress } from "viem";

import type { NetworkId } from "../chains/index.js";

export type Hex = `0x${string}`;
export type ManowarContractName =
    | "AgentFactory"
    | "Workflow"
    | "Clone"
    | "Warp"
    | "RFA"
    | "Lease"
    | "Reputation"
    | "Validation"
    | "Royalties"
    | "Distributor"
    | "Delegation"
    | "AgentManager"
    | "Utils";

export interface ManowarEvmDeployment {
    readonly contracts: Partial<Record<ManowarContractName, EvmAddress>>;
}

export interface ManowarSolanaDeployment {
    readonly identityProgramId: string;
    readonly reputationProgramId: string;
    readonly validationProgramId: string;
    readonly marketProgramId: string;
}

export interface ManowarNearDeployment {
    readonly factoryAddress: string;
    readonly reputationAddress?: string;
    readonly validationAddress?: string;
    readonly workflowAddress?: string;
}

export interface ManowarDeploymentConfig {
    readonly network: NetworkId;
    readonly evm?: ManowarEvmDeployment;
    readonly solana?: ManowarSolanaDeployment;
    readonly near?: ManowarNearDeployment;
}

export interface CreateManowarBlockchainClientInput {
    readonly network: NetworkId;
    readonly deployment: ManowarDeploymentConfig;
}

export interface ManowarEvmOperation {
    readonly kind: "evm";
    readonly network: NetworkId;
    readonly contractName: ManowarContractName;
    readonly to: EvmAddress;
    readonly abi: Abi;
    readonly functionName: string;
    readonly args: readonly unknown[];
    readonly data: Hex;
}

export interface ManowarSolanaOperation {
    readonly kind: "solana";
    readonly network: NetworkId;
    readonly programName: "identity" | "market" | "reputation" | "validation";
    readonly instructions: readonly Instruction[];
}

export const SYSTEM_PROGRAM_ADDRESS = address("11111111111111111111111111111111");
export const TOKEN_PROGRAM_ADDRESS = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
export const ASSOCIATED_TOKEN_PROGRAM_ADDRESS = address("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");

// ---------------------------------------------------------------------------
// EVM ABIs
// ---------------------------------------------------------------------------

export const AgentFactoryABI = [
    {
        name: "getAgentData",
        type: "function",
        stateMutability: "view",
        inputs: [{ name: "agentId", type: "uint256" }],
        outputs: [{
            name: "data",
            type: "tuple",
            components: [
                { name: "dnaHash", type: "bytes32" },
                { name: "licenses", type: "uint256" },
                { name: "licensesMinted", type: "uint256" },
                { name: "licensePrice", type: "uint256" },
                { name: "creatorFee", type: "uint256" },
                { name: "creator", type: "address" },
                { name: "cloneable", type: "bool" },
                { name: "isClone", type: "bool" },
                { name: "parentAgentId", type: "uint256" },
                { name: "agentCardUri", type: "string" },
            ],
        }],
    },
    { name: "totalAgents", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "total", type: "uint256" }] },
    { name: "hasAvailableLicenses", type: "function", stateMutability: "view", inputs: [{ name: "agentId", type: "uint256" }], outputs: [{ name: "available", type: "bool" }] },
    { name: "getDnaHash", type: "function", stateMutability: "view", inputs: [{ name: "agentId", type: "uint256" }], outputs: [{ name: "dnaHash", type: "bytes32" }] },
    { name: "ownerOf", type: "function", stateMutability: "view", inputs: [{ name: "tokenId", type: "uint256" }], outputs: [{ name: "owner", type: "address" }] },
    { name: "tokenURI", type: "function", stateMutability: "view", inputs: [{ name: "tokenId", type: "uint256" }], outputs: [{ name: "uri", type: "string" }] },
    {
        name: "isLicensedTo",
        type: "function",
        stateMutability: "view",
        inputs: [
            { name: "agentId", type: "uint256" },
            { name: "workflowContract", type: "address" },
            { name: "workflowId", type: "uint256" },
        ],
        outputs: [{ name: "licensed", type: "bool" }],
    },
    {
        name: "getLicenseRecords",
        type: "function",
        stateMutability: "view",
        inputs: [{ name: "agentId", type: "uint256" }],
        outputs: [{
            name: "records",
            type: "tuple[]",
            components: [
                { name: "workflowContract", type: "address" },
                { name: "workflowId", type: "uint256" },
                { name: "licensedAt", type: "uint256" },
            ],
        }],
    },
    { name: "agentExists", type: "function", stateMutability: "view", inputs: [{ name: "agentId", type: "uint256" }], outputs: [{ name: "exists", type: "bool" }] },
    {
        name: "mintAgent",
        type: "function",
        stateMutability: "nonpayable",
        inputs: [
            { name: "dnaHash", type: "bytes32" },
            { name: "licenses", type: "uint256" },
            { name: "licensePrice", type: "uint256" },
            { name: "creatorFee", type: "uint256" },
            { name: "cloneable", type: "bool" },
            { name: "agentCardUri", type: "string" },
        ],
        outputs: [{ name: "agentId", type: "uint256" }],
    },
    {
        name: "updatePrice",
        type: "function",
        stateMutability: "nonpayable",
        inputs: [
            { name: "agentId", type: "uint256" },
            { name: "newPrice", type: "uint256" },
        ],
        outputs: [],
    },
] as const;

export const WorkflowABI = [
    {
        name: "getWorkflowData",
        type: "function",
        stateMutability: "view",
        inputs: [{ name: "workflowId", type: "uint256" }],
        outputs: [{
            name: "data",
            type: "tuple",
            components: [
                { name: "title", type: "string" },
                { name: "description", type: "string" },
                { name: "banner", type: "string" },
                { name: "workflowCardUri", type: "string" },
                { name: "totalPrice", type: "uint256" },
                { name: "units", type: "uint256" },
                { name: "unitsMinted", type: "uint256" },
                { name: "creator", type: "address" },
                { name: "leaseEnabled", type: "bool" },
                { name: "leaseDuration", type: "uint256" },
                { name: "leasePercent", type: "uint8" },
                { name: "hasCoordinator", type: "bool" },
                { name: "coordinatorModel", type: "string" },
                { name: "hasActiveRfa", type: "bool" },
                { name: "rfaId", type: "uint256" },
            ],
        }],
    },
    { name: "totalWorkflows", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "total", type: "uint256" }] },
    { name: "tokenURI", type: "function", stateMutability: "view", inputs: [{ name: "tokenId", type: "uint256" }], outputs: [{ name: "uri", type: "string" }] },
    { name: "getAgents", type: "function", stateMutability: "view", inputs: [{ name: "workflowId", type: "uint256" }], outputs: [{ name: "agentIds", type: "uint256[]" }] },
    { name: "getAgentCount", type: "function", stateMutability: "view", inputs: [{ name: "workflowId", type: "uint256" }], outputs: [{ name: "count", type: "uint256" }] },
    { name: "isComplete", type: "function", stateMutability: "view", inputs: [{ name: "workflowId", type: "uint256" }], outputs: [{ name: "complete", type: "bool" }] },
    { name: "getCompleteWorkflows", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "workflowIds", type: "uint256[]" }] },
    { name: "getWorkflowsWithRFA", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "workflowIds", type: "uint256[]" }] },
    { name: "getWorkflowsByCreator", type: "function", stateMutability: "view", inputs: [{ name: "creator", type: "address" }], outputs: [{ name: "workflowIds", type: "uint256[]" }] },
    { name: "calculateTotalPrice", type: "function", stateMutability: "view", inputs: [{ name: "workflowId", type: "uint256" }], outputs: [{ name: "total", type: "uint256" }] },
    {
        name: "mintWorkflow",
        type: "function",
        stateMutability: "nonpayable",
        inputs: [
            {
                name: "params",
                type: "tuple",
                components: [
                    { name: "title", type: "string" },
                    { name: "description", type: "string" },
                    { name: "banner", type: "string" },
                    { name: "workflowCardUri", type: "string" },
                    { name: "units", type: "uint256" },
                    { name: "leaseEnabled", type: "bool" },
                    { name: "leaseDuration", type: "uint256" },
                    { name: "leasePercent", type: "uint8" },
                    { name: "hasCoordinator", type: "bool" },
                    { name: "coordinatorModel", type: "string" },
                ],
            },
            { name: "agentIds", type: "uint256[]" },
        ],
        outputs: [{ name: "workflowId", type: "uint256" }],
    },
    { name: "addAgent", type: "function", stateMutability: "nonpayable", inputs: [{ name: "workflowId", type: "uint256" }, { name: "agentId", type: "uint256" }], outputs: [] },
    { name: "removeAgent", type: "function", stateMutability: "nonpayable", inputs: [{ name: "workflowId", type: "uint256" }, { name: "agentId", type: "uint256" }], outputs: [] },
    { name: "setCoordinator", type: "function", stateMutability: "nonpayable", inputs: [{ name: "workflowId", type: "uint256" }, { name: "hasCoordinator", type: "bool" }, { name: "model", type: "string" }], outputs: [] },
    { name: "updateLeaseSettings", type: "function", stateMutability: "nonpayable", inputs: [{ name: "workflowId", type: "uint256" }, { name: "enabled", type: "bool" }, { name: "duration", type: "uint256" }, { name: "percent", type: "uint8" }], outputs: [] },
] as const;

export const CloneABI = [
    {
        name: "cloneAgent",
        type: "function",
        stateMutability: "nonpayable",
        inputs: [
            { name: "originalAgentId", type: "uint256" },
            {
                name: "params",
                type: "tuple",
                components: [
                    { name: "chainId", type: "uint256" },
                    { name: "licensePrice", type: "uint256" },
                    { name: "model", type: "string" },
                    { name: "licenses", type: "uint256" },
                ],
            },
            { name: "newAgentCardUri", type: "string" },
        ],
        outputs: [{ name: "clonedAgentId", type: "uint256" }],
    },
    { name: "canClone", type: "function", stateMutability: "view", inputs: [{ name: "agentId", type: "uint256" }], outputs: [{ name: "canClone", type: "bool" }] },
    { name: "getClonesOf", type: "function", stateMutability: "view", inputs: [{ name: "originalAgentId", type: "uint256" }], outputs: [{ name: "cloneIds", type: "uint256[]" }] },
] as const;

export const WarpABI = [
    {
        name: "warpAgent",
        type: "function",
        stateMutability: "nonpayable",
        inputs: [
            { name: "originalAgentHash", type: "bytes32" },
            { name: "originalCreator", type: "address" },
            { name: "licenses", type: "uint256" },
            { name: "licensePrice", type: "uint256" },
            { name: "agentCardUri", type: "string" },
        ],
        outputs: [{ name: "warpedAgentId", type: "uint256" }],
    },
    { name: "isWarped", type: "function", stateMutability: "view", inputs: [{ name: "agentId", type: "uint256" }], outputs: [{ name: "isWarped", type: "bool" }] },
    {
        name: "getWarpedData",
        type: "function",
        stateMutability: "view",
        inputs: [{ name: "warpedAgentId", type: "uint256" }],
        outputs: [{
            name: "data",
            type: "tuple",
            components: [
                { name: "originalCreator", type: "address" },
                { name: "warper", type: "address" },
                { name: "originalAgentHash", type: "bytes32" },
                { name: "royaltyExpiryDate", type: "uint256" },
                { name: "royaltiesClaimed", type: "bool" },
                { name: "accumulatedRoyalties", type: "uint256" },
            ],
        }],
    },
    { name: "totalWarped", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "total", type: "uint256" }] },
    { name: "getWarpedAgentId", type: "function", stateMutability: "view", inputs: [{ name: "externalHash", type: "bytes32" }], outputs: [{ name: "warpedAgentId", type: "uint256" }] },
] as const;

export const RFAABI = [
    {
        name: "createRFA",
        type: "function",
        stateMutability: "nonpayable",
        inputs: [
            { name: "workflowId", type: "uint256" },
            { name: "title", type: "string" },
            { name: "description", type: "string" },
            { name: "requiredSkills", type: "bytes32[]" },
            { name: "offerAmount", type: "uint256" },
        ],
        outputs: [{ name: "rfaId", type: "uint256" }],
    },
    { name: "submitAgent", type: "function", stateMutability: "nonpayable", inputs: [{ name: "rfaId", type: "uint256" }, { name: "agentId", type: "uint256" }], outputs: [] },
    { name: "acceptAgent", type: "function", stateMutability: "nonpayable", inputs: [{ name: "rfaId", type: "uint256" }, { name: "agentId", type: "uint256" }], outputs: [] },
    { name: "cancelRFA", type: "function", stateMutability: "nonpayable", inputs: [{ name: "rfaId", type: "uint256" }], outputs: [] },
    {
        name: "getRFAData",
        type: "function",
        stateMutability: "view",
        inputs: [{ name: "rfaId", type: "uint256" }],
        outputs: [{
            name: "data",
            type: "tuple",
            components: [
                { name: "workflowId", type: "uint256" },
                { name: "title", type: "string" },
                { name: "description", type: "string" },
                { name: "requiredSkills", type: "bytes32[]" },
                { name: "offerAmount", type: "uint256" },
                { name: "publisher", type: "address" },
                { name: "createdAt", type: "uint256" },
                { name: "status", type: "uint8" },
                { name: "fulfilledByAgentId", type: "uint256" },
                { name: "agentCreator", type: "address" },
            ],
        }],
    },
    { name: "getOpenRFAs", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "rfaIds", type: "uint256[]" }] },
    {
        name: "getSubmissions",
        type: "function",
        stateMutability: "view",
        inputs: [{ name: "rfaId", type: "uint256" }],
        outputs: [{
            name: "submissions",
            type: "tuple[]",
            components: [
                { name: "agentId", type: "uint256" },
                { name: "creator", type: "address" },
                { name: "submittedAt", type: "uint256" },
            ],
        }],
    },
    { name: "getRFAsForWorkflow", type: "function", stateMutability: "view", inputs: [{ name: "workflowId", type: "uint256" }], outputs: [{ name: "rfaIds", type: "uint256[]" }] },
    { name: "getRFAsByPublisher", type: "function", stateMutability: "view", inputs: [{ name: "publisher", type: "address" }], outputs: [{ name: "rfaIds", type: "uint256[]" }] },
] as const;

export const ManowarEvmABIs = {
    AgentFactory: AgentFactoryABI,
    Workflow: WorkflowABI,
    Clone: CloneABI,
    Warp: WarpABI,
    RFA: RFAABI,
} as const;

export interface EvmMintAgentArgs {
    readonly dnaHash: Hex;
    readonly licenses: bigint;
    readonly licensePrice: bigint;
    readonly creatorFee?: bigint | number;
    readonly cloneable: boolean;
    readonly agentCardUri: string;
}

export interface EvmWarpAgentArgs {
    readonly originalAgentHash: Hex;
    readonly originalCreator: EvmAddress;
    readonly licenses: bigint;
    readonly licensePrice: bigint;
    readonly agentCardUri: string;
}

export interface EvmMintWorkflowArgs {
    readonly params: {
        readonly title: string;
        readonly description: string;
        readonly banner: string;
        readonly workflowCardUri: string;
        readonly units: bigint;
        readonly leaseEnabled: boolean;
        readonly leaseDuration: bigint;
        readonly leasePercent: number;
        readonly hasCoordinator: boolean;
        readonly coordinatorModel: string;
    };
    readonly agentIds: readonly bigint[];
}

function evmOperation(
    network: NetworkId,
    deployment: ManowarDeploymentConfig,
    contractName: ManowarContractName,
    abi: readonly unknown[],
    functionName: string,
    args: readonly unknown[],
): ManowarEvmOperation {
    const to = deployment.evm?.contracts[contractName];
    if (!to) throw new Error(`Missing ${contractName} contract for ${network}`);
    return {
        kind: "evm",
        network,
        contractName,
        to,
        abi: abi as Abi,
        functionName,
        args,
        data: encodeFunctionData({ abi: abi as Abi, functionName, args: args as any }) as Hex,
    };
}

export function buildEvmMintAgentOperation(network: NetworkId, deployment: ManowarDeploymentConfig, args: EvmMintAgentArgs): ManowarEvmOperation {
    return evmOperation(network, deployment, "AgentFactory", AgentFactoryABI, "mintAgent", [
        args.dnaHash,
        args.licenses,
        args.licensePrice,
        BigInt(args.creatorFee ?? 1),
        args.cloneable,
        args.agentCardUri,
    ]);
}

export function buildEvmWarpAgentOperation(network: NetworkId, deployment: ManowarDeploymentConfig, args: EvmWarpAgentArgs): ManowarEvmOperation {
    return evmOperation(network, deployment, "Warp", WarpABI, "warpAgent", [
        args.originalAgentHash,
        args.originalCreator,
        args.licenses,
        args.licensePrice,
        args.agentCardUri,
    ]);
}

export function buildEvmMintWorkflowOperation(network: NetworkId, deployment: ManowarDeploymentConfig, args: EvmMintWorkflowArgs): ManowarEvmOperation {
    return evmOperation(network, deployment, "Workflow", WorkflowABI, "mintWorkflow", [args.params, args.agentIds]);
}

export function buildEvmCreateRfaOperation(
    network: NetworkId,
    deployment: ManowarDeploymentConfig,
    args: { workflowId: bigint; title: string; description: string; requiredSkills: readonly Hex[]; offerAmount: bigint },
): ManowarEvmOperation {
    return evmOperation(network, deployment, "RFA", RFAABI, "createRFA", [
        args.workflowId,
        args.title,
        args.description,
        args.requiredSkills,
        args.offerAmount,
    ]);
}

// ---------------------------------------------------------------------------
// Borsh codecs
// ---------------------------------------------------------------------------

export interface IdentityRegistryAccount {
    readonly version: number;
    readonly admin: string;
    readonly nextAgentId: bigint;
    readonly totalAgents: bigint;
    readonly consumers: readonly string[];
}

export interface AgentAccount {
    readonly version: number;
    readonly agentId: bigint;
    readonly owner: string;
    readonly creator: string;
    readonly dnaHash: Uint8Array;
    readonly licenses: bigint;
    readonly licensesMinted: bigint;
    readonly licensePrice: bigint;
    readonly creatorFee: bigint;
    readonly cloneable: boolean;
    readonly isClone: boolean;
    readonly parentAgentId: bigint;
    readonly agentWallet: string;
    readonly uri: string;
}

export interface U64IndexAccount {
    readonly version: number;
    readonly page: number;
    readonly total: bigint;
    readonly values: readonly bigint[];
}

export interface PubkeyIndexAccount {
    readonly version: number;
    readonly page: number;
    readonly total: bigint;
    readonly values: readonly string[];
}

export interface MarketRegistryAccount {
    readonly version: number;
    readonly admin: string;
    readonly treasuryToken: string;
    readonly paymentMint: string;
    readonly nextWorkflowId: bigint;
    readonly nextRfaId: bigint;
    readonly nextLeaseId: bigint;
    readonly totalWorkflows: bigint;
    readonly totalEscrowed: bigint;
}

export interface WorkflowAccount {
    readonly version: number;
    readonly workflowId: bigint;
    readonly owner: string;
    readonly creator: string;
    readonly title: string;
    readonly description: string;
    readonly banner: string;
    readonly uri: string;
    readonly totalPrice: bigint;
    readonly units: bigint;
    readonly unitsMinted: bigint;
    readonly leaseEnabled: boolean;
    readonly leaseDuration: bigint;
    readonly leasePercent: number;
    readonly hasCoordinator: boolean;
    readonly coordinatorModel: string;
    readonly hasActiveRfa: boolean;
    readonly rfaId: bigint;
    readonly activeLeaseId: bigint;
    readonly agents: readonly bigint[];
}

export type RfaStatus = "open" | "fulfilled" | "cancelled";

export interface RfaAccount {
    readonly version: number;
    readonly rfaId: bigint;
    readonly workflowId: bigint;
    readonly title: string;
    readonly description: string;
    readonly requiredSkills: readonly Uint8Array[];
    readonly offerAmount: bigint;
    readonly publisher: string;
    readonly createdAt: bigint;
    readonly status: RfaStatus;
    readonly fulfilledByAgentId: bigint;
    readonly agentCreator: string;
}

export interface SubmissionAccount {
    readonly version: number;
    readonly rfaId: bigint;
    readonly agentId: bigint;
    readonly creator: string;
    readonly submittedAt: bigint;
}

export interface ReputationRegistryAccount {
    readonly version: number;
    readonly admin: string;
    readonly identityRegistry: string;
}

export interface FeedbackAccount {
    readonly version: number;
    readonly agentId: bigint;
    readonly client: string;
    readonly feedbackIndex: bigint;
    readonly value: bigint;
    readonly valueDecimals: number;
    readonly isRevoked: boolean;
    readonly tag1: string;
    readonly tag2: string;
    readonly endpoint: string;
    readonly feedbackUri: string;
    readonly feedbackHash: Uint8Array;
    readonly createdAt: bigint;
}

export interface ValidationRegistryAccount {
    readonly version: number;
    readonly admin: string;
    readonly nextRequestId: bigint;
    readonly totalRequests: bigint;
}

export interface ValidationRequestAccount {
    readonly version: number;
    readonly requestId: bigint;
    readonly agentId: bigint;
    readonly requester: string;
    readonly validatorType: string;
    readonly taskHash: Uint8Array;
    readonly requestUri: string;
    readonly timestamp: bigint;
    readonly closed: boolean;
    readonly responseCount: bigint;
}

class BorshWriter {
    private readonly chunks: number[] = [];

    u8(value: number): void { this.chunks.push(value & 0xff); }
    bool(value: boolean): void { this.u8(value ? 1 : 0); }
    u16(value: number): void {
        this.chunks.push(value & 0xff, (value >> 8) & 0xff);
    }
    u32(value: number): void {
        this.chunks.push(value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >> 24) & 0xff);
    }
    u64(value: bigint | number): void {
        this.fixedBigInt(BigInt(value), 8);
    }
    i64(value: bigint | number): void {
        this.fixedBigInt(BigInt.asUintN(64, BigInt(value)), 8);
    }
    i128(value: bigint | number): void {
        this.fixedBigInt(BigInt.asUintN(128, BigInt(value)), 16);
    }
    bytes(bytes: Uint8Array): void {
        this.chunks.push(...bytes);
    }
    fixed32(bytes: Uint8Array | readonly number[]): void {
        if (bytes.length !== 32) throw new Error(`Expected 32 bytes, got ${bytes.length}`);
        this.chunks.push(...bytes);
    }
    pubkey(value: string): void {
        this.bytes(addressBytes(value));
    }
    string(value: string): void {
        this.vecBytes(textEncoder.encode(value));
    }
    vecBytes(value: Uint8Array): void {
        this.u32(value.length);
        this.bytes(value);
    }
    vec<T>(values: readonly T[], encode: (value: T) => void): void {
        this.u32(values.length);
        for (const value of values) encode(value);
    }
    done(): Uint8Array {
        return new Uint8Array(this.chunks);
    }
    private fixedBigInt(value: bigint, byteLength: number): void {
        let next = value;
        for (let i = 0; i < byteLength; i += 1) {
            this.u8(Number(next & 0xffn));
            next >>= 8n;
        }
    }
}

class BorshReader {
    private offset = 0;
    constructor(private readonly data: Uint8Array) {}
    u8(): number { return this.data[this.offset++]; }
    bool(): boolean { return this.u8() !== 0; }
    u16(): number {
        const value = this.data[this.offset] | (this.data[this.offset + 1] << 8);
        this.offset += 2;
        return value;
    }
    u32(): number {
        const view = new DataView(this.data.buffer, this.data.byteOffset + this.offset, 4);
        const value = view.getUint32(0, true);
        this.offset += 4;
        return value;
    }
    u64(): bigint { return this.fixedBigInt(8, false); }
    i64(): bigint { return this.fixedBigInt(8, true); }
    i128(): bigint { return this.fixedBigInt(16, true); }
    bytes(length: number): Uint8Array {
        const value = this.data.slice(this.offset, this.offset + length);
        this.offset += length;
        return value;
    }
    fixed32(): Uint8Array { return this.bytes(32); }
    pubkey(): string { return addressDecoder.decode(this.bytes(32)); }
    string(): string { return textDecoder.decode(this.vecBytes()); }
    vecBytes(): Uint8Array { return this.bytes(this.u32()); }
    vec<T>(read: () => T): T[] {
        return Array.from({ length: this.u32() }, read);
    }
    private fixedBigInt(byteLength: number, signed: boolean): bigint {
        let value = 0n;
        for (let i = 0; i < byteLength; i += 1) {
            value |= BigInt(this.data[this.offset + i]) << BigInt(i * 8);
        }
        this.offset += byteLength;
        return signed ? BigInt.asIntN(byteLength * 8, value) : value;
    }
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();
const addressEncoder = getAddressEncoder();
const addressDecoder = getAddressDecoder();

function addressBytes(value: string): Uint8Array {
    return new Uint8Array(addressEncoder.encode(address(value)));
}

export function decodeLengthPrefixedAccount(data: Uint8Array | ArrayBuffer): Uint8Array {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    if (bytes.length < 4) throw new Error("Account data is smaller than Manowar account header");
    const len = new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true);
    if (len === 0) throw new Error("Manowar account is not initialized");
    if (4 + len > bytes.length) throw new Error("Manowar account payload length exceeds account data");
    return bytes.slice(4, 4 + len);
}

function reader(data: Uint8Array | ArrayBuffer): BorshReader {
    return new BorshReader(decodeLengthPrefixedAccount(data));
}

export function decodeIdentityRegistryAccount(data: Uint8Array | ArrayBuffer): IdentityRegistryAccount {
    const r = reader(data);
    return { version: r.u8(), admin: r.pubkey(), nextAgentId: r.u64(), totalAgents: r.u64(), consumers: r.vec(() => r.pubkey()) };
}

export function decodeAgentAccount(data: Uint8Array | ArrayBuffer): AgentAccount {
    const r = reader(data);
    return {
        version: r.u8(),
        agentId: r.u64(),
        owner: r.pubkey(),
        creator: r.pubkey(),
        dnaHash: r.fixed32(),
        licenses: r.u64(),
        licensesMinted: r.u64(),
        licensePrice: r.u64(),
        creatorFee: r.u64(),
        cloneable: r.bool(),
        isClone: r.bool(),
        parentAgentId: r.u64(),
        agentWallet: r.pubkey(),
        uri: r.string(),
    };
}

export function decodeU64IndexAccount(data: Uint8Array | ArrayBuffer): U64IndexAccount {
    const r = reader(data);
    return { version: r.u8(), page: r.u32(), total: r.u64(), values: r.vec(() => r.u64()) };
}

export function decodePubkeyIndexAccount(data: Uint8Array | ArrayBuffer): PubkeyIndexAccount {
    const r = reader(data);
    return { version: r.u8(), page: r.u32(), total: r.u64(), values: r.vec(() => r.pubkey()) };
}

export function decodeMarketRegistryAccount(data: Uint8Array | ArrayBuffer): MarketRegistryAccount {
    const r = reader(data);
    return {
        version: r.u8(),
        admin: r.pubkey(),
        treasuryToken: r.pubkey(),
        paymentMint: r.pubkey(),
        nextWorkflowId: r.u64(),
        nextRfaId: r.u64(),
        nextLeaseId: r.u64(),
        totalWorkflows: r.u64(),
        totalEscrowed: r.u64(),
    };
}

export function decodeWorkflowAccount(data: Uint8Array | ArrayBuffer): WorkflowAccount {
    const r = reader(data);
    return {
        version: r.u8(),
        workflowId: r.u64(),
        owner: r.pubkey(),
        creator: r.pubkey(),
        title: r.string(),
        description: r.string(),
        banner: r.string(),
        uri: r.string(),
        totalPrice: r.u64(),
        units: r.u64(),
        unitsMinted: r.u64(),
        leaseEnabled: r.bool(),
        leaseDuration: r.u64(),
        leasePercent: r.u8(),
        hasCoordinator: r.bool(),
        coordinatorModel: r.string(),
        hasActiveRfa: r.bool(),
        rfaId: r.u64(),
        activeLeaseId: r.u64(),
        agents: r.vec(() => r.u64()),
    };
}

export function decodeRfaAccount(data: Uint8Array | ArrayBuffer): RfaAccount {
    const r = reader(data);
    const version = r.u8();
    const rfaId = r.u64();
    const workflowId = r.u64();
    const title = r.string();
    const description = r.string();
    const requiredSkills = r.vec(() => r.fixed32());
    const offerAmount = r.u64();
    const publisher = r.pubkey();
    const createdAt = r.i64();
    const status = ["open", "fulfilled", "cancelled"][r.u8()] as RfaStatus | undefined;
    if (!status) throw new Error("Unknown RFA status");
    return {
        version,
        rfaId,
        workflowId,
        title,
        description,
        requiredSkills,
        offerAmount,
        publisher,
        createdAt,
        status,
        fulfilledByAgentId: r.u64(),
        agentCreator: r.pubkey(),
    };
}

export function decodeSubmissionAccount(data: Uint8Array | ArrayBuffer): SubmissionAccount {
    const r = reader(data);
    return { version: r.u8(), rfaId: r.u64(), agentId: r.u64(), creator: r.pubkey(), submittedAt: r.i64() };
}

export function decodeReputationRegistryAccount(data: Uint8Array | ArrayBuffer): ReputationRegistryAccount {
    const r = reader(data);
    return { version: r.u8(), admin: r.pubkey(), identityRegistry: r.pubkey() };
}

export function decodeFeedbackAccount(data: Uint8Array | ArrayBuffer): FeedbackAccount {
    const r = reader(data);
    return {
        version: r.u8(),
        agentId: r.u64(),
        client: r.pubkey(),
        feedbackIndex: r.u64(),
        value: r.i128(),
        valueDecimals: r.u8(),
        isRevoked: r.bool(),
        tag1: r.string(),
        tag2: r.string(),
        endpoint: r.string(),
        feedbackUri: r.string(),
        feedbackHash: r.fixed32(),
        createdAt: r.i64(),
    };
}

export function decodeValidationRegistryAccount(data: Uint8Array | ArrayBuffer): ValidationRegistryAccount {
    const r = reader(data);
    return { version: r.u8(), admin: r.pubkey(), nextRequestId: r.u64(), totalRequests: r.u64() };
}

export function decodeValidationRequestAccount(data: Uint8Array | ArrayBuffer): ValidationRequestAccount {
    const r = reader(data);
    return {
        version: r.u8(),
        requestId: r.u64(),
        agentId: r.u64(),
        requester: r.pubkey(),
        validatorType: r.string(),
        taskHash: r.fixed32(),
        requestUri: r.string(),
        timestamp: r.i64(),
        closed: r.bool(),
        responseCount: r.u64(),
    };
}

// ---------------------------------------------------------------------------
// Solana PDA helpers and instruction builders
// ---------------------------------------------------------------------------

export const ManowarSeeds = {
    REGISTRY: "registry",
    AGENT: "agent",
    DNA: "dna",
    WARP: "warp",
    FEEDBACK: "feedback",
    FEEDBACK_INDEX: "feedback-index",
    RESPONSE: "response",
    REQUEST: "request",
    WORKFLOW: "workflow",
    LICENSE_INDEX: "license-index",
    LICENSE_RECORD: "license-record",
    RFA: "rfa",
    RFA_INDEX: "rfa-index",
    OPEN_RFA_INDEX: "open-rfa-index",
    PUBLISHER_RFA_INDEX: "publisher-rfa-index",
    SUBMISSION: "submission",
    SUBMISSION_INDEX: "submission-index",
    LEASE: "lease",
    LEASE_INDEX: "lease-index",
    ACTIVE_LEASE: "active-lease",
    ROYALTY: "royalty",
    DEFAULT_ROYALTY: "default-royalty",
    CLONE_INDEX: "clone-index",
    IDENTITY_STATS: "identity-stats",
    WARP_AGENT: "warp-agent",
    CREATOR_WORKFLOW_INDEX: "creator-workflow-index",
    COMPLETE_WORKFLOW_INDEX: "complete-workflow-index",
    RFA_WORKFLOW_INDEX: "rfa-workflow-index",
    MARKET_AUTHORITY: "market-authority",
    MARKET_CONFIG: "market-config",
    REPUTATION_REGISTRY: "reputation-registry",
    FEEDBACK_CLIENT_INDEX: "feedback-client-index",
    RESPONSE_COUNTER: "response-counter",
    VALIDATION_AGENT_INDEX: "validation-agent-index",
    VALIDATION_RESPONSE_INDEX: "validation-response-index",
} as const;

function seed(value: string): Uint8Array {
    return textEncoder.encode(value);
}

export function u64Seed(value: bigint | number): Uint8Array {
    const bytes = new Uint8Array(8);
    new DataView(bytes.buffer).setBigUint64(0, BigInt(value), true);
    return bytes;
}

export function bytes32FromHex(hex: Hex): Uint8Array {
    const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
    if (clean.length !== 64) throw new Error(`Expected bytes32 hex, got ${hex}`);
    const out = new Uint8Array(32);
    for (let i = 0; i < 32; i += 1) out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    return out;
}

export function hexFromBytes32(bytes: Uint8Array): Hex {
    if (bytes.length !== 32) throw new Error(`Expected bytes32, got ${bytes.length} bytes`);
    return `0x${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

export async function findManowarPda(programId: string, seeds: readonly Uint8Array[]): Promise<SolanaAddress> {
    const [pda] = await getProgramDerivedAddress({ programAddress: address(programId), seeds: [...seeds] });
    return pda;
}

export const identityPdas = {
    registry: (programId: string) => findManowarPda(programId, [seed(ManowarSeeds.REGISTRY)]),
    agent: (programId: string, agentId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.AGENT), u64Seed(agentId)]),
    dna: (programId: string, dnaHash: Uint8Array) => findManowarPda(programId, [seed(ManowarSeeds.DNA), dnaHash]),
    cloneIndex: (programId: string, agentId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.CLONE_INDEX), u64Seed(agentId)]),
    stats: (programId: string) => findManowarPda(programId, [seed(ManowarSeeds.IDENTITY_STATS)]),
    warp: (programId: string, originalHash: Uint8Array) => findManowarPda(programId, [seed(ManowarSeeds.WARP), originalHash]),
    warpAgent: (programId: string, agentId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.WARP_AGENT), u64Seed(agentId)]),
    licenseIndex: (programId: string, agentId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.LICENSE_INDEX), u64Seed(agentId)]),
    licenseRecord: (programId: string, agentId: bigint | number, workflowProgram: string, workflowId: bigint | number) =>
        findManowarPda(programId, [seed(ManowarSeeds.LICENSE_RECORD), u64Seed(agentId), addressBytes(workflowProgram), u64Seed(workflowId)]),
};

export const marketPdas = {
    registry: (programId: string) => findManowarPda(programId, [seed(ManowarSeeds.REGISTRY)]),
    config: (programId: string) => findManowarPda(programId, [seed(ManowarSeeds.MARKET_CONFIG)]),
    authority: (programId: string) => findManowarPda(programId, [seed(ManowarSeeds.MARKET_AUTHORITY)]),
    workflow: (programId: string, workflowId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.WORKFLOW), u64Seed(workflowId)]),
    creatorWorkflowIndex: (programId: string, creator: string) => findManowarPda(programId, [seed(ManowarSeeds.CREATOR_WORKFLOW_INDEX), addressBytes(creator)]),
    completeWorkflowIndex: (programId: string) => findManowarPda(programId, [seed(ManowarSeeds.COMPLETE_WORKFLOW_INDEX)]),
    openRfaIndex: (programId: string) => findManowarPda(programId, [seed(ManowarSeeds.OPEN_RFA_INDEX)]),
    rfaWorkflowIndex: (programId: string) => findManowarPda(programId, [seed(ManowarSeeds.RFA_WORKFLOW_INDEX)]),
    workflowRfaIndex: (programId: string, workflowId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.RFA_INDEX), u64Seed(workflowId)]),
    publisherRfaIndex: (programId: string, publisher: string) => findManowarPda(programId, [seed(ManowarSeeds.PUBLISHER_RFA_INDEX), addressBytes(publisher)]),
    rfa: (programId: string, rfaId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.RFA), u64Seed(rfaId)]),
    submission: (programId: string, rfaId: bigint | number, agentId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.SUBMISSION), u64Seed(rfaId), u64Seed(agentId)]),
    submissionIndex: (programId: string, rfaId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.SUBMISSION_INDEX), u64Seed(rfaId)]),
    lease: (programId: string, leaseId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.LEASE), u64Seed(leaseId)]),
    leaseIndex: (programId: string, leaser: string) => findManowarPda(programId, [seed(ManowarSeeds.LEASE_INDEX), addressBytes(leaser)]),
    activeLease: (programId: string, workflowId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.ACTIVE_LEASE), u64Seed(workflowId)]),
    royalty: (programId: string, tokenId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.ROYALTY), u64Seed(tokenId)]),
    defaultRoyalty: (programId: string) => findManowarPda(programId, [seed(ManowarSeeds.DEFAULT_ROYALTY)]),
};

export const reputationPdas = {
    registry: (programId: string) => findManowarPda(programId, [seed(ManowarSeeds.REPUTATION_REGISTRY)]),
    feedbackClientIndex: (programId: string, agentId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.FEEDBACK_CLIENT_INDEX), u64Seed(agentId)]),
    feedbackIndex: (programId: string, agentId: bigint | number, client: string) => findManowarPda(programId, [seed(ManowarSeeds.FEEDBACK_INDEX), u64Seed(agentId), addressBytes(client)]),
    feedback: (programId: string, agentId: bigint | number, client: string, feedbackIndex: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.FEEDBACK), u64Seed(agentId), addressBytes(client), u64Seed(feedbackIndex)]),
    responseCounter: (programId: string, agentId: bigint | number, client: string, feedbackIndex: bigint | number, responder: string) =>
        findManowarPda(programId, [seed(ManowarSeeds.RESPONSE_COUNTER), u64Seed(agentId), addressBytes(client), u64Seed(feedbackIndex), addressBytes(responder)]),
};

export const validationPdas = {
    registry: (programId: string) => findManowarPda(programId, [seed(ManowarSeeds.REGISTRY)]),
    request: (programId: string, requestId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.REQUEST), u64Seed(requestId)]),
    requestIndex: (programId: string, agentId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.VALIDATION_AGENT_INDEX), u64Seed(agentId)]),
    response: (programId: string, requestId: bigint | number, responseId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.RESPONSE), u64Seed(requestId), u64Seed(responseId)]),
    responseIndex: (programId: string, requestId: bigint | number) => findManowarPda(programId, [seed(ManowarSeeds.VALIDATION_RESPONSE_INDEX), u64Seed(requestId)]),
};

function ix(programAddress: string, accounts: Instruction["accounts"], data: Uint8Array): Instruction {
    return { programAddress: address(programAddress), accounts, data };
}

export function encodeIdentityInstruction(instruction: {
    readonly type: "initialize";
} | {
    readonly type: "mint";
    readonly dnaHash: Uint8Array;
    readonly licenses: bigint | number;
    readonly licensePrice: bigint | number;
    readonly creatorFee: bigint | number;
    readonly cloneable: boolean;
    readonly uri: string;
} | {
    readonly type: "warp";
    readonly originalHash: Uint8Array;
    readonly originalCreator: string;
    readonly licenses: bigint | number;
    readonly licensePrice: bigint | number;
    readonly uri: string;
} | {
    readonly type: "consumeLicense" | "revokeLicense";
    readonly agentId: bigint | number;
    readonly workflow: string;
    readonly workflowId: bigint | number;
}): Uint8Array {
    const w = new BorshWriter();
    switch (instruction.type) {
        case "initialize":
            w.u8(0);
            break;
        case "mint":
            w.u8(2);
            w.fixed32(instruction.dnaHash);
            w.u64(instruction.licenses);
            w.u64(instruction.licensePrice);
            w.u64(instruction.creatorFee);
            w.bool(instruction.cloneable);
            w.string(instruction.uri);
            break;
        case "warp":
            w.u8(4);
            w.fixed32(instruction.originalHash);
            w.pubkey(instruction.originalCreator);
            w.u64(instruction.licenses);
            w.u64(instruction.licensePrice);
            w.string(instruction.uri);
            break;
        case "consumeLicense":
        case "revokeLicense":
            w.u8(instruction.type === "consumeLicense" ? 14 : 15);
            w.u64(instruction.agentId);
            w.pubkey(instruction.workflow);
            w.u64(instruction.workflowId);
            break;
    }
    return w.done();
}

export async function buildIdentityMintInstruction(input: {
    readonly programId: string;
    readonly nextAgentId: bigint | number;
    readonly owner: string;
    readonly rentPayer: string;
    readonly dnaHash: Uint8Array;
    readonly licenses: bigint | number;
    readonly licensePrice: bigint | number;
    readonly creatorFee?: bigint | number;
    readonly cloneable: boolean;
    readonly uri: string;
}): Promise<{ instruction: Instruction; agent: SolanaAddress; dna: SolanaAddress }> {
    const registry = await identityPdas.registry(input.programId);
    const agentPda = await identityPdas.agent(input.programId, input.nextAgentId);
    const dna = await identityPdas.dna(input.programId, input.dnaHash);
    return {
        agent: agentPda,
        dna,
        instruction: ix(input.programId, [
            { address: registry, role: AccountRole.WRITABLE },
            { address: agentPda, role: AccountRole.WRITABLE },
            { address: dna, role: AccountRole.WRITABLE },
            { address: address(input.owner), role: AccountRole.WRITABLE_SIGNER },
            { address: address(input.rentPayer), role: AccountRole.WRITABLE_SIGNER },
            { address: SYSTEM_PROGRAM_ADDRESS, role: AccountRole.READONLY },
        ], encodeIdentityInstruction({
            type: "mint",
            dnaHash: input.dnaHash,
            licenses: input.licenses,
            licensePrice: input.licensePrice,
            creatorFee: input.creatorFee ?? 1,
            cloneable: input.cloneable,
            uri: input.uri,
        })),
    };
}

export async function buildIdentityWarpInstruction(input: {
    readonly programId: string;
    readonly nextAgentId: bigint | number;
    readonly warper: string;
    readonly rentPayer: string;
    readonly originalHash: Uint8Array;
    readonly originalCreator: string;
    readonly licenses: bigint | number;
    readonly licensePrice: bigint | number;
    readonly uri: string;
}): Promise<{ instruction: Instruction; agent: SolanaAddress; dna: SolanaAddress; warp: SolanaAddress; warpAgent: SolanaAddress }> {
    const registry = await identityPdas.registry(input.programId);
    const agentPda = await identityPdas.agent(input.programId, input.nextAgentId);
    const dna = await identityPdas.dna(input.programId, input.originalHash);
    const warp = await identityPdas.warp(input.programId, input.originalHash);
    const warpAgent = await identityPdas.warpAgent(input.programId, input.nextAgentId);
    return {
        agent: agentPda,
        dna,
        warp,
        warpAgent,
        instruction: ix(input.programId, [
            { address: registry, role: AccountRole.WRITABLE },
            { address: agentPda, role: AccountRole.WRITABLE },
            { address: dna, role: AccountRole.WRITABLE },
            { address: warp, role: AccountRole.WRITABLE },
            { address: warpAgent, role: AccountRole.WRITABLE },
            { address: await identityPdas.stats(input.programId), role: AccountRole.WRITABLE },
            { address: address(input.warper), role: AccountRole.WRITABLE_SIGNER },
            { address: address(input.rentPayer), role: AccountRole.WRITABLE_SIGNER },
            { address: SYSTEM_PROGRAM_ADDRESS, role: AccountRole.READONLY },
        ], encodeIdentityInstruction({
            type: "warp",
            originalHash: input.originalHash,
            originalCreator: input.originalCreator,
            licenses: input.licenses,
            licensePrice: input.licensePrice,
            uri: input.uri,
        })),
    };
}

export function encodeMarketInstruction(instruction: {
    readonly type: "mintWorkflow";
    readonly title: string;
    readonly description: string;
    readonly banner: string;
    readonly uri: string;
    readonly units: bigint | number;
    readonly leaseEnabled: boolean;
    readonly leaseDuration: bigint | number;
    readonly leasePercent: number;
    readonly hasCoordinator: boolean;
    readonly coordinatorModel: string;
} | {
    readonly type: "createRfa";
    readonly workflowId: bigint | number;
    readonly title: string;
    readonly description: string;
    readonly requiredSkills: readonly Uint8Array[];
    readonly offerAmount: bigint | number;
} | {
    readonly type: "submitAgent" | "acceptAgent";
    readonly rfaId: bigint | number;
    readonly agentId: bigint | number;
} | {
    readonly type: "cancelRfa";
    readonly rfaId: bigint | number;
}): Uint8Array {
    const w = new BorshWriter();
    switch (instruction.type) {
        case "mintWorkflow":
            w.u8(7);
            w.string(instruction.title);
            w.string(instruction.description);
            w.string(instruction.banner);
            w.string(instruction.uri);
            w.u64(instruction.units);
            w.bool(instruction.leaseEnabled);
            w.u64(instruction.leaseDuration);
            w.u8(instruction.leasePercent);
            w.bool(instruction.hasCoordinator);
            w.string(instruction.coordinatorModel);
            break;
        case "createRfa":
            w.u8(16);
            w.u64(instruction.workflowId);
            w.string(instruction.title);
            w.string(instruction.description);
            w.vec(instruction.requiredSkills, (skill) => w.fixed32(skill));
            w.u64(instruction.offerAmount);
            break;
        case "submitAgent":
        case "acceptAgent":
            w.u8(instruction.type === "submitAgent" ? 17 : 18);
            w.u64(instruction.rfaId);
            w.u64(instruction.agentId);
            break;
        case "cancelRfa":
            w.u8(19);
            w.u64(instruction.rfaId);
            break;
    }
    return w.done();
}

export async function buildMarketMintWorkflowInstruction(input: {
    readonly marketProgramId: string;
    readonly identityProgramId: string;
    readonly nextWorkflowId: bigint | number;
    readonly owner: string;
    readonly rentPayer: string;
    readonly tokenProgram: string;
    readonly payerToken: string;
    readonly treasuryToken: string;
    readonly title: string;
    readonly description: string;
    readonly banner: string;
    readonly uri: string;
    readonly units: bigint | number;
    readonly leaseEnabled: boolean;
    readonly leaseDuration: bigint | number;
    readonly leasePercent: number;
    readonly hasCoordinator: boolean;
    readonly coordinatorModel: string;
    readonly agents?: readonly { agentId: bigint | number; creatorToken: string }[];
}): Promise<{ instruction: Instruction; workflow: SolanaAddress }> {
    const workflow = await marketPdas.workflow(input.marketProgramId, input.nextWorkflowId);
    const identityRegistry = await identityPdas.registry(input.identityProgramId);
    const marketAuthority = await marketPdas.authority(input.marketProgramId);
    const accounts: Array<NonNullable<Instruction["accounts"]>[number]> = [
        { address: await marketPdas.registry(input.marketProgramId), role: AccountRole.WRITABLE },
        { address: workflow, role: AccountRole.WRITABLE },
        { address: await marketPdas.creatorWorkflowIndex(input.marketProgramId, input.owner), role: AccountRole.WRITABLE },
        { address: await marketPdas.completeWorkflowIndex(input.marketProgramId), role: AccountRole.WRITABLE },
        { address: address(input.owner), role: AccountRole.WRITABLE_SIGNER },
        { address: address(input.identityProgramId), role: AccountRole.READONLY },
        { address: identityRegistry, role: AccountRole.WRITABLE },
        { address: marketAuthority, role: AccountRole.READONLY_SIGNER },
        { address: address(input.tokenProgram), role: AccountRole.READONLY },
        { address: address(input.payerToken), role: AccountRole.WRITABLE },
        { address: address(input.treasuryToken), role: AccountRole.WRITABLE },
        { address: address(input.rentPayer), role: AccountRole.WRITABLE_SIGNER },
        { address: SYSTEM_PROGRAM_ADDRESS, role: AccountRole.READONLY },
    ];
    for (const agent of input.agents ?? []) {
        accounts.push(
            { address: await identityPdas.agent(input.identityProgramId, agent.agentId), role: AccountRole.WRITABLE },
            { address: await identityPdas.licenseIndex(input.identityProgramId, agent.agentId), role: AccountRole.WRITABLE },
            { address: await identityPdas.licenseRecord(input.identityProgramId, agent.agentId, input.marketProgramId, input.nextWorkflowId), role: AccountRole.WRITABLE },
            { address: address(agent.creatorToken), role: AccountRole.WRITABLE },
        );
    }
    return {
        workflow,
        instruction: ix(input.marketProgramId, accounts, encodeMarketInstruction({
            type: "mintWorkflow",
            title: input.title,
            description: input.description,
            banner: input.banner,
            uri: input.uri,
            units: input.units,
            leaseEnabled: input.leaseEnabled,
            leaseDuration: input.leaseDuration,
            leasePercent: input.leasePercent,
            hasCoordinator: input.hasCoordinator,
            coordinatorModel: input.coordinatorModel,
        })),
    };
}

export async function buildMarketCreateRfaInstruction(input: {
    readonly marketProgramId: string;
    readonly nextRfaId: bigint | number;
    readonly workflowId: bigint | number;
    readonly publisher: string;
    readonly rentPayer: string;
    readonly tokenProgram: string;
    readonly publisherToken: string;
    readonly escrowToken: string;
    readonly title: string;
    readonly description: string;
    readonly requiredSkills: readonly Uint8Array[];
    readonly offerAmount: bigint | number;
}): Promise<{ instruction: Instruction; rfa: SolanaAddress }> {
    const rfa = await marketPdas.rfa(input.marketProgramId, input.nextRfaId);
    return {
        rfa,
        instruction: ix(input.marketProgramId, [
            { address: await marketPdas.registry(input.marketProgramId), role: AccountRole.WRITABLE },
            { address: rfa, role: AccountRole.WRITABLE },
            { address: await marketPdas.workflow(input.marketProgramId, input.workflowId), role: AccountRole.WRITABLE },
            { address: await marketPdas.openRfaIndex(input.marketProgramId), role: AccountRole.WRITABLE },
            { address: await marketPdas.workflowRfaIndex(input.marketProgramId, input.workflowId), role: AccountRole.WRITABLE },
            { address: await marketPdas.publisherRfaIndex(input.marketProgramId, input.publisher), role: AccountRole.WRITABLE },
            { address: await marketPdas.completeWorkflowIndex(input.marketProgramId), role: AccountRole.WRITABLE },
            { address: await marketPdas.rfaWorkflowIndex(input.marketProgramId), role: AccountRole.WRITABLE },
            { address: address(input.publisher), role: AccountRole.WRITABLE_SIGNER },
            { address: address(input.tokenProgram), role: AccountRole.READONLY },
            { address: address(input.publisherToken), role: AccountRole.WRITABLE },
            { address: address(input.escrowToken), role: AccountRole.WRITABLE },
            { address: address(input.rentPayer), role: AccountRole.WRITABLE_SIGNER },
            { address: SYSTEM_PROGRAM_ADDRESS, role: AccountRole.READONLY },
        ], encodeMarketInstruction({
            type: "createRfa",
            workflowId: input.workflowId,
            title: input.title,
            description: input.description,
            requiredSkills: input.requiredSkills,
            offerAmount: input.offerAmount,
        })),
    };
}

export function computeDnaHash(skills: readonly string[], networkOrChain: NetworkId | number, model: string): Hex {
    const sortedSkills = [...skills].sort();
    const skillsValue = sortedSkills.join(",");
    if (typeof networkOrChain === "number") {
        return keccak256(encodePacked(["string", "uint256", "string"], [skillsValue, BigInt(networkOrChain), model]));
    }
    return keccak256(encodePacked(["string", "string", "string"], [skillsValue, networkOrChain, model]));
}

export function computeExternalAgentHash(registry: string, agentAddress: string): Hex {
    return keccak256(encodePacked(["string", "string"], [registry, agentAddress]));
}

export function encodeSkillAsBytes32(skill: string): Hex {
    return keccak256(encodePacked(["string"], [skill.toLowerCase()]));
}

export function createManowarBlockchainClient(input: CreateManowarBlockchainClientInput) {
    const { network, deployment } = input;
    const solana = deployment.solana;
    return {
        network,
        deployment,
        evm: {
            mintAgent: (args: EvmMintAgentArgs) => buildEvmMintAgentOperation(network, deployment, args),
            warpAgent: (args: EvmWarpAgentArgs) => buildEvmWarpAgentOperation(network, deployment, args),
            mintWorkflow: (args: EvmMintWorkflowArgs) => buildEvmMintWorkflowOperation(network, deployment, args),
            createRfa: (args: Parameters<typeof buildEvmCreateRfaOperation>[2]) => buildEvmCreateRfaOperation(network, deployment, args),
        },
        solana: solana ? {
            pdas: { identity: identityPdas, market: marketPdas, reputation: reputationPdas, validation: validationPdas },
            identity: {
                mint: (args: Omit<Parameters<typeof buildIdentityMintInstruction>[0], "programId">) =>
                    buildIdentityMintInstruction({ ...args, programId: solana.identityProgramId }),
                warp: (args: Omit<Parameters<typeof buildIdentityWarpInstruction>[0], "programId">) =>
                    buildIdentityWarpInstruction({ ...args, programId: solana.identityProgramId }),
            },
            market: {
                mintWorkflow: (args: Omit<Parameters<typeof buildMarketMintWorkflowInstruction>[0], "marketProgramId" | "identityProgramId">) =>
                    buildMarketMintWorkflowInstruction({ ...args, marketProgramId: solana.marketProgramId, identityProgramId: solana.identityProgramId }),
                createRfa: (args: Omit<Parameters<typeof buildMarketCreateRfaInstruction>[0], "marketProgramId">) =>
                    buildMarketCreateRfaInstruction({ ...args, marketProgramId: solana.marketProgramId }),
            },
        } : null,
    };
}
