import { HTTPClient } from "./http.js";
import { Logger } from "./logger.js";
import { RetryConfig } from "./retries.js";
/**
 * Production API gateway for public agent and workflow execution endpoints
 */
export declare const ServerComposeApi = "compose-api";
/**
 * Production Connectors Worker endpoint (`/`, `/mcps`, `/accounts`, `/onchain`)
 */
export declare const ServerConnectors = "connectors";
/**
 * Local manowar development endpoint
 */
export declare const ServerLocal = "local";
/**
 * Contains the list of servers available to the SDK
 */
export declare const ServerList: {
    readonly "compose-api": "https://runtime.compose.market";
    readonly connectors: "https://connectors.compose.market";
    readonly local: "http://127.0.0.1:8787";
};
export type SDKOptions = {
    keyAuth?: string | (() => Promise<string>) | undefined;
    httpClient?: HTTPClient;
    /**
     * Allows overriding the default server used by the SDK
     */
    server?: keyof typeof ServerList | undefined;
    /**
     * Allows overriding the default server URL used by the SDK
     */
    serverURL?: string | undefined;
    /**
     * Allows overriding the default user agent used by the SDK
     */
    userAgent?: string | undefined;
    /**
     * Allows overriding the default retry config used by the SDK
     */
    retryConfig?: RetryConfig;
    timeoutMs?: number;
    debugLogger?: Logger;
};
export declare function serverURLFromOptions(options: SDKOptions): URL | null;
export declare const SDK_METADATA: {
    readonly language: "typescript";
    readonly openapiDocVersion: "0.8.53";
    readonly sdkVersion: "0.8.53";
    readonly genVersion: "2.960.8";
    readonly userAgent: "speakeasy-sdk/typescript 0.8.53 2.960.8 0.8.41 openapi";
};
//# sourceMappingURL=config.d.ts.map