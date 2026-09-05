import type { APIPromise, HttpClient } from "../http.js";
import { BadRequestError } from "../errors.js";
import { EventsResource, type EventsOptions } from "./updates.js";
import type { Event } from "../types/index.js";
import type {
    InferenceAnalyticsFilters,
    InferenceAnalyticsResponse,
} from "@compose-market/core/analytics/inference";

export interface AnalyticsGetOptions {
    userAddress: string;
}

interface AnalyticsContext {
    getTokenMaybe?: () => string | null;
}

function serializeNetworks(networks: string[] | undefined): string | undefined {
    if (!networks || networks.length === 0) return undefined;
    return [...new Set(networks)].sort().join(",");
}

export class Analytics {
    private readonly events: EventsResource;

    constructor(
        private readonly client: HttpClient,
        private readonly ctx: AnalyticsContext = {},
    ) {
        this.events = new EventsResource(client, "inference-analytics", "/api/analytics/inference/events");
    }

    get(
        filters: InferenceAnalyticsFilters = {},
        options?: AnalyticsGetOptions,
    ): APIPromise<InferenceAnalyticsResponse> {
        const userAddress = options?.userAddress;
        if (!userAddress) {
            throw new BadRequestError({
                message: "analytics.get() requires options.userAddress.",
            });
        }
        return this.client.request<InferenceAnalyticsResponse>({
            method: "GET",
            path: "/api/analytics/inference",
            query: {
                ...filters,
                networks: serializeNetworks(filters.networks),
            },
            headers: {
                key: this.ctx.getTokenMaybe?.() ?? undefined,
                userAddress,
            },
            stripDefaultHeaders: ["payment-signature", "x-network-id"],
        });
    }

    subscribe(options: EventsOptions): AsyncIterable<Event> {
        return this.events.subscribe(options);
    }
}
