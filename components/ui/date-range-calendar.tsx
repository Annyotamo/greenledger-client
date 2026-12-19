"use client";

import {
    addDays,
    addMonths,
    differenceInCalendarDays,
    format,
    isAfter,
    isBefore,
    isSameDay,
    isSameMonth,
    isToday,
    startOfDay,
    startOfMonth,
    startOfWeek,
    subMonths,
} from "date-fns";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { CustomSelect } from "@/components/ui/select";
import { cn } from "@/lib/utils/cn";

export interface DateRangeCalendarProps {
    startDate: Date | null;
    endDate: Date | null;
    onRangeChange: (start: Date | null, end: Date | null) => void;
    error?: boolean;
    className?: string;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

const MONTH_OPTIONS = [
    { label: "January", value: "0" },
    { label: "February", value: "1" },
    { label: "March", value: "2" },
    { label: "April", value: "3" },
    { label: "May", value: "4" },
    { label: "June", value: "5" },
    { label: "July", value: "6" },
    { label: "August", value: "7" },
    { label: "September", value: "8" },
    { label: "October", value: "9" },
    { label: "November", value: "10" },
    { label: "December", value: "11" },
];

function buildMonthGrid(monthDate: Date): Array<Date | null> {
    const firstOfMonth = startOfMonth(monthDate);
    const gridStart = startOfWeek(firstOfMonth, { weekStartsOn: 0 });
    return Array.from({ length: 42 }, (_, idx) => {
        const day = addDays(gridStart, idx);
        return isSameMonth(day, monthDate) ? day : null;
    });
}

function normalizePair(a: Date, b: Date): [Date, Date] {
    const da = startOfDay(a);
    const db = startOfDay(b);
    return isAfter(da, db) ? [db, da] : [da, db];
}

interface MonthGridProps {
    month: Date;
    visualStart: Date | null;
    visualEnd: Date | null;
    hoveredDate: Date | null;
    isPreviewing: boolean;
    onDayPointerDown: (day: Date) => void;
    onDayPointerEnter: (day: Date) => void;
    onDayClick: (day: Date) => void;
}

function MonthGrid({
    month,
    visualStart,
    visualEnd,
    hoveredDate,
    isPreviewing,
    onDayPointerDown,
    onDayPointerEnter,
    onDayClick,
}: MonthGridProps) {
    const cells = useMemo(() => buildMonthGrid(month), [month]);

    // Trim trailing completely empty week row (6th row) for crisp compact height
    const lastWeekEmpty = cells.slice(35).every((c) => c === null);
    const visibleCells = lastWeekEmpty ? cells.slice(0, 35) : cells;

    const hasDistinctRange =
        visualStart !== null && visualEnd !== null && !isSameDay(visualStart, visualEnd);

    return (
        <div className="w-full min-w-0">
            <div className="mb-2.5 text-center font-sans text-sm font-semibold text-primary">
                {format(month, "MMMM yyyy")}
            </div>

            <div className="mb-1.5 grid grid-cols-7 text-center">
                {WEEKDAYS.map((weekday) => (
                    <span
                        key={weekday}
                        className="py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                        {weekday}
                    </span>
                ))}
            </div>

            <div className="grid grid-cols-7 gap-y-1">
                {visibleCells.map((day, idx) => {
                    if (!day) {
                        return <div key={`empty-${idx}`} className="h-9" aria-hidden />;
                    }

                    const isStart = visualStart !== null && isSameDay(day, visualStart);
                    const isEnd = visualEnd !== null && isSameDay(day, visualEnd);
                    const isEndpoint = isStart || isEnd;
                    const isBetween =
                        hasDistinctRange &&
                        visualStart !== null &&
                        visualEnd !== null &&
                        isAfter(day, visualStart) &&
                        isBefore(day, visualEnd);
                    const isHovered = hoveredDate !== null && isSameDay(day, hoveredDate);
                    const today = isToday(day);

                    const bandClass = cn(
                        "relative flex h-9 w-full items-center justify-center transition-colors duration-100",
                        isBetween && (isPreviewing ? "bg-secondary-container/30" : "bg-secondary-container/45"),
                        hasDistinctRange &&
                            isStart &&
                            (isPreviewing
                                ? "bg-gradient-to-r from-transparent from-50% to-secondary-container/30 to-50%"
                                : "bg-gradient-to-r from-transparent from-50% to-secondary-container/45 to-50%"),
                        hasDistinctRange &&
                            isEnd &&
                            (isPreviewing
                                ? "bg-gradient-to-r from-secondary-container/30 from-50% to-transparent to-50%"
                                : "bg-gradient-to-r from-secondary-container/45 from-50% to-transparent to-50%"),
                    );

                    const buttonClass = cn(
                        "relative z-10 flex h-9 w-9 items-center justify-center rounded-full font-sans text-[13px] tabular-nums transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        isEndpoint
                            ? "bg-primary font-semibold text-on-primary shadow-2xs"
                            : isBetween
                              ? "font-medium text-on-secondary-container hover:bg-secondary-container/70"
                              : isHovered
                                ? "bg-surface-container-high font-medium text-primary ring-1 ring-primary/30"
                                : "font-medium text-on-surface hover:bg-surface-container-high",
                    );

                    return (
                        <div key={day.toISOString()} className={bandClass}>
                            <button
                                type="button"
                                onPointerDown={(e) => {
                                    if (e.button !== 0) return;
                                    e.preventDefault();
                                    onDayPointerDown(day);
                                }}
                                onPointerEnter={() => onDayPointerEnter(day)}
                                onClick={() => onDayClick(day)}
                                aria-label={format(day, "PPP")}
                                aria-pressed={isEndpoint || isBetween}
                                className={buttonClass}>
                                <span>{format(day, "d")}</span>
                                {today && !isEndpoint && (
                                    <span
                                        className="absolute bottom-1 h-1 w-1 rounded-full bg-secondary"
                                        aria-hidden
                                    />
                                )}
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

/**
 * Single Airbnb-style interactive dual-month range calendar.
 * Supports both click-to-select (start → hover preview → end) and click-and-drag selection.
 */
export function DateRangeCalendar({
    startDate,
    endDate,
    onRangeChange,
    error = false,
    className,
}: DateRangeCalendarProps) {
    const normalizedStart = useMemo(() => (startDate ? startOfDay(startDate) : null), [startDate]);
    const normalizedEnd = useMemo(() => (endDate ? startOfDay(endDate) : null), [endDate]);

    const [viewMonth, setViewMonth] = useState<Date>(() =>
        startOfMonth(normalizedStart ?? new Date()),
    );
    const [pendingStart, setPendingStart] = useState<Date | null>(null);
    const [dragOrigin, setDragOrigin] = useState<Date | null>(null);
    const [hoveredDate, setHoveredDate] = useState<Date | null>(null);

    const suppressNextClickRef = useRef(false);

    const currentYear = new Date().getFullYear();
    const yearOptions = useMemo(() => {
        const list: Array<{ label: string; value: string }> = [];
        for (let y = currentYear - 10; y <= currentYear + 10; y++) {
            list.push({ label: String(y), value: String(y) });
        }
        return list;
    }, [currentYear]);

    const isDragging =
        dragOrigin !== null && hoveredDate !== null && !isSameDay(dragOrigin, hoveredDate);

    // Global pointerup handler so releasing mouse outside a cell still commits the drag cleanly
    useEffect(() => {
        if (!dragOrigin) return;

        const handleWindowPointerUp = () => {
            if (hoveredDate && !isSameDay(dragOrigin, hoveredDate)) {
                const [nextStart, nextEnd] = normalizePair(dragOrigin, hoveredDate);
                onRangeChange(nextStart, nextEnd);
                setPendingStart(null);
                suppressNextClickRef.current = true;
            }
            setDragOrigin(null);
        };

        window.addEventListener("pointerup", handleWindowPointerUp);
        return () => window.removeEventListener("pointerup", handleWindowPointerUp);
    }, [dragOrigin, hoveredDate, onRangeChange]);

    const handleDayPointerDown = useCallback((day: Date) => {
        const d = startOfDay(day);
        setDragOrigin(d);
        setHoveredDate(d);
    }, []);

    const handleDayPointerEnter = useCallback((day: Date) => {
        setHoveredDate(startOfDay(day));
    }, []);

    const handleDayClick = useCallback(
        (day: Date) => {
            if (suppressNextClickRef.current) {
                suppressNextClickRef.current = false;
                return;
            }

            const clicked = startOfDay(day);

            if (!pendingStart) {
                // Start a fresh selection
                setPendingStart(clicked);
                setHoveredDate(clicked);
                return;
            }

            // Finish the selection (handles single-day or reversed order automatically)
            const [nextStart, nextEnd] = normalizePair(pendingStart, clicked);
            setPendingStart(null);
            onRangeChange(nextStart, nextEnd);
        },
        [pendingStart, onRangeChange],
    );

    const handleClear = useCallback(() => {
        setPendingStart(null);
        setDragOrigin(null);
        setHoveredDate(null);
        onRangeChange(null, null);
    }, [onRangeChange]);

    // Determine what range to render visually (live drag / hover preview vs committed range)
    const isPreviewing = isDragging || pendingStart !== null;

    let visualStart: Date | null = normalizedStart;
    let visualEnd: Date | null = normalizedEnd;

    if (isDragging && dragOrigin && hoveredDate) {
        [visualStart, visualEnd] = normalizePair(dragOrigin, hoveredDate);
    } else if (pendingStart) {
        if (hoveredDate) {
            [visualStart, visualEnd] = normalizePair(pendingStart, hoveredDate);
        } else {
            visualStart = pendingStart;
            visualEnd = null;
        }
    }

    const displayStart = pendingStart ?? normalizedStart;
    const displayEnd = pendingStart ? (hoveredDate && !isSameDay(pendingStart, hoveredDate) ? visualEnd : null) : normalizedEnd;
    const dayCount =
        visualStart && visualEnd ? differenceInCalendarDays(visualEnd, visualStart) + 1 : null;

    const secondMonth = addMonths(viewMonth, 1);

    return (
        <div
            className={cn(
                "w-full select-none rounded-xl border bg-surface-container-lowest transition-colors",
                error ? "border-error" : "border-outline-variant",
                className,
            )}
            onPointerLeave={() => {
                if (!dragOrigin) {
                    setHoveredDate(null);
                }
            }}>
            {/* Top Summary Bar: Start Date -> End Date + Day Count + Clear */}
            <div className="flex flex-col gap-3 border-b border-outline-variant bg-surface-container-low/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between rounded-t-xl">
                <div className="flex flex-wrap items-center gap-2">
                    <div
                        className={cn(
                            "flex flex-col rounded-lg border px-3 py-1.5 min-w-[138px] bg-surface-container-lowest transition-colors",
                            !pendingStart && !displayStart
                                ? "border-primary/40 ring-1 ring-primary/15"
                                : "border-outline-variant",
                        )}>
                        <span className="font-mono text-[9px] font-semibold uppercase tracking-wider text-on-surface-variant">
                            Start Date
                        </span>
                        <span
                            className={cn(
                                "font-sans text-xs font-semibold tabular-nums",
                                displayStart ? "text-primary" : "text-on-surface-variant/60",
                            )}>
                            {displayStart ? format(displayStart, "dd MMM yyyy") : "Select date"}
                        </span>
                    </div>

                    <MaterialIcon name="arrow_forward" size="xs" className="text-on-surface-variant/60 shrink-0" />

                    <div
                        className={cn(
                            "flex flex-col rounded-lg border px-3 py-1.5 min-w-[138px] bg-surface-container-lowest transition-colors",
                            pendingStart
                                ? "border-primary ring-1 ring-primary/20"
                                : "border-outline-variant",
                        )}>
                        <span className="font-mono text-[9px] font-semibold uppercase tracking-wider text-on-surface-variant">
                            End Date
                        </span>
                        <span
                            className={cn(
                                "font-sans text-xs font-semibold tabular-nums",
                                displayEnd ? "text-primary" : "text-on-surface-variant/60",
                            )}>
                            {displayEnd ? format(displayEnd, "dd MMM yyyy") : "Select date"}
                        </span>
                    </div>

                    {dayCount !== null && (
                        <span className="inline-flex items-center rounded-full border border-secondary/30 bg-secondary-container/40 px-2.5 py-1 font-mono text-[11px] font-semibold text-on-secondary-container tabular-nums">
                            {dayCount} {dayCount === 1 ? "day" : "days"}
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    <span className="hidden text-[11px] font-sans text-on-surface-variant xl:inline">
                        {pendingStart
                            ? "Click or drag to choose end date"
                            : "Click & drag or click start and end"}
                    </span>
                    {(normalizedStart || normalizedEnd || pendingStart) && (
                        <button
                            type="button"
                            onClick={handleClear}
                            className="inline-flex items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 py-1 font-sans text-xs font-medium text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary cursor-pointer">
                            <MaterialIcon name="close" size="xs" />
                            <span>Clear</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Navigation Row: Prev / Jump Month & Year / Next */}
            <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-1">
                <button
                    type="button"
                    onClick={() => setViewMonth((m) => subMonths(m, 1))}
                    aria-label="Previous month"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-transparent text-on-surface transition-colors hover:border-outline-variant hover:bg-surface-container-low cursor-pointer">
                    <MaterialIcon name="chevron_left" size="md" />
                </button>

                <div className="flex items-center gap-1">
                    <CustomSelect
                        variant="compact"
                        options={MONTH_OPTIONS}
                        value={String(viewMonth.getMonth())}
                        isSearchable={false}
                        onChange={(val) =>
                            setViewMonth(new Date(viewMonth.getFullYear(), Number(val), 1))
                        }
                    />
                    <CustomSelect
                        variant="compact"
                        options={yearOptions}
                        value={String(viewMonth.getFullYear())}
                        isSearchable={false}
                        onChange={(val) =>
                            setViewMonth(new Date(Number(val), viewMonth.getMonth(), 1))
                        }
                    />
                </div>

                <button
                    type="button"
                    onClick={() => setViewMonth((m) => addMonths(m, 1))}
                    aria-label="Next month"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-transparent text-on-surface transition-colors hover:border-outline-variant hover:bg-surface-container-low cursor-pointer">
                    <MaterialIcon name="chevron_right" size="md" />
                </button>
            </div>

            {/* Calendar Grids: 1 month on mobile, 2 side-by-side months on md+ */}
            <div className="grid grid-cols-1 gap-6 px-4 pt-2 pb-4 md:grid-cols-2 md:gap-8">
                <MonthGrid
                    month={viewMonth}
                    visualStart={visualStart}
                    visualEnd={visualEnd}
                    hoveredDate={hoveredDate}
                    isPreviewing={isPreviewing}
                    onDayPointerDown={handleDayPointerDown}
                    onDayPointerEnter={handleDayPointerEnter}
                    onDayClick={handleDayClick}
                />
                <div className="hidden md:block">
                    <MonthGrid
                        month={secondMonth}
                        visualStart={visualStart}
                        visualEnd={visualEnd}
                        hoveredDate={hoveredDate}
                        isPreviewing={isPreviewing}
                        onDayPointerDown={handleDayPointerDown}
                        onDayPointerEnter={handleDayPointerEnter}
                        onDayClick={handleDayClick}
                    />
                </div>
            </div>
        </div>
    );
}
