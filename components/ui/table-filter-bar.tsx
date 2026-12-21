"use client";

import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { cn } from "@/lib/utils/cn";

export interface TableFilterOption {
    label: string;
    value: string;
}

export interface TableFilterConfig {
    id: string;
    label: string;
    allLabel: string;
    value: string;
    options: TableFilterOption[];
    onChange: (value: string) => void;
}

export interface TableFilterBarProps {
    filters: TableFilterConfig[];
    onClearAll?: () => void;
    className?: string;
}

/**
 * Minimal, always-visible inline filter strip for table card headers.
 * Designed for Clarity ESG tables so users never have to toggle a separate drawer.
 */
export function TableFilterBar({ filters, onClearAll, className }: TableFilterBarProps) {
    const activeCount = filters.filter((f) => Boolean(f.value)).length;

    return (
        <div
            className={cn(
                "flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/60 bg-surface-container-low/40 px-4 py-2.5",
                className,
            )}>
            <div className="flex flex-wrap items-center gap-2">
                {filters.map((filter) => {
                    const isActive = Boolean(filter.value);
                    return (
                        <div key={filter.id} className="relative">
                            <select
                                aria-label={filter.label}
                                value={filter.value}
                                onChange={(e) => filter.onChange(e.target.value)}
                                className={cn(
                                    "h-8 appearance-none rounded-md border pl-2.5 pr-7 font-sans text-xs transition-colors outline-none cursor-pointer focus:border-primary focus:ring-1 focus:ring-primary/20",
                                    isActive
                                        ? "border-primary/40 bg-primary/[0.04] font-semibold text-primary"
                                        : "border-outline-variant/80 bg-white font-medium text-on-surface-variant hover:border-outline hover:text-on-surface",
                                )}>
                                <option value="">{filter.allLabel}</option>
                                {filter.options.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                            <MaterialIcon
                                name="expand_more"
                                size="xs"
                                className={cn(
                                    "pointer-events-none absolute right-2 top-1/2 -translate-y-1/2",
                                    isActive ? "text-primary" : "text-on-surface-variant/70",
                                )}
                            />
                        </div>
                    );
                })}
            </div>

            {activeCount > 0 && onClearAll && (
                <button
                    type="button"
                    onClick={onClearAll}
                    className="inline-flex h-7 items-center gap-1 rounded-md px-2 font-sans text-xs font-medium text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary cursor-pointer">
                    <MaterialIcon name="close" size="xs" />
                    <span>Clear{activeCount > 1 ? ` (${activeCount})` : ""}</span>
                </button>
            )}
        </div>
    );
}
