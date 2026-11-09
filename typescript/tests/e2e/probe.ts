/**
 * Brackish arc probe CLI (S8.1/S8.4).
 *
 * Human-authored paid probe turn: blind dial -> 402 PaymentRequired ->
 * sign with TESTER_PRIVATE_KEY (scheme-restricted wallet) -> PAYMENT-SIGNATURE
 * retry -> SSE capture. Every raw SSE frame is appended to a JSONL log;
 * the final line is a summary record.
 *
 * The message text is ALWAYS supplied by the human operator via --message.
 *
 * Usage:
 *   npx tsx tests/e2e/probe.ts --run brackish01 --scheme exact --message "..."
 *   npx tsx tests/e2e/probe.ts --run brackish12 --scheme batch-settlement --message "..."
 *   npx tsx tests/e2e/probe.ts --run brackish19 --scheme upto --message "..."
 *
 * Env (falls back to ../../../api/.env):
 *   COMPOSE_API_URL (default https://api.compose.market)
 *   TESTER_PRIVATE_KEY, ARC_TESTNET_RPC
 *   PROBE_AGENT (default Solanooo wallet)
 *   PROBE_THREAD_ID (default brackish-arc-1; keep stable for the whole arc)
 *   PROBE_MAX_AMOUNT_WEI (default 2_000_000 = 2 USDC atomic)
 */
