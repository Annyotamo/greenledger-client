import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils/cn";

export interface SkeletonProps {
    className?: string;
}

/**
 * Calm Clarity ESG shimmer placeholder block.
 * Matches tonal layering (#e7e8e9) with subtle pulse for zero-jank loading states.
 */
export function Skeleton({ className }: SkeletonProps) {
    return (
        <div
            aria-hidden
            className={cn("animate-pulse rounded-md bg-surface-container-high/85", className)}
        />
    );
}

export interface TableSkeletonRowsProps {
    rows?: number;
    columns: number;
    cellClassName?: string;
}

const WIDTH_CYCLE = ["w-3/4", "w-1/2", "w-4/5", "w-2/3", "w-3/5"] as const;

/**
 * Drop-in skeleton rows rendered inside `<TableBody>` while initial data loads
 * or during filter / pagination refetches so table height stays steady (zero CLS).
 */
export function TableSkeletonRows({
    rows = 6,
    columns,
    cellClassName = "py-3 px-3",
}: TableSkeletonRowsProps) {
    return (
        <>
            {Array.from({ length: rows }, (_, rowIdx) => (
                <TableRow
                    key={`skeleton-row-${rowIdx}`}
                    className="border-b border-slate-100 last:border-none hover:bg-transparent">
                    {Array.from({ length: columns }, (_, colIdx) => (
                        <TableCell key={`skeleton-cell-${rowIdx}-${colIdx}`} className={cellClassName}>
                            <Skeleton
                                className={cn(
                                    "h-3.5",
                                    colIdx === columns - 1
                                        ? "mx-auto w-5"
                                        : WIDTH_CYCLE[(rowIdx + colIdx) % WIDTH_CYCLE.length],
                                )}
                            />
                        </TableCell>
                    ))}
                </TableRow>
            ))}
        </>
    );
}

export interface KpiSummarySkeletonProps {
    count?: number;
    className?: string;
}

/**
 * Skeleton placeholder matching 4-card Clarity ESG KPI summary rows.
 * Prevents flashing `0` totals before initial API responses arrive.
 */
export function KpiSummarySkeleton({ count = 4, className }: KpiSummarySkeletonProps) {
    return (
        <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4", className)}>
            {Array.from({ length: count }, (_, idx) => (
                <div
                    key={`kpi-skeleton-${idx}`}
                    className="rounded-lg border border-outline-variant bg-surface-container-lowest p-5 space-y-3">
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className="h-7 w-24" />
                    <Skeleton className="h-2.5 w-36" />
                </div>
            ))}
        </div>
    );
}

/**
 * Full-page skeleton for entity detail screens (breadcrumb + hero + tabs + body cards).
 */
export function DetailPageSkeleton({ className }: { className?: string }) {
    return (
        <div className={cn("max-w-5xl mx-auto py-8 px-container-margin space-y-6", className)}>
            <div className="flex items-center gap-2">
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-3.5 w-40" />
            </div>

            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div className="space-y-2.5">
                    <div className="flex items-center gap-2.5">
                        <Skeleton className="h-8 w-72" />
                        <Skeleton className="h-6 w-20 rounded-md" />
                        <Skeleton className="h-6 w-24 rounded-md" />
                    </div>
                    <Skeleton className="h-3.5 w-80" />
                </div>
                <div className="flex gap-2">
                    <Skeleton className="h-9 w-28 rounded-lg" />
                    <Skeleton className="h-9 w-20 rounded-lg" />
                </div>
            </div>

            <div className="flex gap-2">
                <Skeleton className="h-9 w-36 rounded-lg" />
                <Skeleton className="h-9 w-28 rounded-lg" />
                <Skeleton className="h-9 w-28 rounded-lg" />
            </div>

            <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6 space-y-5">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {Array.from({ length: 6 }, (_, idx) => (
                        <div key={`detail-field-${idx}`} className="space-y-2">
                            <Skeleton className="h-3 w-24" />
                            <Skeleton className="h-10 w-full rounded-lg" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

/**
 * Full-page skeleton for create / edit forms with stacked section cards.
 */
export function FormPageSkeleton({ className }: { className?: string }) {
    return (
        <div className={cn("max-w-4xl mx-auto py-8 px-container-margin space-y-6", className)}>
            <div className="flex items-center gap-2">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-3.5 w-16" />
            </div>

            <div className="space-y-2">
                <Skeleton className="h-8 w-64" />
                <Skeleton className="h-4 w-96 max-w-full" />
            </div>

            <KpiSummarySkeleton count={4} />

            {Array.from({ length: 2 }, (_, sectionIdx) => (
                <div
                    key={`form-section-${sectionIdx}`}
                    className="rounded-xl border border-outline-variant bg-surface-container-lowest overflow-hidden">
                    <div className="flex items-center gap-3 border-b border-outline-variant bg-surface-container-low px-5 py-4">
                        <Skeleton className="h-10 w-10 rounded-lg" />
                        <div className="space-y-1.5">
                            <Skeleton className="h-4 w-36" />
                            <Skeleton className="h-3 w-56" />
                        </div>
                    </div>
                    <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
                        {Array.from({ length: 4 }, (_, idx) => (
                            <div key={`field-${sectionIdx}-${idx}`} className="space-y-2">
                                <Skeleton className="h-3 w-28" />
                                <Skeleton className="h-10 w-full rounded-lg" />
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
