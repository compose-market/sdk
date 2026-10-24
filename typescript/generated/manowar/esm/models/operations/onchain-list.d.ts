import * as z from "zod/v4-mini";
/**
 * Production Connectors Worker onchain catalog.
 */
export declare const OnchainListServerConnectors = "connectors";
export declare const OnchainListServerList: {
    connectors: string;
};
export type OnchainListRequest = {
    q?: string | undefined;
    search?: string | undefined;
};
/** @internal */
export type OnchainListRequest$Outbound = {
    q?: string | undefined;
    search?: string | undefined;
};
/** @internal */
export declare const OnchainListRequest$outboundSchema: z.ZodMiniType<OnchainListRequest$Outbound, OnchainListRequest>;
export declare function onchainListRequestToJSON(onchainListRequest: OnchainListRequest): string;
//# sourceMappingURL=onchain-list.d.ts.map