import { mkdirSync, appendFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";

import {
    createPrivateKeyX402EvmWallet,
    encodePaymentPayload,
    type PaymentRequired,
} from "@compose-market/sdk";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../../../..");
loadEnv({ path: resolve(repoRoot, "api/.env") });
loadEnv();

type Scheme = "exact" | "batch-settlement" | "upto";

function arg(name: string): string {
    const index = process.argv.indexOf(`--${name}`);
    if (index === -1 || index + 1 >= process.argv.length) {
        throw new Error(`missing required --${name}`);
    }
    return process.argv[index + 1];
}

function optArg(name: string): string | undefined {
    const index = process.argv.indexOf(`--${name}`);
    if (index === -1 || index + 1 >= process.argv.length) return undefined;
    return process.argv[index + 1];
}

function env(name: string, fallback?: string): string {
    const value = process.env[name];
    if (value && value.trim()) return value.trim();
    if (fallback !== undefined) return fallback;
    throw new Error(`missing env ${name}`);
}

function b64dec(v: string): string {
    const norm = v.replace(/-/g, "+").replace(/_/g, "/");
    const pad = norm.length % 4 === 0 ? "" : "=".repeat(4 - (norm.length % 4));
    return Buffer.from(norm + pad, "base64").toString("utf-8");
}

async function main(): Promise<void> {
    const runId = arg("run");
    const scheme = arg("scheme") as Scheme;
    const message = arg("message");
    const planApproval = optArg("plan-approval");
    const connectorDecision = optArg("connector-decision");
    if (!["exact", "batch-settlement", "upto"].includes(scheme)) {
        throw new Error(`unknown scheme ${scheme}`);
    }
    const rootRunId = `${runId}-${Math.floor(Date.now() / 1000)}`;

    const apiBase = env("COMPOSE_API_URL", "https://api.compose.market");
    const agent = env("PROBE_AGENT", "0x4416A5e823aEd4115D3a4Ec90106Ac773dA21Fa6");
    const threadId = env("PROBE_THREAD_ID", "brackish-arc-1");
    // Must equal the server's advertised envelope amount (api default 1000000
    // atomic USDC); the server builds its verification requirement from the
    // client max header and fails closed if it diverges from accepted.amount.
    const maxAmountWei = env("PROBE_MAX_AMOUNT_WEI", "1000000");
    const network = "eip155:5042002";

    const channelSalt = optArg("salt") ?? process.env.PROBE_CHANNEL_SALT;
    const payerKey = process.env.TESTER_PRIVATE_KEY?.trim() || process.env.TEST_PAYER_KEY?.trim();
    if (!payerKey) {
        throw new Error("missing env TESTER_PRIVATE_KEY");
    }
    const wallet = createPrivateKeyX402EvmWallet({
        privateKey: payerKey,
        rpcUrl: env("ARC_TESTNET_RPC"),
        schemes: [scheme],
        spendControls: false,
        ...(channelSalt ? { channelSalt: channelSalt as `0x${string}` } : {}),
    });
    const userAddress = wallet.address;

    const logDir = resolve(repoRoot, "probes/logs");
    mkdirSync(logDir, { recursive: true });
    const logPath = resolve(logDir, `${runId}.jsonl`);
    const log = (record: Record<string, unknown>): void => {
        appendFileSync(logPath, `${JSON.stringify({ ts: new Date().toISOString(), runId, ...record })}\n`);
    };

    log({ type: "probe.start", agent, userAddress, network, scheme, threadId, maxAmountWei, rootRunId, message });
    console.log(`[probe ${runId}] agent=${agent} payer=${userAddress} scheme=${scheme} rootRunId=${rootRunId}`);

    const t0 = Date.now();

    const blind = await fetch(`${apiBase}/agent/${agent}/stream`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-session-user-address": userAddress,
            "x-network-id": network,
            "x-x402-max-amount-wei": maxAmountWei,
            "x-run-id": rootRunId,
            ...(planApproval ? { "x-plan-approval": planApproval } : {}),
            ...(connectorDecision ? { "x-connector-decision": connectorDecision } : {}),
        },
        body: JSON.stringify({ message: "x", threadId, userAddress }),
    });
    const headerB64 = blind.headers.get("payment-required");
    if (!headerB64) {
        const body = await blind.text().catch(() => "");
        log({ type: "probe.error", stage: "blind", httpStatus: blind.status, body: body.slice(0, 400) });
        throw new Error(`no payment-required header (HTTP ${blind.status}): ${body.slice(0, 240)}`);
    }
    await blind.body?.cancel();
    const rawPaymentRequired = JSON.parse(b64dec(headerB64)) as PaymentRequired;
    const accepts = rawPaymentRequired.accepts.filter((accept) => accept.network === network);
    if (accepts.length === 0) {
        log({ type: "probe.error", stage: "network-filter", networks: rawPaymentRequired.accepts.map((a) => a.network) });
        throw new Error(`server offered no accept for network ${network}`);
    }
    const paymentRequired: PaymentRequired = { ...rawPaymentRequired, accepts };
    log({
        type: "payment.required",
        httpStatus: blind.status,
        accepts: paymentRequired.accepts.map((accept) => ({
            scheme: accept.scheme,
            network: accept.network,
            amount: accept.amount,
            asset: accept.asset,
            payTo: accept.payTo,
        })),
    });

    const payload = await wallet.x402Signer({
        paymentRequired,
        paymentRequiredHeader: headerB64,
        resourceUrl: paymentRequired.resource.url,
        method: "POST",
        maxAmountWei,
    });
    const signature = encodePaymentPayload(payload);
    const rawPayload = (payload.payload ?? {}) as Record<string, unknown>;
    const channelConfig = (rawPayload.channelConfig ?? {}) as Record<string, unknown>;
    const voucher = (rawPayload.voucher ?? {}) as Record<string, unknown>;
    log({
        type: "payment.signed",
        scheme,
        accepted: payload.accepted,
        channelConfig: { ...channelConfig },
        voucher: { ...voucher, signature: typeof voucher.signature === "string" ? `${voucher.signature.slice(0, 12)}…` : undefined },
    });

    const paid = await fetch(`${apiBase}/agent/${agent}/stream`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "text/event-stream",
            "x-session-user-address": userAddress,
            "x-network-id": network,
            "x-x402-max-amount-wei": maxAmountWei,
            "x-run-id": rootRunId,
            "PAYMENT-SIGNATURE": signature,
            ...(planApproval ? { "x-plan-approval": planApproval } : {}),
            ...(connectorDecision ? { "x-connector-decision": connectorDecision } : {}),
        },
        body: JSON.stringify({ message, threadId, userAddress }),
    });
    if (!paid.ok || !paid.body) {
        const body = await paid.text().catch(() => "");
        log({ type: "probe.error", stage: "paid", httpStatus: paid.status, body: body.slice(0, 400) });
        throw new Error(`paid stream HTTP ${paid.status}: ${body.slice(0, 240)}`);
    }
    log({
        type: "paid.headers",
        httpStatus: paid.status,
        xRunId: paid.headers.get("x-run-id"),
        xPaymentIntentId: paid.headers.get("x-payment-intent-id"),
        xRequestId: paid.headers.get("x-request-id"),
    });

    let text = "";
    let receiptTxHash: string | undefined;
    let receiptAmountWei: string | undefined;
    let firstByteAt: number | undefined;
    let frames = 0;
    const toolEvents: Array<{ name: string; kind: string }> = [];
    const reader = paid.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (firstByteAt === undefined) firstByteAt = Date.now();
        buffer += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buffer.indexOf("\n\n")) >= 0) {
            const frame = buffer.slice(0, idx);
            buffer = buffer.slice(idx + 2);
            for (const line of frame.split("\n")) {
                if (!line.startsWith("data:")) continue;
                const inner = line.slice(5).trim();
                frames += 1;
                if (inner === "[DONE]") {
                    log({ type: "sse.done" });
                    continue;
                }
                let parsed: Record<string, unknown> | null = null;
                try {
                    parsed = JSON.parse(inner) as Record<string, unknown>;
                } catch { /* non-JSON frame */ }
                log({ type: "sse.frame", raw: parsed ?? inner });
                if (!parsed) continue;
                if (parsed.domain === "model" && parsed.type === "model.text.delta" && typeof parsed.delta === "string") {
                    text += parsed.delta;
                }
                if (typeof parsed.txHash === "string") receiptTxHash = parsed.txHash;
                if (typeof parsed.amountWei === "string") receiptAmountWei = parsed.amountWei;
                else if (typeof parsed.settledAmountWei === "string") receiptAmountWei = parsed.settledAmountWei;
                if (parsed.domain === "activity" && parsed.type === "activity.tool") {
                    const target = parsed.target as Record<string, unknown> | undefined;
                    const name = typeof parsed.name === "string" ? parsed.name
                        : typeof target?.name === "string" ? target.name
                        : "unknown";
                    const status = typeof parsed.status === "string" ? parsed.status : "running";
                    toolEvents.push({ name, kind: status });
                }
            }
        }
    }

    const now = Date.now();
    log({
        type: "probe.summary",
        rootRunId,
        httpStatus: paid.status,
        frames,
        textChars: text.length,
        textPreview: text.slice(0, 400),
        toolEvents,
        receiptTxHash,
        receiptAmountWei,
        elapsedMs: now - t0,
        timeToFirstByteMs: firstByteAt ? firstByteAt - t0 : -1,
        streamMs: firstByteAt ? now - firstByteAt : -1,
    });

    console.log(`[probe ${runId}] done in ${now - t0}ms, ${frames} frames, tx=${receiptTxHash ?? "none"}, amountWei=${receiptAmountWei ?? "none"}`);
    console.log(`[probe ${runId}] text: ${text.slice(0, 400)}`);
    console.log(`[probe ${runId}] log: ${logPath}`);
}

main().catch((error) => {
    console.error(`[probe] failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
});
