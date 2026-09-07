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