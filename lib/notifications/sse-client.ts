import axios from "axios";
import { API_BASE_URL } from "@greenledger/shared";
import { clearAuthToken } from "@/lib/auth/token";
import { getNotificationStreamTicket } from "./api";
import type { NotificationResponse } from "./types";

export interface SSEConnectedEvent {
    status: string;
    unread_count: number;
    recipient_type: string;
    recipient_id: string;
}

export interface SSENotificationEvent {
    notification?: NotificationResponse;
    unread_count?: number;
    sync_required?: boolean;
    notification_id?: string;
}

export interface SSESyncRequiredEvent {
    reason: string;
    unread_count?: number;
}

export interface SSESessionRevokedEvent {
    reason: "account_deactivated" | "account_deleted" | string;
}

export interface SSEClientCallbacks {
    onConnected?: (data: SSEConnectedEvent) => void;
    onNotification?: (data: SSENotificationEvent) => void;
    onSyncRequired?: (data: SSESyncRequiredEvent) => void;
    onSessionRevoked?: (data: SSESessionRevokedEvent) => void;
    onStatusChange?: (status: "connecting" | "connected" | "reconnecting" | "disconnected") => void;
}

const BACKOFF_STEPS = [1000, 2000, 5000, 15000, 30000];

function buildSseStreamUrl(streamPath: string, ticket: string, lastSeenSeqId: number): string {
    const queryParams = new URLSearchParams({ ticket });
    if (lastSeenSeqId > 0) {
        queryParams.set("last_event_id", String(lastSeenSeqId));
    }

    if (/^https?:\/\//i.test(streamPath)) {
        const url = new URL(streamPath);
        queryParams.forEach((value, key) => url.searchParams.set(key, value));
        return url.toString();
    }

    const baseUrl = new URL(API_BASE_URL);
    const basePath = baseUrl.pathname.replace(/\/+$/, "");
    const normalizedPath = streamPath.startsWith("/") ? streamPath : `/${streamPath}`;

    // Backend returns stream_path starting with "/api/v1", while API_BASE_URL
    // already contains "/api/v1". Avoid duplicating the base path prefix.
    const fullPath =
        basePath && (normalizedPath === basePath || normalizedPath.startsWith(`${basePath}/`))
            ? normalizedPath
            : `${basePath}${normalizedPath}`;

    const url = new URL(fullPath, baseUrl.origin);
    url.search = queryParams.toString();
    return url.toString();
}

export class NotificationSSEClient {
    private eventSource: EventSource | null = null;
    private callbacks: SSEClientCallbacks = {};
    private lastSeenSeqId = 0;
    private reconnectAttempt = 0;
    private reconnectTimer: NodeJS.Timeout | null = null;
    private isDestroyed = false;
    private isSessionRevoked = false;

    constructor(callbacks: SSEClientCallbacks = {}) {
        this.callbacks = callbacks;
    }

    public updateCallbacks(callbacks: SSEClientCallbacks) {
        this.callbacks = { ...this.callbacks, ...callbacks };
    }

    /**
     * Start the SSE connection with 2-step handshake.
     */
    public async connect() {
        if (this.isDestroyed || this.isSessionRevoked) return;

        this.callbacks.onStatusChange?.(this.reconnectAttempt > 0 ? "reconnecting" : "connecting");

        try {
            // Step 1: Mint single-use ticket
            const { ticket, stream_path } = await getNotificationStreamTicket();

            if (this.isDestroyed || this.isSessionRevoked) return;

            // Step 2: Open EventSource
            const streamUrl = buildSseStreamUrl(stream_path, ticket, this.lastSeenSeqId);

            if (this.eventSource) {
                this.eventSource.close();
                this.eventSource = null;
            }

            const es = new EventSource(streamUrl);
            this.eventSource = es;

            es.addEventListener("connected", (e: MessageEvent) => {
                try {
                    const data: SSEConnectedEvent = JSON.parse(e.data);
                    this.reconnectAttempt = 0;
                    this.callbacks.onStatusChange?.("connected");
                    this.callbacks.onConnected?.(data);
                } catch (err) {
                    console.error("[SSE] Failed to parse 'connected' frame:", err);
                }
            });

            es.addEventListener("notification", (e: MessageEvent) => {
                try {
                    const data: SSENotificationEvent = JSON.parse(e.data);

                    // Track monotonic sequence ID
                    const eventId = Number(e.lastEventId || data.notification?.sequence_id || 0);
                    if (eventId > this.lastSeenSeqId) {
                        this.lastSeenSeqId = eventId;
                    }

                    this.callbacks.onNotification?.(data);
                } catch (err) {
                    console.error("[SSE] Failed to parse 'notification' frame:", err);
                }
            });

            es.addEventListener("sync_required", (e: MessageEvent) => {
                try {
                    const data: SSESyncRequiredEvent = JSON.parse(e.data);
                    this.callbacks.onSyncRequired?.(data);
                } catch (err) {
                    console.error("[SSE] Failed to parse 'sync_required' frame:", err);
                }
            });

            es.addEventListener("session_revoked", (e: MessageEvent) => {
                try {
                    const data: SSESessionRevokedEvent = JSON.parse(e.data);
                    this.handleSessionRevoked(data);
                } catch (err) {
                    console.error("[SSE] Failed to parse 'session_revoked' frame:", err);
                    this.handleSessionRevoked({ reason: "account_deactivated" });
                }
            });

            es.onerror = () => {
                if (this.isDestroyed || this.isSessionRevoked) return;
                console.warn("[SSE] EventSource encountered error. Scheduling reconnection...");
                this.closeEventSource();
                this.scheduleReconnect();
            };
        } catch (err) {
            if (this.isDestroyed || this.isSessionRevoked) return;
            if (axios.isAxiosError(err) && (err.response?.status === 401 || err.response?.status === 403)) {
                this.disconnect();
                return;
            }
            console.error("[SSE] Stream handshake failed:", err);
            this.scheduleReconnect();
        }
    }

    private scheduleReconnect() {
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }

        this.callbacks.onStatusChange?.("reconnecting");

        const stepIdx = Math.min(this.reconnectAttempt, BACKOFF_STEPS.length - 1);
        const baseDelay = BACKOFF_STEPS[stepIdx];
        // Apply 20% jitter to prevent thundering herd
        const jitter = Math.random() * 0.2 * baseDelay;
        const delay = Math.round(baseDelay + jitter);

        this.reconnectAttempt++;

        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.connect();
        }, delay);
    }

    private handleSessionRevoked(data: SSESessionRevokedEvent) {
        this.isSessionRevoked = true;
        this.isDestroyed = true;
        this.closeEventSource();

        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }

        this.callbacks.onStatusChange?.("disconnected");
        this.callbacks.onSessionRevoked?.(data);

        clearAuthToken();
        if (typeof window !== "undefined") {
            window.dispatchEvent(
                new CustomEvent("app:session-revoked", {
                    detail: { reason: data.reason },
                }),
            );
            window.location.replace(`/login?revoked=${encodeURIComponent(data.reason || "session_revoked")}`);
        }
    }

    private closeEventSource() {
        if (this.eventSource) {
            this.eventSource.close();
            this.eventSource = null;
        }
    }

    public disconnect() {
        this.isDestroyed = true;
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
        this.closeEventSource();
        this.callbacks.onStatusChange?.("disconnected");
    }
}
