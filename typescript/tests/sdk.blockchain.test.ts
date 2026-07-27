import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { AccountRole, getAddressDecoder, getAddressEncoder } from "@solana/kit";
import { encodeFunctionData, encodePacked, keccak256 } from "viem";

import {
    AgentFactoryABI,
    buildEvmMintAgentOperation,
    buildIdentityMintInstruction,
    buildMarketMintWorkflowInstruction,
    computeDnaHash,
    decodeLengthPrefixedAccount,
    decodeU64IndexAccount,
    encodeIdentityInstruction,
    encodeMarketInstruction,
    identityPdas,
    type ManowarDeploymentConfig,
} from "../src/blockchain/index.ts";

const NETWORK = "eip155:43113";
const SOLANA_NETWORK = "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1";
const EVM_AGENT_FACTORY = "0x0000000000000000000000000000000000000001";
const SOLANA_IDENTITY = "AoaWgzq4tRrTbmWKmnC5VhpszqjFqEYuEeLQSGx8K6DY";
const SOLANA_MARKET = "7B3dAgwdmWK3YnobSPYP5fPYNp7x8btNs5GMCD498uo8";
const SOLANA_REPUTATION = "35UrJCxmsyqPLcFNVHqsM8UZZjx6UQYNBS5ChrvUfLPR";
const SOLANA_VALIDATION = "GQHB7DDt2558Tncx3hHtw8w9fi2xZhvXQ5nGmgyGaL2H";
const OWNER = "BniJcwdcj2hXHmajEAbvdJLVCP8Ga2NT84kkyPR4RFPT";
const RENT_PAYER = "139ckThCRxYDDFXgfRjH4TCiaTJETbb1UMLwACvWJ1fq";
const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TREASURY_TOKEN = "6FwHfKp5KkhVZMjwAaSPJYxPt39KryFDhLNS44UejFcr";
const PAYER_TOKEN = "7j9mGk9gcsY9j1nhfpS6E9J7zpUSCVhG1ZH89BQWZrti";

function lengthPrefixed(payload: Uint8Array): Uint8Array {
    const out = new Uint8Array(4 + payload.length);
    new DataView(out.buffer).setUint32(0, payload.length, true);
    out.set(payload, 4);
    return out;
}

function u8(value: number): Uint8Array {
    return Uint8Array.of(value);
}

function u32(value: number): Uint8Array {
    const out = new Uint8Array(4);
    new DataView(out.buffer).setUint32(0, value, true);
    return out;
}

function u64(value: bigint | number): Uint8Array {
    const out = new Uint8Array(8);
    new DataView(out.buffer).setBigUint64(0, BigInt(value), true);
    return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
    const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let offset = 0;
    for (const part of parts) {
        out.set(part, offset);
        offset += part.length;
    }
    return out;
}

function u64IndexPayload(values: readonly bigint[]): Uint8Array {
    return concat(
        u8(1),
        u32(0),
        u64(values.length),
        u32(values.length),
        ...values.map(u64),
    );
}

test("blockchain subpath exports EVM builders that preserve Solidity calldata", () => {
    const deployment: ManowarDeploymentConfig = {
        network: NETWORK,
        evm: { contracts: { AgentFactory: EVM_AGENT_FACTORY } },
    };
    const args = {
        dnaHash: "0x1111111111111111111111111111111111111111111111111111111111111111" as const,
        licenses: 10n,
        licensePrice: 250_000n,
        creatorFee: 2n,
        cloneable: true,
        agentCardUri: "ipfs://agent",
    };

    const op = buildEvmMintAgentOperation(NETWORK, deployment, args);
    assert.equal(op.kind, "evm");
    assert.equal(op.to, EVM_AGENT_FACTORY);
    assert.equal(op.functionName, "mintAgent");
    assert.equal(op.data, encodeFunctionData({
        abi: AgentFactoryABI,
        functionName: "mintAgent",
        args: [args.dnaHash, args.licenses, args.licensePrice, args.creatorFee, args.cloneable, args.agentCardUri],
    }));
});

test("computeDnaHash preserves EVM uint256 chainId semantics", () => {
    const expected = keccak256(encodePacked(
        ["string", "uint256", "string"],
        ["a,b", 43113n, "gpt-5"],
    ));
    assert.equal(computeDnaHash(["b", "a"], 43113, "gpt-5"), expected);
});

test("computeDnaHash supports network identifiers without changing EVM semantics", () => {
    const expected = keccak256(encodePacked(
        ["string", "string", "string"],
        ["a,b", SOLANA_NETWORK, "gpt-5"],
    ));
    assert.equal(computeDnaHash(["b", "a"], SOLANA_NETWORK, "gpt-5"), expected);
});

test("Solana instruction encoders use the deployed Rust enum discriminants", async () => {
    assert.equal(encodeIdentityInstruction({
        type: "mint",
        dnaHash: new Uint8Array(32).fill(1),
        licenses: 10n,
        licensePrice: 100n,
        creatorFee: 1n,
        cloneable: true,
        uri: "ipfs://agent",
    })[0], 2);

    assert.equal(encodeIdentityInstruction({
        type: "warp",
        originalHash: new Uint8Array(32).fill(2),
        originalCreator: OWNER,
        licenses: 1n,
        licensePrice: 100n,
        uri: "ipfs://warp",
    })[0], 4);

    assert.equal(encodeMarketInstruction({
        type: "mintWorkflow",
        title: "Workflow",
        description: "desc",
        banner: "ipfs://banner",
        uri: "ipfs://workflow",
        units: 1n,
        leaseEnabled: false,
        leaseDuration: 0n,
        leasePercent: 0,
        hasCoordinator: false,
        coordinatorModel: "",
    })[0], 7);

    assert.equal(encodeMarketInstruction({
        type: "createRfa",
        workflowId: 1n,
        title: "Need agent",
        description: "desc",
        requiredSkills: [new Uint8Array(32).fill(3)],
        offerAmount: 500_000n,
    })[0], 16);

    const mint = await buildIdentityMintInstruction({
        programId: SOLANA_IDENTITY,
        nextAgentId: 1n,
        owner: OWNER,
        rentPayer: RENT_PAYER,
        dnaHash: new Uint8Array(32).fill(4),
        licenses: 0n,
        licensePrice: 100_000n,
        cloneable: false,
        uri: "ipfs://agent",
    });
    assert.equal(mint.instruction.accounts?.at(3)?.role, AccountRole.WRITABLE_SIGNER);
    assert.equal(mint.instruction.accounts?.at(4)?.role, AccountRole.WRITABLE_SIGNER);
    assert.equal(mint.instruction.accounts?.at(4)?.address, RENT_PAYER);
});

