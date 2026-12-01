"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getAuthToken } from "@/lib/auth/token";
import {
    NotificationSSEClient,
    type SSEConnectedEvent,
    type SSENotificationEvent,
    type SSESessionRevokedEvent,
    type SSESyncRequiredEvent,
} from "@/lib/notifications/sse-client";
import { NOTIFICATION_KEYS, useNotificationUnreadCount } from "@/lib/notifications/hooks";
import {
    initNotificationAudioUnlock,
    playNotificationBellSound,
} from "@/lib/notifications/sound";
import type { NotificationUnreadCountResponse } from "@/lib/notifications/types";
import { useNotificationStore } from "@/stores/notification-store";
import { NotificationToastContainer } from "@/components/notifications/NotificationToast";

interface NotificationProviderProps {
    children: ReactNode;
}

function subscribeToAuth(callback: () => void) {
    if (typeof window === "undefined") return () => {};
    window.addEventListener("app:auth-changed", callback);
    window.addEventListener("storage", callback);
    return () => {
        window.removeEventListener("app:auth-changed", callback);
        window.removeEventListener("storage", callback);
    };
}

function getAuthSnapshot(): string | null {
    return getAuthToken();
}

function getServerAuthSnapshot(): string | null {
    return null;
}

export function NotificationProvider({ children }: NotificationProviderProps) {
    const queryClient = useQueryClient();
    const sseClientRef = useRef<NotificationSSEClient | null>(null);
    const seenNotificationIdsRef = useRef<Set<string>>(new Set());
    const authToken = useSyncExternalStore(subscribeToAuth, getAuthSnapshot, getServerAuthSnapshot);
    const isAuthenticated = Boolean(authToken);

    const setUnreadCount = useNotificationStore((s) => s.setUnreadCount);
    const setConnectionStatus = useNotificationStore((s) => s.setConnectionStatus);
    const addToast = useNotificationStore((s) => s.addToast);
    const clearToasts = useNotificationStore((s) => s.clearToasts);

    // Unlock Web Audio API on first user gesture so live SSE chimes play reliably
    useEffect(() => {
        return initNotificationAudioUnlock();
    }, []);

    // Initial unread count fetch (reactive to login/logout)
    const { data: initialUnread } = useNotificationUnreadCount(isAuthenticated);

    useEffect(() => {
        if (initialUnread && typeof initialUnread.total_unread === "number") {
            setUnreadCount(initialUnread.total_unread);
        }
    }, [initialUnread, setUnreadCount]);

    useEffect(() => {
        if (!authToken) {
            seenNotificationIdsRef.current.clear();
            setConnectionStatus("disconnected");
            setUnreadCount(0);
            clearToasts();
            return;
        }

        const handleConnected = (data: SSEConnectedEvent) => {
            if (typeof data.unread_count === "number") {
                setUnreadCount(data.unread_count);
                queryClient.setQueryData<NotificationUnreadCountResponse | undefined>(
                    NOTIFICATION_KEYS.unreadCount,
                    (old) => (old ? { ...old, total_unread: data.unread_count } : old),
                );
            }
        };

        const handleNotification = (data: SSENotificationEvent) => {
            if (typeof data.unread_count === "number") {
                setUnreadCount(data.unread_count);
            }

            if (data.sync_required) {
                if (data.notification_id && !seenNotificationIdsRef.current.has(data.notification_id)) {
                    seenNotificationIdsRef.current.add(data.notification_id);
                    playNotificationBellSound("info");
                }
                queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.all });
                return;
            }

            if (data.notification) {
                const isNew = !seenNotificationIdsRef.current.has(data.notification.id);
                if (isNew) {
                    seenNotificationIdsRef.current.add(data.notification.id);
                    if (!data.notification.is_read) {
                        playNotificationBellSound(data.notification.severity);
                    }
                    addToast(data.notification);
                }
                queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.unreadCount });
                queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.lists() });
            }
        };

        const handleSyncRequired = (data: SSESyncRequiredEvent) => {
            if (typeof data.unread_count === "number") {
                setUnreadCount(data.unread_count);
            }
            queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.all });
        };

        const handleSessionRevoked = (data: SSESessionRevokedEvent) => {
            console.warn("[NotificationProvider] Session revoked:", data.reason);
            setConnectionStatus("disconnected");
        };

        const sseClient = new NotificationSSEClient({
            onConnected: handleConnected,
            onNotification: handleNotification,
            onSyncRequired: handleSyncRequired,
            onSessionRevoked: handleSessionRevoked,
            onStatusChange: (status) => setConnectionStatus(status),
        });

        sseClientRef.current = sseClient;
        sseClient.connect();

        return () => {
            sseClient.disconnect();
            sseClientRef.current = null;
        };
    }, [authToken, queryClient, setUnreadCount, setConnectionStatus, addToast, clearToasts]);

    return (
        <>
            {children}
            <NotificationToastContainer />
        </>
    );
}
