import { create } from "zustand";
import type { NotificationResponse } from "@/lib/notifications/types";

export interface ActiveToastItem {
    id: string;
    notification: NotificationResponse;
    timestamp: number;
}

interface NotificationStoreState {
    unreadCount: number | null;
    connectionStatus: "connecting" | "connected" | "reconnecting" | "disconnected";
    toasts: ActiveToastItem[];
    selectedNotificationForDelivery: NotificationResponse | null;

    setUnreadCount: (count: number) => void;
    decrementUnreadCount: () => void;
    incrementUnreadCount: (delta?: number) => void;
    setConnectionStatus: (status: "connecting" | "connected" | "reconnecting" | "disconnected") => void;

    addToast: (notification: NotificationResponse) => void;
    dismissToast: (id: string) => void;
    clearToasts: () => void;

    setSelectedNotificationForDelivery: (notification: NotificationResponse | null) => void;
}

export const useNotificationStore = create<NotificationStoreState>((set) => ({
    unreadCount: null,
    connectionStatus: "disconnected",
    toasts: [],
    selectedNotificationForDelivery: null,

    setUnreadCount: (count) => set({ unreadCount: Math.max(0, count) }),
    decrementUnreadCount: () =>
        set((state) => ({ unreadCount: Math.max(0, (state.unreadCount ?? 1) - 1) })),
    incrementUnreadCount: (delta = 1) =>
        set((state) => ({ unreadCount: (state.unreadCount ?? 0) + delta })),
    setConnectionStatus: (connectionStatus) => set({ connectionStatus }),

    addToast: (notification) =>
        set((state) => {
            // Deduplicate: avoid pushing identical notification toast if already present
            if (state.toasts.some((t) => t.notification.id === notification.id)) {
                return state;
            }
            // Max 4 visible toasts at a time
            const next = [
                { id: notification.id, notification, timestamp: Date.now() },
                ...state.toasts.slice(0, 3),
            ];
            return { toasts: next };
        }),

    dismissToast: (id) =>
        set((state) => ({
            toasts: state.toasts.filter((t) => t.id !== id),
        })),

    clearToasts: () => set({ toasts: [] }),

    setSelectedNotificationForDelivery: (selectedNotificationForDelivery) =>
        set({ selectedNotificationForDelivery }),
}));
