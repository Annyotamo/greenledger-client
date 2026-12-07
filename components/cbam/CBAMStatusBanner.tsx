"use client";

import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { useCbamStore } from "@/stores/cbam-store";

interface CBAMStatusBannerProps {
    queryErrorMessage?: string | null;
}

export function CBAMStatusBanner({ queryErrorMessage }: CBAMStatusBannerProps) {
    const banner = useCbamStore((s) => s.banner);
    const clearBanner = useCbamStore((s) => s.clearBanner);

    if (!banner && !queryErrorMessage) return null;

    return (
        <div className="space-y-2">
            {queryErrorMessage && (
                <div
                    role="alert"
                    className="flex items-center justify-between gap-3 rounded-xl border border-error/30 bg-error-container/90 px-4 py-3 font-sans text-xs font-medium text-on-error-container shadow-sm">
                    <div className="flex items-center gap-2">
                        <MaterialIcon name="warning" size="sm" />
                        <span>{queryErrorMessage}</span>
                    </div>
                </div>
            )}

            {banner && (
                <div
                    role={banner.type === "error" ? "alert" : "status"}
                    className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 font-sans text-xs font-medium shadow-md border animate-in slide-in-from-top-2 duration-200 ${
                        banner.type === "success"
                            ? "bg-secondary-container/90 text-on-secondary-container border-secondary/30"
                            : "bg-error-container/90 text-on-error-container border-error/30"
                    }`}>
                    <div className="flex items-center gap-2">
                        <MaterialIcon
                            name={banner.type === "success" ? "check_circle" : "error"}
                            size="sm"
                        />
                        <span>{banner.message}</span>
                    </div>
                    <button
                        type="button"
                        onClick={clearBanner}
                        aria-label="Dismiss notification"
                        className="rounded p-0.5 hover:bg-black/5 transition-colors cursor-pointer">
                        <MaterialIcon name="close" size="xs" />
                    </button>
                </div>
            )}
        </div>
    );
}
