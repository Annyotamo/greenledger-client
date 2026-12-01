import { privateApi } from "@/lib/http/client";
import type {
    NotificationDeliveryResponse,
    NotificationEffectivePreferencesResponse,
    NotificationFilterParams,
    NotificationListResponse,
    NotificationMarkAllReadRequest,
    NotificationPreferenceBulkUpdateRequest,
    NotificationResponse,
    NotificationStreamTicketResponse,
    NotificationUnreadCountResponse,
} from "./types";

interface APIResponse<T> {
    success: boolean;
    status_code: number;
    message: string;
    data: T;
    error: unknown;
}

const BASE = "/tenant/notifications";

/**
 * 1. Mint a single-use 30-second ticket for native SSE streaming.
 */
export async function getNotificationStreamTicket(): Promise<NotificationStreamTicketResponse> {
    const res = await privateApi.post<APIResponse<NotificationStreamTicketResponse>>(`${BASE}/stream-ticket`);
    return res.data.data;
}

/**
 * 2. Fetch paginated notification inbox list.
 */
export async function getNotifications(
    filters: NotificationFilterParams = {},
): Promise<NotificationListResponse> {
    const params: Record<string, unknown> = {};

    if (filters.is_read !== undefined) params.is_read = filters.is_read;
    if (filters.is_archived !== undefined) params.is_archived = filters.is_archived;
    if (filters.category) params.category = filters.category;
    if (filters.severity) params.severity = filters.severity;
    if (filters.event_type) params.event_type = filters.event_type;
    if (filters.facility_id) params.facility_id = filters.facility_id;
    if (filters.search && filters.search.trim()) params.search = filters.search.trim();
    if (filters.from_date) params.from_date = filters.from_date;
    if (filters.to_date) params.to_date = filters.to_date;
    if (filters.page) params.page = filters.page;
    if (filters.page_size) params.page_size = filters.page_size;

    const res = await privateApi.get<APIResponse<NotificationListResponse>>(BASE, { params });
    return res.data.data;
}

/**
 * 3. Fetch fast unread totals and breakdown by category and severity.
 */
export async function getNotificationUnreadCount(): Promise<NotificationUnreadCountResponse> {
    const res = await privateApi.get<APIResponse<NotificationUnreadCountResponse>>(`${BASE}/unread-count`);
    return res.data.data;
}

/**
 * 4. Fetch detail of a single notification.
 */
export async function getNotificationById(notificationId: string): Promise<NotificationResponse> {
    const res = await privateApi.get<APIResponse<NotificationResponse>>(`${BASE}/${notificationId}`);
    return res.data.data;
}

/**
 * 5. Mark a single notification as read.
 */
export async function markNotificationRead(notificationId: string): Promise<NotificationResponse> {
    const res = await privateApi.patch<APIResponse<NotificationResponse>>(`${BASE}/${notificationId}/read`);
    return res.data.data;
}

/**
 * 6. Mark a single notification as unread.
 */
export async function markNotificationUnread(notificationId: string): Promise<NotificationResponse> {
    const res = await privateApi.patch<APIResponse<NotificationResponse>>(`${BASE}/${notificationId}/unread`);
    return res.data.data;
}

/**
 * 7. Mark all matching notifications as read.
 */
export async function markAllNotificationsRead(
    payload: NotificationMarkAllReadRequest = {},
): Promise<{ updated_count: number }> {
    // Note: Backend uses extra="forbid" so only pass keys if defined
    const body: Record<string, unknown> = {};
    if (payload.category) body.category = payload.category;
    if (payload.before) body.before = payload.before;

    const res = await privateApi.post<APIResponse<{ updated_count: number }>>(`${BASE}/mark-all-read`, body);
    return res.data.data;
}

/**
 * 8. Archive a notification.
 */
export async function archiveNotification(notificationId: string): Promise<NotificationResponse> {
    const res = await privateApi.patch<APIResponse<NotificationResponse>>(`${BASE}/${notificationId}/archive`);
    return res.data.data;
}

/**
 * 9. Soft-delete a notification.
 */
export async function deleteNotification(notificationId: string): Promise<void> {
    await privateApi.delete<APIResponse<null>>(`${BASE}/${notificationId}`);
}

/**
 * 10. Get stored preferences + computed effective preferences.
 */
export async function getNotificationPreferences(): Promise<NotificationEffectivePreferencesResponse> {
    const res = await privateApi.get<APIResponse<NotificationEffectivePreferencesResponse>>(`${BASE}/preferences`);
    return res.data.data;
}

/**
 * 11. Batch upsert preferences.
 */
export async function updateNotificationPreferences(
    payload: NotificationPreferenceBulkUpdateRequest,
): Promise<NotificationEffectivePreferencesResponse> {
    // Sanitize payload to obey backend extra="forbid" and validation rules
    const sanitized = {
        preferences: payload.preferences.map((p) => {
            const item: Record<string, unknown> = {
                in_app_enabled: p.in_app_enabled,
                email_enabled: p.email_enabled,
                digest_frequency: p.digest_frequency,
            };
            if (p.category !== undefined) item.category = p.category;
            if (p.event_type !== undefined) item.event_type = p.event_type;
            if (p.muted_until !== undefined) item.muted_until = p.muted_until;
            if (p.quiet_hours_start !== undefined) item.quiet_hours_start = p.quiet_hours_start;
            if (p.quiet_hours_end !== undefined) item.quiet_hours_end = p.quiet_hours_end;
            if (p.timezone !== undefined) item.timezone = p.timezone;
            return item;
        }),
    };

    const res = await privateApi.put<APIResponse<NotificationEffectivePreferencesResponse>>(
        `${BASE}/preferences`,
        sanitized,
    );
    return res.data.data;
}

/**
 * 12. Delivery audit ledger (Tenant Owner & Admin only).
 */
export async function getNotificationDeliveries(
    notificationId: string,
): Promise<NotificationDeliveryResponse[]> {
    const res = await privateApi.get<APIResponse<NotificationDeliveryResponse[]>>(
        `${BASE}/${notificationId}/deliveries`,
    );
    return res.data.data;
}
