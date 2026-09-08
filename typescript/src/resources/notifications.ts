import type { APIPromise, HttpClient } from "../http.js";
import { BadRequestError } from "../errors.js";
import type {
    ChannelName,
    NotificationsLinkInput,
    NotificationsLinkResponse,
    NotificationsListInput,
    NotificationsListResponse,
    NotificationsSaveInput,
    NotificationsSaveResponse,
    NotifyServiceName,
} from "../types/index.js";
import { resolveUserAddress } from "./shared.js";

interface Context {
    getWalletMaybe(): { address: string | null; network: string | null };
}

interface Options {
    signal?: AbortSignal;
    timeoutMs?: number;
}

const NOTIFICATIONS_STRIPPED_HEADERS = [
    "authorization",
    "x-network-id",
    "x-run-id",
    "x-session-active",
    "x-session-budget-remaining",
    "x-session-user-address",
    "x-payment-intent-id",
    "payment-signature",
] as const;

function service(input: { service?: NotifyServiceName }): NotifyServiceName {
    if (!input.service) {
        throw new BadRequestError({ message: "service is required." });
    }
    return input.service;
}

/**
 * ChainGPT notification subscriptions on the channels service:
 * pollers (alerts, news) with per-service filters and a 6/12/24h frequency,
 * and bridge permissions for the '/assistant' and '/compliance' slash-commands
 * — all keyed by the user's wallet address and delivered over the user's existing
 * channel routes.
 */
export class Notifications {
    constructor(
        private readonly client: HttpClient,
        private readonly ctx: Context,
    ) { }

    list(input: NotificationsListInput, options: Options = {}): APIPromise<NotificationsListResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        return this.client.request<NotificationsListResponse>({
            method: "GET",
            path: "/channels/notifications",
            query: { userAddress },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            stripDefaultHeaders: [...NOTIFICATIONS_STRIPPED_HEADERS],
        });
    }

    save(input: NotificationsSaveInput, options: Options = {}): APIPromise<NotificationsSaveResponse> {
        const userAddress = resolveUserAddress(input, this.ctx.getWalletMaybe().address);
        const name = service(input);
        return this.client.request<NotificationsSaveResponse>({
            method: "POST",
            path: "/channels/notifications",
            body: { ...input, userAddress, service: name },
            signal: options.signal,
            timeoutMs: options.timeoutMs,
            doNotRetry: true,
            stripDefaultHeaders: [...NOTIFICATIONS_STRIPPED_HEADERS],
        });
    }
}