import type { NetworkId } from "./chains/index.js";
import type {
    Alert,
    Receipt,
    SessionActiveEvent,
    SessionBudgetSnapshot,
    SessionExpiredEvent,
    SessionInvalidReason,
} from "./types/index.js";

export interface BudgetEvent {
    userAddress: string | null;
    network: NetworkId | null;
    snapshot: SessionBudgetSnapshot;
    requestId: string | null;
}

export interface SessionInvalidEvent {
    userAddress: string | null;
    network: NetworkId | null;
    reason: SessionInvalidReason;
    requestId: string | null;
}

export interface ReceiptEvent {
    userAddress: string | null;
    network: NetworkId | null;
    receipt: Receipt;
    requestId: string | null;
    source: "response-header" | "stream" | "body";
}

export interface EventMap {
    budget: BudgetEvent;
    sessionInvalid: SessionInvalidEvent;
    sessionActive: SessionActiveEvent;
    sessionExpired: SessionExpiredEvent;
    receipt: ReceiptEvent;
    alert: Alert;
}

export type EventName = keyof EventMap;
export type EventListener<E extends EventName> = (event: EventMap[E]) => void | Promise<void>;

export interface EventBus {
    on<E extends EventName>(event: E, listener: EventListener<E>): () => void;
    once<E extends EventName>(event: E, listener: EventListener<E>): () => void;
    off<E extends EventName>(event: E, listener: EventListener<E>): void;
    emit<E extends EventName>(event: E, payload: EventMap[E]): void;
}

interface InternalBusOptions {
    logger?: {
        warn?: (msg: string, meta?: Record<string, unknown>) => void;
        error?: (msg: string, meta?: Record<string, unknown>) => void;
    };
}

export function createEventBus(options: InternalBusOptions = {}): EventBus {
    const listeners = new Map<EventName, Set<EventListener<EventName>>>();
    const logger = options.logger;

    const off = <E extends EventName>(event: E, listener: EventListener<E>): void => {
        const set = listeners.get(event);
        if (!set) return;
        set.delete(listener as EventListener<EventName>);
        if (set.size === 0) listeners.delete(event);
    };
    const on = <E extends EventName>(event: E, listener: EventListener<E>): (() => void) => {
        const set = listeners.get(event) ?? new Set<EventListener<EventName>>();
        set.add(listener as EventListener<EventName>);
        listeners.set(event, set);
        return () => off(event, listener);
    };
    const emit = <E extends EventName>(event: E, payload: EventMap[E]): void => {
        for (const listener of Array.from(listeners.get(event) ?? [])) {
            try {
                const result = (listener as EventListener<E>)(payload);
                if (result && typeof result.catch === "function") {
                    result.catch((error) => logger?.error?.(`[events] async listener for ${event} threw`, { error }));
                }
            } catch (error) {
                logger?.error?.(`[events] listener for ${event} threw`, { error });
            }
        }
    };
    const once = <E extends EventName>(event: E, listener: EventListener<E>): (() => void) => {
        const wrapped: EventListener<E> = (payload) => {
            off(event, wrapped);
            return listener(payload);
        };
        return on(event, wrapped);
    };

    return { on, once, off, emit };
}
