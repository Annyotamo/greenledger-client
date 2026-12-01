"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { NOTIFICATION_SEVERITIES } from "@/lib/notifications/constants";
import { type ActiveToastItem, useNotificationStore } from "@/stores/notification-store";
import { cn } from "@/lib/utils/cn";

function ToastItem({ item }: { item: ActiveToastItem }) {
    const dismissToast = useNotificationStore((s) => s.dismissToast);
    const { notification } = item;
    const severity = NOTIFICATION_SEVERITIES[notification.severity] ?? NOTIFICATION_SEVERITIES.info;

    useEffect(() => {
        const timeoutMs =
            notification.severity === "critical"
                ? 12000
                : notification.severity === "action_required"
                  ? 8000
                  : 5000;

        const timer = setTimeout(() => {
            dismissToast(item.id);
        }, timeoutMs);

        return () => clearTimeout(timer);
    }, [item.id, notification.severity, dismissToast]);

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: -16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.92 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className={cn(
                "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border bg-surface-container-lowest p-3.5 shadow-xl transition-all",
                severity.borderClass,
            )}>
            {/* Severity Icon Pill */}
            <div
                className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-bold",
                    severity.bgClass,
                    severity.textClass,
                )}>
                <MaterialIcon name={severity.icon} size="sm" />
            </div>

            {/* Content Body */}
            <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-sans text-xs font-bold text-primary">
                        {notification.title}
                    </p>
                    <span
                        className={cn(
                            "inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider",
                            severity.bgClass,
                            severity.textClass,
                        )}>
                        {severity.label}
                    </span>
                </div>

                <p className="line-clamp-2 font-sans text-xs text-on-surface-variant leading-relaxed">
                    {notification.message}
                </p>

                {/* Actor & Action CTA */}
                <div className="flex items-center justify-between pt-1">
                    {notification.actor?.name ? (
                        <span className="truncate text-[10px] text-on-surface-variant/70 font-sans">
                            By {notification.actor.name}
                        </span>
                    ) : <span />}

                    {notification.action_url && (
                        <Link
                            href={notification.action_url}
                            onClick={() => dismissToast(item.id)}
                            className={cn(
                                "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-all",
                                notification.severity === "action_required" || notification.severity === "critical"
                                    ? "bg-primary text-on-primary hover:opacity-90 shadow-2xs"
                                    : "text-secondary hover:underline",
                            )}>
                            <span>
                                {notification.severity === "action_required" ? "Review" : "View"}
                            </span>
                            <MaterialIcon name="arrow_forward" size="xs" />
                        </Link>
                    )}
                </div>
            </div>

            {/* Dismiss Button */}
            <button
                type="button"
                onClick={() => dismissToast(item.id)}
                className="shrink-0 rounded p-1 text-on-surface-variant/60 transition-colors hover:bg-surface-container-high hover:text-on-surface"
                aria-label="Dismiss notification">
                <MaterialIcon name="close" size="xs" />
            </button>
        </motion.div>
    );
}

export function NotificationToastContainer() {
    const toasts = useNotificationStore((s) => s.toasts);

    return (
        <div
            aria-live="polite"
            aria-atomic="true"
            className="pointer-events-none fixed top-4 right-4 z-50 flex flex-col items-end gap-2.5">
            <AnimatePresence mode="popLayout">
                {toasts.map((toast) => (
                    <ToastItem key={toast.id} item={toast} />
                ))}
            </AnimatePresence>
        </div>
    );
}
