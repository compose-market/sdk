import { ClientSDK, RequestOptions } from "../lib/sdks.js";
import * as operations from "../models/operations/index.js";
export declare class Agents extends ClientSDK {
    streamCreate(security: operations.StreamCreateSecurity, request: operations.StreamCreateRequest, options?: RequestOptions): Promise<operations.StreamCreateResponse>;
    responsesCreate(request: operations.ResponsesCreateRequest, options?: RequestOptions): Promise<{
        [k: string]: any;
    }>;
    runsStateGet(request: operations.RunsStateGetRequest, options?: RequestOptions): Promise<{
        [k: string]: any;
    }>;
    approvalDecide(request: operations.ApprovalDecideRequest, options?: RequestOptions): Promise<{
        [k: string]: any;
    }>;
    runStop(request: operations.RunStopRequest, options?: RequestOptions): Promise<operations.RunStopResponse>;
}
//# sourceMappingURL=agents.d.ts.map