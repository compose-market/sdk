import type { APIPromise, HttpClient } from "../http.js";
import type { NetworkId } from "../chains/index.js";
import { BadRequestError } from "../errors.js";
import type {
    InferenceAnalyticsFilters,
    InferenceAnalyticsResponse,
} from "@compose-market/core/analytics/inference";

interface AnalyticsContext {
    getWalletMaybe(): { address: string | null; network: NetworkId | null };
}

export class Analytics {
    constructor(
        private readonly client: HttpClient,
        private readonly ctx: AnalyticsContext,
    ) { }

    get(filters: InferenceAnalyticsFilters = {}): APIPromise<InferenceAnalyticsResponse> {
        const wallet = this.ctx.getWalletMaybe();
        if (!wallet.address) {
            throw new BadRequestError({
                message: "analytics requires wallet context. Call sdk.wallets.attach({ address, network }) first.",
            });
        }
        return this.client.request<InferenceAnalyticsResponse>({
            method: "GET",
            path: "/api/analytics/inference",
            query: {
                ...filters,
                network: filters.network ?? wallet.network ?? undefined,
            },
            headers: { userAddress: wallet.address },
        });
    }
}