test("Solana workflow builder emits canonical account roles for market mint", async () => {
    const op = await buildMarketMintWorkflowInstruction({
        marketProgramId: SOLANA_MARKET,
        identityProgramId: SOLANA_IDENTITY,
        nextWorkflowId: 1n,
        owner: OWNER,
        rentPayer: RENT_PAYER,
        tokenProgram: TOKEN,
        payerToken: PAYER_TOKEN,
        treasuryToken: TREASURY_TOKEN,
        title: "Workflow",
        description: "desc",
        banner: "ipfs://banner",
        uri: "ipfs://workflow",
        units: 1n,
        leaseEnabled: false,
        leaseDuration: 0n,
        leasePercent: 0,
        hasCoordinator: false,
        coordinatorModel: "",
    });

    assert.equal(op.instruction.programAddress, SOLANA_MARKET);
    assert.equal(op.instruction.accounts?.at(4)?.role, AccountRole.WRITABLE_SIGNER);
    assert.equal(op.instruction.accounts?.at(7)?.role, AccountRole.READONLY_SIGNER);
    assert.equal(op.instruction.accounts?.at(11)?.address, RENT_PAYER);
    assert.equal(op.instruction.accounts?.at(11)?.role, AccountRole.WRITABLE_SIGNER);
    assert.equal(op.instruction.data[0], 7);
});

test("PDA helpers are deterministic and seed-compatible", async () => {
    const first = await identityPdas.agent(SOLANA_IDENTITY, 42n);
    const second = await identityPdas.agent(SOLANA_IDENTITY, 42n);
    const third = await identityPdas.agent(SOLANA_IDENTITY, 43n);
    assert.equal(first, second);
    assert.notEqual(first, third);

    const addressBytes = getAddressEncoder().encode(first);
    assert.equal(getAddressDecoder().decode(addressBytes), first);
});

test("Manowar length-prefixed account decoder round-trips index payloads", () => {
    const account = lengthPrefixed(u64IndexPayload([7n, 8n]));
    assert.deepEqual(decodeLengthPrefixedAccount(account), u64IndexPayload([7n, 8n]));

    const decoded = decodeU64IndexAccount(account);
    assert.equal(decoded.version, 1);
    assert.equal(decoded.page, 0);
    assert.equal(decoded.total, 2n);
    assert.deepEqual(decoded.values, [7n, 8n]);
});

test("SDK SVM resource keeps only the generic fee-payer relay surface", async () => {
    const [svmSource, typeSource] = await Promise.all([
        readFile(new URL("../src/resources/svm.ts", import.meta.url), "utf-8"),
        readFile(new URL("../src/types/index.ts", import.meta.url), "utf-8"),
    ]);
    const source = `${svmSource}\n${typeSource}`;

    assert.doesNotMatch(source, /\/api\/svm\/account/);
    assert.doesNotMatch(source, /\/api\/svm\/approve/);
    assert.doesNotMatch(source, /SvmCreateAccount/);
    assert.doesNotMatch(source, /SvmApprove/);
    assert.match(source, /\/api\/svm\/fee-payer/);
    assert.match(source, /\/api\/svm\/relay/);
});

test("blockchain module is transport and client agnostic", async () => {
    const source = await readFile(new URL("../src/blockchain/index.ts", import.meta.url), "utf-8");
    assert.doesNotMatch(source, /thirdweb/i);
    assert.doesNotMatch(source, /wagmi/i);
    assert.doesNotMatch(source, /ethers/i);
    assert.doesNotMatch(source, /@swig-wallet/i);
    assert.doesNotMatch(source, /sdk\.svm|\/api\/svm|feePayer|relay/);
    assert.doesNotMatch(source, /window|localStorage|sessionStorage|import\.meta\.env/);
});

test("OpenAPI and Rust blockchain specs are present and version-synced", async () => {
    const [shared, rust] = await Promise.all([
        readFile(new URL("../../shared/specs/blockchain.openapi.yaml", import.meta.url), "utf-8"),
        readFile(new URL("../../rust/blockchain/spec.yaml", import.meta.url), "utf-8"),
    ]);
    assert.equal(shared, rust);
    assert.match(shared, /title: Compose Blockchain/);
    assert.match(shared, /operationId: evm_mint_agent_build/);
    assert.match(shared, /operationId: solana_identity_mint_build/);
    assert.match(shared, /operationId: solana_market_mint_workflow_build/);
});

test("Solana program IDs used in tests remain valid base58 addresses", () => {
    for (const programId of [SOLANA_IDENTITY, SOLANA_MARKET, SOLANA_REPUTATION, SOLANA_VALIDATION]) {
        assert.equal(getAddressDecoder().decode(getAddressEncoder().encode(programId)), programId);
    }
});
