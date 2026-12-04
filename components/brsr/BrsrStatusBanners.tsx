"use client";

import { MaterialIcon } from "@/components/icons/MaterialIcon";

interface BrsrStatusBannersProps {
    readOnly?: boolean;
    readOnlyReason?: string | null;
    errorMessage?: string | null;
    onDismissError?: () => void;
    unsavedDocumentsWarning?: boolean;
}

/**
 * Shared read-only RBAC / period-lock, API error, and unsaved-documents banners across BRSR workspace tabs.
 */
export function BrsrStatusBanners({
    readOnly = false,
    readOnlyReason = null,
    errorMessage = null,
    onDismissError,
    unsavedDocumentsWarning = false,
}: BrsrStatusBannersProps) {
    if (!((readOnly && readOnlyReason) || errorMessage || unsavedDocumentsWarning)) {
        return null;
    }

    return (
        <div className="space-y-2.5">
            {readOnly && readOnlyReason && (
                <div className="flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-4 py-2.5 text-xs text-on-surface-variant">
                    <MaterialIcon name="lock" size="sm" className="shrink-0" />
                    <span>{readOnlyReason}</span>
                </div>
            )}

            {unsavedDocumentsWarning && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                    <MaterialIcon name="warning" size="sm" className="text-amber-700 shrink-0" />
                    <span>
                        You have unsaved supporting document attachments. Save the current section before exporting PDFs so your attachments are included in the report.
                    </span>
                </div>
            )}

            {errorMessage && (
                <div
                    role="alert"
                    className="flex items-center justify-between gap-2 rounded-lg border border-error/30 bg-error-container/20 px-4 py-2.5 text-xs text-error">
                    <div className="flex items-center gap-2">
                        <MaterialIcon name="error" size="sm" className="shrink-0" />
                        <span>{errorMessage}</span>
                    </div>
                    {onDismissError && (
                        <button
                            type="button"
                            onClick={onDismissError}
                            className="font-semibold underline cursor-pointer shrink-0">
                            Dismiss
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
