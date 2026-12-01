"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    archiveNotification,
    deleteNotification,
    getNotificationById,
    getNotificationDeliveries,
    getNotificationPreferences,
    getNotifications,
    getNotificationUnreadCount,
    markAllNotificationsRead,
    markNotificationRead,
    markNotificationUnread,
    updateNotificationPreferences,
} from "./api";
import type {
    NotificationDeliveryResponse,
    NotificationEffectivePreferencesResponse,
    NotificationFilterParams,
    NotificationListResponse,
    NotificationMarkAllReadRequest,
    NotificationPreferenceBulkUpdateRequest,
    NotificationResponse,
    NotificationUnreadCountResponse,
} from "./types";

export const NOTIFICATION_KEYS = {
    all: ["notifications"] as const,
    unreadCount: ["notifications", "unread-count"] as const,
    lists: () => ["notifications", "list"] as const,
    list: (filters: NotificationFilterParams) => ["notifications", "list", filters] as const,
    details: () => ["notifications", "detail"] as const,
    detail: (id: string) => ["notifications", "detail", id] as const,
    preferences: ["notifications", "preferences"] as const,
    deliveries: (id: string) => ["notifications", "deliveries", id] as const,
};

/**
 * Hook: Unread count totals and categorization.
 */
export function useNotificationUnreadCount(enabled = true) {
    return useQuery<NotificationUnreadCountResponse, Error>({
        queryKey: NOTIFICATION_KEYS.unreadCount,
        queryFn: getNotificationUnreadCount,
        enabled,
        staleTime: 30 * 1000,
    });
}

/**
 * Hook: Paginated notification list.
 */
export function useNotifications(filters: NotificationFilterParams = {}, enabled = true) {
    return useQuery<NotificationListResponse, Error>({
        queryKey: NOTIFICATION_KEYS.list(filters),
        queryFn: () => getNotifications(filters),
        enabled,
        staleTime: 15 * 1000,
    });
}

/**
 * Hook: Single notification detail.
 */
export function useNotification(notificationId: string, enabled = true) {
    return useQuery<NotificationResponse, Error>({
        queryKey: NOTIFICATION_KEYS.detail(notificationId),
        queryFn: () => getNotificationById(notificationId),
        enabled: Boolean(enabled && notificationId),
    });
}

/**
 * Hook: Mark single notification read.
 */
export function useMarkNotificationRead() {
    const queryClient = useQueryClient();

    return useMutation<NotificationResponse, Error, string>({
        mutationFn: markNotificationRead,
        onSuccess: (updated) => {
            queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.unreadCount });
            queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.lists() });
            queryClient.setQueryData(NOTIFICATION_KEYS.detail(updated.id), updated);
        },
    });
}

/**
 * Hook: Mark single notification unread.
 */
export function useMarkNotificationUnread() {
    const queryClient = useQueryClient();

    return useMutation<NotificationResponse, Error, string>({
        mutationFn: markNotificationUnread,
        onSuccess: (updated) => {
            queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.unreadCount });
            queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.lists() });
            queryClient.setQueryData(NOTIFICATION_KEYS.detail(updated.id), updated);
        },
    });
}

/**
 * Hook: Mark all notifications read.
 */
export function useMarkAllNotificationsRead() {
    const queryClient = useQueryClient();

    return useMutation<{ updated_count: number }, Error, NotificationMarkAllReadRequest | undefined>({
        mutationFn: (payload) => markAllNotificationsRead(payload || {}),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.unreadCount });
            queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.lists() });
        },
    });
}

/**
 * Hook: Archive a notification.
 */
export function useArchiveNotification() {
    const queryClient = useQueryClient();

    return useMutation<NotificationResponse, Error, string>({
        mutationFn: archiveNotification,
        onSuccess: (updated) => {
            queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.unreadCount });
            queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.lists() });
            queryClient.setQueryData(NOTIFICATION_KEYS.detail(updated.id), updated);
        },
    });
}

/**
 * Hook: Soft-delete a notification.
 */
export function useDeleteNotification() {
    const queryClient = useQueryClient();

    return useMutation<void, Error, string>({
        mutationFn: deleteNotification,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.unreadCount });
            queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.lists() });
        },
    });
}

/**
 * Hook: Preferences retrieval.
 */
export function useNotificationPreferences() {
    return useQuery<NotificationEffectivePreferencesResponse, Error>({
        queryKey: NOTIFICATION_KEYS.preferences,
        queryFn: getNotificationPreferences,
        staleTime: 60 * 1000,
    });
}

/**
 * Hook: Preferences batch update.
 */
export function useUpdateNotificationPreferences() {
    const queryClient = useQueryClient();

    return useMutation<NotificationEffectivePreferencesResponse, Error, NotificationPreferenceBulkUpdateRequest>({
        mutationFn: updateNotificationPreferences,
        onSuccess: (updated) => {
            queryClient.setQueryData(NOTIFICATION_KEYS.preferences, updated);
        },
    });
}

/**
 * Hook: Deliveries audit ledger (Tenant Owner & Admin only).
 */
export function useNotificationDeliveries(notificationId: string, enabled = true) {
    return useQuery<NotificationDeliveryResponse[], Error>({
        queryKey: NOTIFICATION_KEYS.deliveries(notificationId),
        queryFn: () => getNotificationDeliveries(notificationId),
        enabled: Boolean(enabled && notificationId),
    });
}
