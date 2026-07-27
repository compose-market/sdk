import * as z from "zod/v4-mini";
import * as models from "../index.js";
export type SubmitRequest = {
    xSessionUserAddress?: string | undefined;
    xNetworkId?: string | undefined;
    body: models.FeedbackSubmitRequestUnion;
};
/** @internal */
export type SubmitRequest$Outbound = {
    "x-session-user-address"?: string | undefined;
    "x-network-id"?: string | undefined;
    body: models.FeedbackSubmitRequestUnion$Outbound;
};
/** @internal */
export declare const SubmitRequest$outboundSchema: z.ZodMiniType<SubmitRequest$Outbound, SubmitRequest>;
export declare function submitRequestToJSON(submitRequest: SubmitRequest): string;
//# sourceMappingURL=submit.d.ts.map