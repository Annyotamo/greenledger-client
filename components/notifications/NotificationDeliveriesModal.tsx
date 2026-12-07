"use client";

import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Portal } from "@/components/ui/portal";
import { useNotificationDeliveries } from "@/lib/notifications/hooks";
import type { NotificationResponse } from "@/lib/notifications/types";
import { cn } from "@/lib/utils/cn";

interface NotificationDeliveriesModalProps {
    notification: NotificationResponse;
    onClose: () => void;
}

const STATUS_VARIANTS: Record<string, { label: string; textClass: string; bgClass: string }> = {
    sent: { label: "Delivered", textClass: "text-secondary", bgClass: "bg-secondary-container/20" },
    pending: { label: "Pending", textClass: "text-amber-500", bgClass: "bg-amber-500/10" },
    processing: { label: "Processing", textClass: "text-blue-500", bgClass: "bg-blue-500/10" },
    failed: { label: "Failed", textClass: "text-error", bgClass: "bg-error-container/20" },
    skipped: { label: "Skipped", textClass: "text-on-surface-variant", bgClass: "bg-surface-container-high" },
    dead_letter: { label: "Dead Letter", textClass: "text-error font-bold", bgClass: "bg-error/10" },
};

export function NotificationDeliveriesModal({
    notification,
    onClose,
}: NotificationDeliveriesModalProps) {
    const { data: deliveries = [], isLoading, isError } = useNotificationDeliveries(notification.id);

    return (
        <Portal lockScroll onEscape={onClose}>
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delivery-modal-title">
            <div className="flex w-full max-w-2xl flex-col rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-2xl overflow-hidden animate-fade-up">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-outline-variant bg-surface-container-low px-6 py-4">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-container-high text-primary font-bold">
                            <MaterialIcon name="history_edu" size="sm" />
                        </div>
                        <div>
                            <h3 id="delivery-modal-title" className="font-sans text-sm font-bold text-primary">
                                Delivery Audit Ledger
                            </h3>
                            <p className="text-xs text-on-surface-variant truncate max-w-md">
                                {notification.title}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-full p-1.5 text-on-surface-variant hover:bg-surface-container-high transition-colors"
                        aria-label="Close delivery audit dialog">
                        <MaterialIcon name="close" size="sm" />
                    </button>
                </div>

                {/* Body Content */}
                <div className="max-h-[60vh] divide-y divide-outline-variant/60 overflow-y-auto p-6 space-y-4 gl-dashboard-scroll">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-12 text-on-surface-variant gap-2">
                            <div className="h-6 w-6 animate-spin rounded-full border-2 border-secondary border-t-transparent" />
                            <span className="text-xs">Loading delivery audit records...</span>
                        </div>
                    ) : isError ? (
                        <div className="flex flex-col items-center justify-center py-8 text-center text-error">
                            <MaterialIcon name="error_outline" size="md" className="mb-2" />
                            <p className="text-sm font-semibold">Unable to fetch delivery logs</p>
                            <p className="text-xs text-on-surface-variant mt-1">
                                You might lack sufficient permissions (TENANT_OWNER or TENANT_ADMIN required).
                            </p>
                        </div>
                    ) : deliveries.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-8 text-center text-on-surface-variant">
                            <MaterialIcon name="inbox" size="md" className="mb-1 text-on-surface-variant/60" />
                            <p className="text-xs">No delivery ledger records found for this notification.</p>
                        </div>
                    ) : (
                        deliveries.map((delivery) => {
                            const statusMeta = STATUS_VARIANTS[delivery.status] ?? {
                                label: delivery.status,
                                textClass: "text-on-surface",
                                bgClass: "bg-surface-container",
                            };

                            return (
                                <div
                                    key={delivery.id}
                                    className="pt-4 first:pt-0 space-y-2 text-xs font-sans">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="inline-flex items-center gap-1 rounded bg-surface-container-high px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-primary">
                                                <MaterialIcon
                                                    name={delivery.channel === "email" ? "mail" : "notifications"}
                                                    size="xs"
                                                />
                                                {delivery.channel}
                                            </span>
                                            <span
                                                className={cn(
                                                    "inline-flex items-center rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase",
                                                    statusMeta.bgClass,
                                                    statusMeta.textClass,
                                                )}>
                                                {statusMeta.label}
                                            </span>
                                        </div>

                                        <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                                            Attempt {delivery.attempt_count} / {delivery.max_attempts}
                                        </span>
                                    </div>

                                    {/* Recipient and Timestamp */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-on-surface-variant bg-surface-container-low p-2.5 rounded-lg border border-outline-variant/40">
                                        <div>
                                            <span className="text-on-surface-variant/70">Recipient: </span>
                                            <span className="font-medium text-primary font-mono text-[10px]">
                                                {delivery.recipient_address || "In-App Principal"}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-on-surface-variant/70">Delivered At: </span>
                                            <span className="font-medium text-primary">
                                                {delivery.delivered_at
                                                    ? new Date(delivery.delivered_at).toLocaleString()
                                                    : "—"}
                                            </span>
                                        </div>
                                        {delivery.next_retry_at && (
                                            <div>
                                                <span className="text-on-surface-variant/70">Next Retry: </span>
                                                <span className="font-medium text-amber-600">
                                                    {new Date(delivery.next_retry_at).toLocaleString()}
                                                </span>
                                            </div>
                                        )}
                                        {delivery.digest_frequency !== "immediate" && (
                                            <div>
                                                <span className="text-on-surface-variant/70">Digest Mode: </span>
                                                <span className="font-medium capitalize text-primary">
                                                    {delivery.digest_frequency}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Error or response snippet */}
                                    {delivery.last_error && (
                                        <div className="rounded-lg bg-error-container/20 p-2.5 text-error text-[11px] border border-error/20">
                                            <p className="font-bold">Error:</p>
                                            <p className="font-mono text-[10px] break-all">{delivery.last_error}</p>
                                        </div>
                                    )}

                                    {delivery.provider_response && (
                                        <details className="text-[10px] text-on-surface-variant">
                                            <summary className="cursor-pointer font-medium hover:text-primary">
                                                Provider Metadata
                                            </summary>
                                            <pre className="mt-1 p-2 rounded bg-surface-container-high font-mono text-[9px] overflow-x-auto">
                                                {JSON.stringify(delivery.provider_response, null, 2)}
                                            </pre>
                                        </details>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end border-t border-outline-variant bg-surface-container-low px-6 py-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-1.5 text-xs font-semibold text-primary hover:bg-surface-container-high transition-colors">
                        Close
                    </button>
                </div>
            </div>
        </div>
        </Portal>
    );
}
