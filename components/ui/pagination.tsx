"use client";

import { useMemo } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { cn } from "@/lib/utils/cn";

export interface PaginationProps {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    onPageSizeChange?: (pageSize: number) => void;
    pageSizeOptions?: number[];
    itemLabel?: string;
    isFetching?: boolean;
    className?: string;
}

function buildPageRange(current: number, total: number): Array<number | "ellipsis"> {
    if (total <= 7) {
        return Array.from({ length: total }, (_, idx) => idx + 1);
    }

    const pages: Array<number | "ellipsis"> = [1];

    if (current > 3) {
        pages.push("ellipsis");
    }

    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);

    for (let p = start; p <= end; p++) {
        pages.push(p);
    }

    if (current < total - 2) {
        pages.push("ellipsis");
    }

    pages.push(total);
    return pages;
}

/**
 * Shared Clarity ESG pagination footer for server-paginated tables across the application.
 */
export function Pagination({
    page,
    pageSize,
    total,
    totalPages,
    onPageChange,
    onPageSizeChange,
    pageSizeOptions = [10, 15, 25, 50],
    itemLabel = "items",
    isFetching = false,
    className,
}: PaginationProps) {
    const safeTotalPages = Math.max(1, totalPages);
    const safePage = Math.min(Math.max(1, page), safeTotalPages);

    const startItem = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
    const endItem = total === 0 ? 0 : Math.min(safePage * pageSize, total);

    const pages = useMemo(() => buildPageRange(safePage, safeTotalPages), [safePage, safeTotalPages]);

    const canPrev = safePage > 1 && !isFetching;
    const canNext = safePage < safeTotalPages && !isFetching;

    return (
        <nav
            aria-label="Pagination"
            className={cn(
                "flex flex-col gap-3 border-t border-outline-variant bg-surface-container-low/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
                className,
            )}>
            {/* Left: Range summary + optional page size selector */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-sans text-on-surface-variant">
                <span className="tabular-nums">
                    {total === 0 ? (
                        <>No {itemLabel}</>
                    ) : (
                        <>
                            Showing{" "}
                            <span className="font-semibold text-primary">
                                {startItem.toLocaleString()}–{endItem.toLocaleString()}
                            </span>{" "}
                            of <span className="font-semibold text-primary">{total.toLocaleString()}</span>{" "}
                            {itemLabel}
                        </>
                    )}
                </span>

                {onPageSizeChange && (
                    <div className="flex items-center gap-1.5 border-l border-outline-variant pl-3">
                        <label htmlFor="pagination-page-size" className="text-[11px] text-on-surface-variant">
                            Rows
                        </label>
                        <select
                            id="pagination-page-size"
                            value={pageSize}
                            disabled={isFetching}
                            onChange={(e) => onPageSizeChange(Number(e.target.value))}
                            className="h-7 rounded-md border border-outline-variant bg-white px-2 font-mono text-[11px] font-medium text-on-surface outline-none transition focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50 cursor-pointer">
                            {pageSizeOptions.map((size) => (
                                <option key={size} value={size}>
                                    {size}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            {/* Right: Navigation controls */}
            <div className="flex items-center gap-1">
                <button
                    type="button"
                    disabled={!canPrev}
                    onClick={() => onPageChange(safePage - 1)}
                    aria-label="Previous page"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-outline-variant bg-white text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer">
                    <MaterialIcon name="chevron_left" size="sm" />
                </button>

                {pages.map((entry, idx) =>
                    entry === "ellipsis" ? (
                        <span
                            key={`ellipsis-${idx}`}
                            className="inline-flex h-8 w-7 items-center justify-center font-mono text-xs text-on-surface-variant select-none">
                            …
                        </span>
                    ) : (
                        <button
                            key={entry}
                            type="button"
                            disabled={isFetching}
                            onClick={() => onPageChange(entry)}
                            aria-label={`Page ${entry}`}
                            aria-current={entry === safePage ? "page" : undefined}
                            className={cn(
                                "inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer disabled:cursor-not-allowed",
                                entry === safePage
                                    ? "bg-primary text-on-primary shadow-2xs"
                                    : "border border-transparent bg-transparent text-on-surface-variant hover:border-outline-variant hover:bg-white hover:text-primary",
                            )}>
                            {entry}
                        </button>
                    ),
                )}

                <button
                    type="button"
                    disabled={!canNext}
                    onClick={() => onPageChange(safePage + 1)}
                    aria-label="Next page"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-outline-variant bg-white text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer">
                    <MaterialIcon name="chevron_right" size="sm" />
                </button>
            </div>
        </nav>
    );
}
