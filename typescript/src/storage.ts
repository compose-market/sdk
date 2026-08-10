/**
 * Pluggable storage for persisting the Compose Key JWT across process
 * restarts (browser reload, serverless cold start, etc).
 *
 * The canonical implementation lives in `@compose-market/core/storage`; this
 * module re-exports it unchanged.
 */

export * from "@compose-market/core/storage";
