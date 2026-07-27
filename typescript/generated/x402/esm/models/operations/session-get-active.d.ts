import * as z from "zod/v4-mini";
export type SessionGetActiveRequest = {
    xSessionUserAddress: string;
    xNetworkId: string;
};
/** @internal */
export type SessionGetActiveRequest$Outbound = {
    "x-session-user-address": string;
    "x-network-id": string;
};
/** @internal */
export declare const SessionGetActiveRequest$outboundSchema: z.ZodMiniType<SessionGetActiveRequest$Outbound, SessionGetActiveRequest>;
export declare function sessionGetActiveRequestToJSON(sessionGetActiveRequest: SessionGetActiveRequest): string;
//# sourceMappingURL=session-get-active.d.ts.map