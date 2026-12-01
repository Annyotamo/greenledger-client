"use client";

import Link from "next/link";
import { formatDistanceToNow, parseISO } from "date-fns";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { NOTIFICATION_CATEGORIES, NOTIFICATION_SEVERITIES } from "@/lib/notifications/constants";
import type { NotificationResponse } from "@/lib/notifications/types";
import {
    useArchiveNotification,
    useDeleteNotification,
    useMarkNotificationRead,
    useMarkNotificationUnread,
} from "@/lib/notifications/hooks";
import { useCurrentUser } from "@/lib/rbac/hooks";
import { cn } from "@/lib/utils/cn";

interface NotificationItemProps {
    notification: NotificationResponse;
    compact?: boolean;
    onSelect?: () => void;
    onViewDeliveries?: (notification: NotificationResponse) => void;
}

export function NotificationItem({
    notification,
    compact = false,
    onSelect,
    onViewDeliveries,
}: NotificationItemProps) {
    const { data: currentUser } = useCurrentUser();
    const markReadMutation = useMarkNotificationRead();
    const markUnreadMutation = useMarkNotificationUnread();
    const archiveMutation = useArchiveNotification();
    const deleteMutation = useDeleteNotification();

    const isOwnerOrAdmin =
        currentUser?.role === "TENANT_OWNER" || currentUser?.role === "TENANT_ADMIN";

    const severity = NOTIFICATION_SEVERITIES[notification.severity] ?? NOTIFICATION_SEVERITIES.info;
    const category = NOTIFICATION_CATEGORIES.find((c) => c.id === notification.category);

    let relativeTime = "";
    try {
        relativeTime = formatDistanceToNow(parseISO(notification.created_at), { addSuffix: true });
    } catch {
        relativeTime = notification.created_at;
    }

    const handleToggleRead = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (notification.is_read) {
            markUnreadMutation.mutate(notification.id);
        } else {
            markReadMutation.mutate(notification.id);
        }
    };

    const handleArchive = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        archiveMutation.mutate(notification.id);
    };

    const handleDelete = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        deleteMutation.mutate(notification.id);
    };

    const handleLinkClick = () => {
        if (!notification.is_read) {
            markReadMutation.mutate(notification.id);
        }
        onSelect?.();
    };

    const isUrgent =
        notification.severity === "action_required" || notification.severity === "critical";

    const footerMeta = compact
        ? notification.resource_identifier ||
          (notification.actor?.name ? `By ${notification.actor.name}` : null)
        : null;

    return (
        <div
            className={cn(
                "group relative flex items-start gap-3 transition-colors",
                compact
                    ? "px-4 py-3.5 hover:bg-surface-container-low/80"
                    : "p-4 rounded-xl border border-outline-variant/70 bg-surface-container-lowest hover:border-outline-variant hover:bg-surface-container-low/40",
                !notification.is_read &&
                    "bg-secondary/[0.035] before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-[3px] before:rounded-r-full before:bg-secondary",
            )}>
            {/* Severity Icon Badge */}
            <div
                className={cn(
                    "flex shrink-0 items-center justify-center border transition-transform duration-150 group-hover:scale-[1.03]",
                    compact ? "h-9 w-9 rounded-lg" : "h-10 w-10 rounded-xl",
                    severity.bgClass,
                    severity.borderClass,
                    severity.textClass,
                )}>
                <MaterialIcon name={severity.icon} size="md" />
            </div>

            {/* Full-Width Content Column */}
            <div className="min-w-0 flex-1">
                {/* Meta & Time Row */}
                <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        {category && (
                            <span className="inline-flex items-center gap-1 rounded bg-surface-container-high/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-on-surface-variant uppercase tracking-wider">
                                <MaterialIcon name={category.icon} size="xs" />
                                <span>{category.label}</span>
                            </span>
                        )}

                        <span
                            className={cn(
                                "inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider",
                                severity.bgClass,
                                severity.textClass,
                            )}>
                            {severity.label}
                        </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[11px] text-on-surface-variant/75 font-sans tabular-nums whitespace-nowrap">
                            {relativeTime}
                        </span>
                        {!notification.is_read && (
                            <span
                                className="h-2 w-2 rounded-full bg-secondary shrink-0"
                                title="Unread"
                            />
                        )}
                    </div>
                </div>

                {/* Title */}
                <h4
                    className={cn(
                        "font-sans font-semibold tracking-tight text-primary leading-snug",
                        compact ? "text-[13px]" : "text-sm",
                    )}>
                    {notification.title}
                </h4>

                {/* Message */}
                <p
                    className={cn(
                        "mt-0.5 font-sans text-on-surface-variant leading-relaxed",
                        compact ? "line-clamp-2 text-xs" : "text-body-sm",
                    )}>
                    {notification.message}
                </p>

                {/* Footer Row: Metadata + Quick Actions + CTA */}
                <div className="mt-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 truncate text-[11px] text-on-surface-variant/80 font-sans">
                        {compact ? (
                            footerMeta && (
                                <span className="font-mono text-[10.5px] text-on-surface-variant/80">
                                    {footerMeta}
                                </span>
                            )
                        ) : (
                            <div className="flex flex-wrap items-center gap-2">
                                {notification.actor?.name && (
                                    <span className="font-medium text-primary">
                                        Actor: {notification.actor.name}
                                    </span>
                                )}
                                {notification.resource_identifier && (
                                    <span className="font-mono text-[10.5px] text-on-surface-variant/75">
                                        ({notification.resource_identifier})
                                    </span>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                        {/* Mark Read / Unread */}
                        <button
                            type="button"
                            onClick={handleToggleRead}
                            disabled={markReadMutation.isPending || markUnreadMutation.isPending}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary disabled:opacity-40 cursor-pointer"
                            title={notification.is_read ? "Mark as unread" : "Mark as read"}
                            aria-label={notification.is_read ? "Mark as unread" : "Mark as read"}>
                            <MaterialIcon
                                name={notification.is_read ? "mark_email_unread" : "mark_email_read"}
                                size="sm"
                            />
                        </button>

                        {/* Archive */}
                        {!notification.is_archived && (
                            <button
                                type="button"
                                onClick={handleArchive}
                                disabled={archiveMutation.isPending}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary disabled:opacity-40 cursor-pointer"
                                title="Archive notification"
                                aria-label="Archive notification">
                                <MaterialIcon name="archive" size="sm" />
                            </button>
                        )}

                        {/* Delete (Full Page Only) */}
                        {!compact && (
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={deleteMutation.isPending}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-on-surface-variant transition-colors hover:bg-error-container/30 hover:text-error disabled:opacity-40 cursor-pointer"
                                title="Delete notification"
                                aria-label="Delete notification">
                                <MaterialIcon name="delete_outline" size="sm" />
                            </button>
                        )}

                        {/* Delivery Audit (Tenant Owner / Admin in Full Page) */}
                        {!compact && isOwnerOrAdmin && onViewDeliveries && (
                            <button
                                type="button"
                                onClick={() => onViewDeliveries(notification)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary cursor-pointer"
                                title="View Delivery Audit Logs"
                                aria-label="View Delivery Audit Logs">
                                <MaterialIcon name="history_edu" size="sm" />
                            </button>
                        )}

                        {notification.action_url && (
                            <>
                                <span className="mx-0.5 h-4 w-px bg-outline-variant/60" aria-hidden />
                                <Link
                                    href={notification.action_url}
                                    onClick={handleLinkClick}
                                    className={cn(
                                        "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all select-none cursor-pointer",
                                        isUrgent
                                            ? "bg-primary text-on-primary hover:opacity-90 shadow-2xs"
                                            : "border border-outline-variant bg-surface-container-lowest text-primary hover:bg-surface-container-high hover:border-outline",
                                    )}>
                                    <span>
                                        {notification.severity === "action_required" ? "Review" : "Open"}
                                    </span>
                                    <MaterialIcon name="arrow_forward" size="xs" />
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
