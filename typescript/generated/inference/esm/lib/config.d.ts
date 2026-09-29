import { HTTPClient } from "./http.js";
import { Logger } from "./logger.js";
import { RetryConfig } from "./retries.js";
/**
 * Production inference endpoint
 */
export declare const ServerInference = "inference";
/**
 * Local inference development endpoint
 */
export declare const ServerLocal = "local";
/**
 * Contains the list of servers available to the SDK
 */
export declare const ServerList: {
    readonly inference: "https://api.compose.market";
    readonly local: "http://127.0.0.1:3000";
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
    readonly genVersion: "2.924.0";
    readonly userAgent: "speakeasy-sdk/typescript 0.8.53 2.924.0 0.8.22 openapi";
};
//# sourceMappingURL=config.d.ts.map