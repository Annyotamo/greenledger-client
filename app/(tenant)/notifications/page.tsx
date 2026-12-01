"use client";

import { useState } from "react";
import Link from "next/link";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import {
    useMarkAllNotificationsRead,
    useNotifications,
} from "@/lib/notifications/hooks";
import {
    NOTIFICATION_CATEGORIES,
    NOTIFICATION_SEVERITIES,
} from "@/lib/notifications/constants";
import type {
    NotificationCategory,
    NotificationFilterParams,
    NotificationResponse,
    NotificationSeverity,
} from "@/lib/notifications/types";
import { useNotificationStore } from "@/stores/notification-store";
import { NotificationItem } from "@/components/notifications/NotificationItem";
import { NotificationDeliveriesModal } from "@/components/notifications/NotificationDeliveriesModal";
import { cn } from "@/lib/utils/cn";

export default function NotificationsPage() {
    const [activeTab, setActiveTab] = useState<"inbox" | "archived">("inbox");
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState<string>("all");
    const [severity, setSeverity] = useState<string>("all");
    const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">("all");
    const [page, setPage] = useState(1);
    const pageSize = 20;

    const [selectedDeliveryNotification, setSelectedDeliveryNotification] =
        useState<NotificationResponse | null>(null);

    const unreadCount = useNotificationStore((s) => s.unreadCount);
    const markAllReadMutation = useMarkAllNotificationsRead();

    // Prepare query filters
    const filterParams: NotificationFilterParams = {
        is_archived: activeTab === "archived",
        page,
        page_size: pageSize,
    };

    if (search.trim()) filterParams.search = search.trim();
    if (category !== "all") filterParams.category = category as NotificationCategory;
    if (severity !== "all") filterParams.severity = severity as NotificationSeverity;
    if (readFilter === "unread") filterParams.is_read = false;
    if (readFilter === "read") filterParams.is_read = true;

    const { data, isLoading, isError, refetch } = useNotifications(filterParams);

    const items = data?.items || [];
    const pagination = data?.pagination || { total: 0, page: 1, page_size: pageSize, total_pages: 1 };

    const handleMarkAllRead = () => {
        markAllReadMutation.mutate(
            category !== "all" ? { category: category as NotificationCategory } : {},
        );
    };

    const handleResetFilters = () => {
        setSearch("");
        setCategory("all");
        setSeverity("all");
        setReadFilter("all");
        setPage(1);
    };

    return (
        <div className="space-y-6 max-w-6xl mx-auto pb-12">
            {/* Delivery Audit Modal */}
            {selectedDeliveryNotification && (
                <NotificationDeliveriesModal
                    notification={selectedDeliveryNotification}
                    onClose={() => setSelectedDeliveryNotification(null)}
                />
            )}

            {/* Header Section */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <div className="flex items-center gap-2">
                        <h2 className="font-headline-lg text-headline-lg text-primary tracking-tight">
                            Notification Center
                        </h2>
                        {unreadCount !== null && unreadCount > 0 && (
                            <span className="flex h-6 items-center justify-center rounded-full bg-secondary px-2.5 font-mono text-xs font-bold text-on-secondary">
                                {unreadCount} unread
                            </span>
                        )}
                    </div>
                    <p className="mt-1 text-body-md text-on-surface-variant">
                        Real-time alerts, approval workflows, security notifications, and ESG audits.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <button
                        type="button"
                        onClick={handleMarkAllRead}
                        disabled={markAllReadMutation.isPending || unreadCount === 0}
                        className="inline-flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-2 font-sans text-xs font-semibold text-primary transition-colors hover:bg-surface-container-high disabled:opacity-50 cursor-pointer shadow-2xs">
                        <MaterialIcon name="done_all" size="xs" />
                        <span>Mark all as read</span>
                    </button>

                    <Link
                        href="/settings/notifications"
                        className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 font-sans text-xs font-semibold text-on-primary transition-opacity hover:opacity-90 shadow-2xs">
                        <MaterialIcon name="settings" size="xs" />
                        <span>Preferences</span>
                    </Link>
                </div>
            </div>

            {/* Navigation Tabs (Inbox vs Archived) */}
            <div className="flex items-center justify-between border-b border-outline-variant">
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab("inbox");
                            setPage(1);
                        }}
                        className={cn(
                            "relative flex items-center gap-2 px-4 py-3 font-sans text-xs font-semibold transition-all select-none cursor-pointer",
                            activeTab === "inbox"
                                ? "text-primary border-b-2 border-primary"
                                : "text-on-surface-variant hover:text-on-surface",
                        )}>
                        <MaterialIcon name="inbox" size="xs" />
                        <span>Inbox</span>
                        {unreadCount !== null && unreadCount > 0 && (
                            <span className="rounded-full bg-surface-container-high px-1.5 py-0.5 font-mono text-[10px]">
                                {unreadCount}
                            </span>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab("archived");
                            setPage(1);
                        }}
                        className={cn(
                            "relative flex items-center gap-2 px-4 py-3 font-sans text-xs font-semibold transition-all select-none cursor-pointer",
                            activeTab === "archived"
                                ? "text-primary border-b-2 border-primary"
                                : "text-on-surface-variant hover:text-on-surface",
                        )}>
                        <MaterialIcon name="archive" size="xs" />
                        <span>Archived</span>
                    </button>
                </div>

                <button
                    type="button"
                    onClick={() => refetch()}
                    className="p-2 text-on-surface-variant hover:text-primary transition-colors"
                    title="Refresh list">
                    <MaterialIcon name="refresh" size="xs" />
                </button>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-3.5 shadow-2xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {/* Search */}
                    <div className="relative">
                        <MaterialIcon
                            name="search"
                            size="xs"
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
                        />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                            placeholder="Search alerts..."
                            className="w-full rounded-lg border border-outline-variant bg-surface-container-low pl-9 pr-3 py-1.5 font-sans text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                    </div>

                    {/* Category Filter */}
                    <div>
                        <select
                            value={category}
                            onChange={(e) => {
                                setCategory(e.target.value);
                                setPage(1);
                            }}
                            className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3 py-1.5 font-sans text-xs text-on-surface focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer">
                            <option value="all">All Categories</option>
                            {NOTIFICATION_CATEGORIES.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Severity Filter */}
                    <div>
                        <select
                            value={severity}
                            onChange={(e) => {
                                setSeverity(e.target.value);
                                setPage(1);
                            }}
                            className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3 py-1.5 font-sans text-xs text-on-surface focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer">
                            <option value="all">All Severities</option>
                            {Object.values(NOTIFICATION_SEVERITIES).map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Read Status Filter */}
                    <div className="flex rounded-lg border border-outline-variant bg-surface-container-low p-0.5">
                        <button
                            type="button"
                            onClick={() => {
                                setReadFilter("all");
                                setPage(1);
                            }}
                            className={cn(
                                "flex-1 rounded-md py-1 text-center font-sans text-xs font-medium transition-all select-none cursor-pointer",
                                readFilter === "all"
                                    ? "bg-white text-primary shadow-2xs font-semibold"
                                    : "text-on-surface-variant hover:text-on-surface",
                            )}>
                            All
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setReadFilter("unread");
                                setPage(1);
                            }}
                            className={cn(
                                "flex-1 rounded-md py-1 text-center font-sans text-xs font-medium transition-all select-none cursor-pointer",
                                readFilter === "unread"
                                    ? "bg-white text-primary shadow-2xs font-semibold"
                                    : "text-on-surface-variant hover:text-on-surface",
                            )}>
                            Unread
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setReadFilter("read");
                                setPage(1);
                            }}
                            className={cn(
                                "flex-1 rounded-md py-1 text-center font-sans text-xs font-medium transition-all select-none cursor-pointer",
                                readFilter === "read"
                                    ? "bg-white text-primary shadow-2xs font-semibold"
                                    : "text-on-surface-variant hover:text-on-surface",
                            )}>
                            Read
                        </button>
                    </div>
                </div>

                {/* Reset Filters CTA if any filter active */}
                {(search || category !== "all" || severity !== "all" || readFilter !== "all") && (
                    <div className="flex items-center justify-between pt-1 border-t border-outline-variant/40 text-xs">
                        <span className="text-on-surface-variant">Active filters applied</span>
                        <button
                            type="button"
                            onClick={handleResetFilters}
                            className="font-semibold text-secondary hover:underline cursor-pointer">
                            Reset filters
                        </button>
                    </div>
                )}
            </div>

            {/* Notification Card List */}
            <div className="space-y-2.5">
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-20 text-on-surface-variant gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-secondary border-t-transparent" />
                        <span className="text-xs font-medium">Loading notifications...</span>
                    </div>
                ) : isError ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center text-error rounded-xl border border-error/30 bg-surface-container-lowest">
                        <MaterialIcon name="error_outline" size="md" className="mb-2" />
                        <p className="text-sm font-semibold">Failed to load notifications</p>
                        <p className="text-xs text-on-surface-variant mt-1">
                            An error occurred while communicating with the notification server.
                        </p>
                        <button
                            type="button"
                            onClick={() => refetch()}
                            className="mt-3 rounded-lg border border-outline-variant bg-surface-container-low px-4 py-1.5 text-xs font-semibold text-primary hover:bg-surface-container-high transition-colors">
                            Try Again
                        </button>
                    </div>
                ) : items.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center text-on-surface-variant rounded-xl border border-outline-variant bg-surface-container-lowest">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-container-high mb-3">
                            <MaterialIcon name="notifications_off" size="md" className="text-on-surface-variant/70" />
                        </div>
                        <p className="font-sans text-sm font-bold text-primary">No notifications found</p>
                        <p className="text-xs text-on-surface-variant max-w-sm mt-1">
                            {activeTab === "archived"
                                ? "You have no archived alerts matching your current filters."
                                : "No notifications match your active search and filter criteria."}
                        </p>
                    </div>
                ) : (
                    items.map((notification) => (
                        <NotificationItem
                            key={notification.id}
                            notification={notification}
                            compact={false}
                            onViewDeliveries={(n) => setSelectedDeliveryNotification(n)}
                        />
                    ))
                )}
            </div>

            {/* Pagination Controls */}
            {pagination.total_pages > 1 && (
                <div className="flex items-center justify-between border-t border-outline-variant pt-4 text-xs font-sans">
                    <p className="text-on-surface-variant">
                        Showing{" "}
                        <span className="font-semibold text-primary">
                            {(page - 1) * pageSize + 1}
                        </span>{" "}
                        to{" "}
                        <span className="font-semibold text-primary">
                            {Math.min(page * pageSize, pagination.total)}
                        </span>{" "}
                        of <span className="font-semibold text-primary">{pagination.total}</span>{" "}
                        alerts
                    </p>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            disabled={page <= 1}
                            className="inline-flex items-center gap-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-semibold text-primary hover:bg-surface-container-high disabled:opacity-40 transition-colors cursor-pointer">
                            <MaterialIcon name="chevron_left" size="xs" />
                            <span>Previous</span>
                        </button>

                        <span className="font-mono text-xs text-on-surface-variant px-2">
                            Page {page} of {pagination.total_pages}
                        </span>

                        <button
                            type="button"
                            onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))}
                            disabled={page >= pagination.total_pages}
                            className="inline-flex items-center gap-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-semibold text-primary hover:bg-surface-container-high disabled:opacity-40 transition-colors cursor-pointer">
                            <span>Next</span>
                            <MaterialIcon name="chevron_right" size="xs" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
