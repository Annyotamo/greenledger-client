"use client";

import { useState } from "react";
import Link from "next/link";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import {
    useMarkAllNotificationsRead,
    useNotifications,
} from "@/lib/notifications/hooks";
import type { NotificationCategory } from "@/lib/notifications/types";
import { useNotificationStore } from "@/stores/notification-store";
import { NotificationItem } from "./NotificationItem";
import { cn } from "@/lib/utils/cn";

interface NotificationPopoverProps {
    onClose: () => void;
}

const POPOVER_CATEGORIES: { id: "all" | NotificationCategory; label: string }[] = [
    { id: "all", label: "All" },
    { id: "approval", label: "Approvals" },
    { id: "activity", label: "Activities" },
    { id: "scope_3", label: "Scope 3" },
    { id: "security", label: "Security" },
    { id: "system", label: "System" },
];

export function NotificationPopover({ onClose }: NotificationPopoverProps) {
    const [selectedCategory, setSelectedCategory] = useState<"all" | NotificationCategory>("all");
    const unreadCount = useNotificationStore((s) => s.unreadCount);
    const connectionStatus = useNotificationStore((s) => s.connectionStatus);

    const markAllReadMutation = useMarkAllNotificationsRead();

    const { data, isLoading } = useNotifications({
        is_archived: false,
        category: selectedCategory === "all" ? undefined : selectedCategory,
        page_size: 15,
    });

    const items = data?.items || [];

    const handleMarkAllRead = () => {
        markAllReadMutation.mutate(
            selectedCategory === "all" ? {} : { category: selectedCategory },
        );
    };

    const statusLabel =
        connectionStatus === "connected"
            ? "Live"
            : connectionStatus === "reconnecting"
              ? "Reconnecting"
              : connectionStatus === "connecting"
                ? "Connecting"
                : "Offline";

    return (
        <div
            className="flex flex-col w-[436px] max-w-[calc(100vw-2rem)] rounded-xl border border-outline-variant bg-surface-container-lowest shadow-[0_18px_48px_-12px_rgba(17,24,39,0.2)] z-50 overflow-hidden"
            role="region"
            aria-label="Notification center">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-outline-variant/80 bg-surface-container-low/75 px-4 py-3">
                <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-secondary/20 bg-secondary/10 text-secondary">
                        <MaterialIcon name="notifications" size="sm" filled />
                    </span>
                    <div className="flex items-center gap-2">
                        <h3 className="font-sans text-sm font-semibold tracking-tight text-primary">
                            Notifications
                        </h3>
                        {unreadCount !== null && unreadCount > 0 && (
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 font-mono text-[10px] font-bold leading-none text-on-secondary tabular-nums">
                                {unreadCount > 99 ? "99+" : unreadCount}
                            </span>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={handleMarkAllRead}
                        disabled={markAllReadMutation.isPending || unreadCount === 0}
                        className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-secondary transition-colors hover:bg-secondary/10 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                        title="Mark all notifications as read">
                        <MaterialIcon name="done_all" size="sm" />
                        <span>Mark all read</span>
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary cursor-pointer"
                        aria-label="Close notification panel">
                        <MaterialIcon name="close" size="sm" />
                    </button>
                </div>
            </div>

            {/* Category Filter Chips — hidden scrollbar, proportional fit */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-outline-variant/60 bg-surface-container-lowest px-3.5 py-2">
                {POPOVER_CATEGORIES.map((cat) => {
                    const isActive = selectedCategory === cat.id;
                    return (
                        <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSelectedCategory(cat.id)}
                            className={cn(
                                "shrink-0 rounded-md px-2.5 py-1 font-sans text-[11px] font-medium whitespace-nowrap transition-all select-none cursor-pointer",
                                isActive
                                    ? "bg-primary text-on-primary font-semibold shadow-2xs"
                                    : "text-on-surface-variant hover:bg-surface-container-low hover:text-primary",
                            )}>
                            {cat.label}
                        </button>
                    );
                })}
            </div>

            {/* Notification List Scroll Area */}
            <div className="max-h-[400px] divide-y divide-outline-variant/50 overflow-y-auto gl-dashboard-scroll">
                {isLoading ? (
                    <div className="divide-y divide-outline-variant/40">
                        {[0, 1, 2].map((i) => (
                            <div key={i} className="flex items-start gap-3 px-4 py-3.5 animate-pulse">
                                <div className="h-9 w-9 shrink-0 rounded-lg bg-surface-container-high" />
                                <div className="flex-1 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="h-3.5 w-32 rounded bg-surface-container-high" />
                                        <div className="h-3 w-16 rounded bg-surface-container" />
                                    </div>
                                    <div className="h-3.5 w-3/4 rounded bg-surface-container-high" />
                                    <div className="h-3 w-full rounded bg-surface-container" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : items.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 px-6 text-center text-on-surface-variant">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-outline-variant/60 bg-surface-container-low mb-3">
                            <MaterialIcon name="notifications_off" size="md" className="text-on-surface-variant/70" />
                        </div>
                        <p className="font-sans text-xs font-semibold text-primary">No notifications</p>
                        <p className="text-[11px] text-on-surface-variant/80 mt-1 max-w-[240px]">
                            {selectedCategory === "all"
                                ? "You're all caught up. Real-time ESG alerts will appear here."
                                : "No active alerts found in this category."}
                        </p>
                    </div>
                ) : (
                    items.map((notification) => (
                        <NotificationItem
                            key={notification.id}
                            notification={notification}
                            compact={true}
                            onSelect={onClose}
                        />
                    ))
                )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-outline-variant/80 bg-surface-container-low/75 px-4 py-2.5">
                <div
                    className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant/70 bg-surface-container-lowest px-2 py-0.5 font-mono text-[10px] font-medium text-on-surface-variant"
                    title={`Stream status: ${connectionStatus}`}>
                    <span
                        className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            connectionStatus === "connected"
                                ? "bg-secondary"
                                : connectionStatus === "reconnecting" || connectionStatus === "connecting"
                                  ? "bg-amber-500 animate-pulse"
                                  : "bg-outline",
                        )}
                    />
                    <span>{statusLabel}</span>
                </div>

                <div className="flex items-center gap-1">
                    <Link
                        href="/settings/notifications"
                        onClick={onClose}
                        className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary"
                        title="Notification Settings">
                        <MaterialIcon name="settings" size="sm" />
                        <span>Settings</span>
                    </Link>

                    <Link
                        href="/notifications"
                        onClick={onClose}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-surface-container-high">
                        <span>View all</span>
                        <MaterialIcon name="arrow_forward" size="sm" />
                    </Link>
                </div>
            </div>
        </div>
    );
}
