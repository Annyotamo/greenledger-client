"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { getScope1Report } from "@/lib/ghg/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { approveFuelActivity, verifyFuelActivity, rejectFuelActivity, submitFuelActivity, deleteFuelActivity } from "@/lib/activity/api";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/ui/pagination";
import { Portal } from "@/components/ui/portal";
import { TableSkeletonRows } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableFilterBar } from "@/components/ui/table-filter-bar";
import type { FuelActivity, FuelActivityPagination } from "@/lib/activity/types";
import { FuelActivityDetailModal } from "./FuelActivityDetailModal";
import { ExportReportModal } from "./ExportReportModal";

const statusStyles: Record<string, string> = {
    approved: "bg-emerald-500/10 text-emerald-800 border border-emerald-500/20 font-bold",
    verified: "bg-emerald-500/10 text-emerald-800 border border-emerald-500/20 font-bold",
    pending: "bg-amber-500/10 text-amber-800 border border-amber-500/20 font-semibold",
    submitted: "bg-blue-500/10 text-blue-800 border border-blue-500/20 font-semibold",
    draft: "bg-slate-100 text-slate-700 border border-slate-200 font-medium",
    rejected: "bg-rose-500/10 text-rose-800 border border-rose-500/20 font-semibold",
    default: "bg-slate-100 text-slate-700 border border-slate-200",
};

const StatusLabel: Record<string, string> = {
    approved: "Approved",
    verified: "Approved",
    pending: "Pending",
    submitted: "Submitted",
    draft: "Draft",
    rejected: "Rejected",
};

const emissionTypeStyles: Record<string, string> = {
    stationary: "bg-amber-500/10 text-amber-800 border border-amber-500/20",
    mobile: "bg-sky-500/10 text-sky-800 border border-sky-500/20",
    process: "bg-purple-500/10 text-purple-800 border border-purple-500/20",
    fugitive: "bg-rose-500/10 text-rose-800 border border-rose-500/20",
    default: "bg-slate-100 text-slate-700 border border-slate-200",
};

const emissionTypeLabels: Record<string, string> = {
    stationary: "Stationary",
    mobile: "Mobile",
    process: "Process",
    fugitive: "Fugitive",
};

function getStatusClass(status: string) {
    return statusStyles[status.toLowerCase()] ?? statusStyles.default;
}

function getStatusLabel(status: string) {
    return StatusLabel[status.toLowerCase()] ?? status;
}

function getEmissionTypeClass(emissionType: string) {
    return emissionTypeStyles[emissionType.toLowerCase()] ?? emissionTypeStyles.default;
}

function getEmissionTypeLabel(emissionType: string) {
    return emissionTypeLabels[emissionType.toLowerCase()] ?? emissionType;
}

function formatShortPeriod(startDateStr: string, endDateStr: string) {
    if (!startDateStr || !endDateStr) return "N/A";
    const start = new Date(startDateStr);
    const end = new Date(endDateStr);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return `${startDateStr} - ${endDateStr}`;

    const sameYear = start.getFullYear() === end.getFullYear();
    const sameMonth = sameYear && start.getMonth() === end.getMonth();

    if (sameMonth) {
        return `${format(start, "MMM d")}–${format(end, "d, yyyy")}`;
    } if (sameYear) {
        return `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
    } 
        return `${format(start, "MMM d, yyyy")} – ${format(end, "MMM d, yyyy")}`;
    
}

type DateRange = {
    start: Date | null;
    end: Date | null;
};

export function FuelActivityTable({
    activities,
    isLoading,
    isFetching = false,
    isError,
    searchTerm = "",
    selectedFacility,
    selectedFuel,
    status,
    emissionType,
    onSearchChange,
    onFacilityChange,
    onFuelChange,
    onStatusChange,
    onEmissionTypeChange,
    onClearFilters,
    facilityOptions,
    fuelOptions,
    pagination,
    onPageChange,
    onPageSizeChange,
}: {
    activities: FuelActivity[];
    isLoading: boolean;
    isFetching?: boolean;
    isError: boolean;
    searchTerm?: string;
    selectedFacility: string;
    selectedFuel: string;
    status: string;
    emissionType: string;
    onSearchChange?: (value: string) => void;
    onFacilityChange: (value: string) => void;
    onFuelChange: (value: string) => void;
    onStatusChange: (value: string) => void;
    onEmissionTypeChange: (value: string) => void;
    onClearFilters?: () => void;
    facilityOptions: Array<{ id: string; name: string }>;
    fuelOptions: string[];
    pagination?: FuelActivityPagination;
    onPageChange?: (page: number) => void;
    onPageSizeChange?: (pageSize: number) => void;
}) {
    const router = useRouter();
    const [isExportModalOpen, setIsExportModalOpen] = useState(false);
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);

    const [confirmState, setConfirmState] = useState<{
        open: boolean;
        action: "approve" | "verify" | "reject" | "submit" | "delete" | null;
        activityId?: string | null;
    }>({ open: false, action: null, activityId: null });
    const [rejectReason, setRejectReason] = useState("");

    const queryClient = useQueryClient();

    const selectedActivity = activities.find((a) => a.id === selectedActivityId);

    const approveMutation = useMutation<unknown, Error, string>({
        mutationFn: approveFuelActivity,
        onSuccess: () => {
            setConfirmState({ open: false, action: null, activityId: null });
            setSelectedActivityId(null);
            setRejectReason("");
            queryClient.invalidateQueries({ queryKey: ["fuel-activities"] });
            queryClient.invalidateQueries({ queryKey: ["fuel-activity"] });
            queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] });
        },
        onError: (error: Error) => {
            console.error("Approve failed", error);
        },
    });

    const verifyMutation = approveMutation;

    const rejectMutation = useMutation<unknown, Error, { activityId: string; rejected_reason: string }>({
        mutationFn: ({ activityId, rejected_reason }) => rejectFuelActivity(activityId, rejected_reason),
        onSuccess: () => {
            setConfirmState({ open: false, action: null, activityId: null });
            setSelectedActivityId(null);
            setRejectReason("");
            queryClient.invalidateQueries({ queryKey: ["fuel-activities"] });
            queryClient.invalidateQueries({ queryKey: ["fuel-activity"] });
            queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] });
        },
        onError: (error: Error) => {
            console.error("Reject failed", error);
        },
    });

    const submitMutation = useMutation<unknown, Error, string>({
        mutationFn: submitFuelActivity,
        onSuccess: () => {
            setConfirmState({ open: false, action: null, activityId: null });
            setSelectedActivityId(null);
            queryClient.invalidateQueries({ queryKey: ["fuel-activities"] });
            queryClient.invalidateQueries({ queryKey: ["fuel-activity"] });
        },
        onError: (error: Error) => {
            console.error("Submit failed", error);
        },
    });

    const deleteMutation = useMutation<unknown, Error, string>({
        mutationFn: deleteFuelActivity,
        onSuccess: () => {
            setConfirmState({ open: false, action: null, activityId: null });
            setSelectedActivityId(null);
            queryClient.invalidateQueries({ queryKey: ["fuel-activities"] });
            queryClient.invalidateQueries({ queryKey: ["fuel-activity"] });
            queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] });
        },
        onError: (error: Error) => {
            console.error("Delete failed", error);
        },
    });

    const isSubmitting =
        approveMutation.status === "pending" ||
        rejectMutation.status === "pending" ||
        submitMutation.status === "pending" ||
        deleteMutation.status === "pending";

    async function performApprove(activityId?: string | null) {
        if (!activityId) return;
        setSelectedActivityId(null);
        await approveMutation.mutateAsync(activityId);
    }

    async function performVerify(activityId?: string | null) {
        return performApprove(activityId);
    }

    async function performReject(activityId?: string | null, reason?: string) {
        if (!activityId) return;
        if (!reason || reason.length < 1 || reason.length > 2000) return;
        setSelectedActivityId(null);
        await rejectMutation.mutateAsync({ activityId, rejected_reason: reason });
    }

    async function performSubmit(activityId?: string | null) {
        if (!activityId) return;
        setSelectedActivityId(null);
        await submitMutation.mutateAsync(activityId);
    }

    async function performDelete(activityId?: string | null) {
        if (!activityId) return;
        setSelectedActivityId(null);
        await deleteMutation.mutateAsync(activityId);
    }

    useEffect(() => {
        function handleDocClick(e: MouseEvent) {
            const target = e.target as HTMLElement | null;
            if (!target) return;
            const inMenu = !!target.closest("[data-action-menu]");
            const inToggle = !!target.closest("[data-action-toggle]");
            if (!inMenu && !inToggle) {
                setOpenMenuId(null);
            }
        }

        document.addEventListener("click", handleDocClick);
        return () => document.removeEventListener("click", handleDocClick);
    }, []);

    return (
        <Card className="overflow-hidden">
            <div className="flex flex-col gap-4 border-b border-outline-variant bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                    <h3 className="font-display text-base font-semibold text-primary">Fuel Activity Details</h3>
                    <p className="font-sans text-xs text-on-surface-variant">
                        Monitor activity records, emissions and quality tiers across all fuel sources.
                    </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                    <Button variant="secondary" size="md" onClick={() => setIsExportModalOpen(true)}>
                        <MaterialIcon name="file_download" size="sm" />
                        <span>Export</span>
                    </Button>
                </div>
            </div>
            <TableFilterBar
                onClearAll={onClearFilters}
                filters={[
                    {
                        id: "facility",
                        label: "Filter by facility",
                        allLabel: "All facilities",
                        value: selectedFacility,
                        options: facilityOptions.map((f) => ({ label: f.name, value: f.id })),
                        onChange: onFacilityChange,
                    },
                    {
                        id: "fuel",
                        label: "Filter by fuel",
                        allLabel: "All fuels",
                        value: selectedFuel,
                        options: fuelOptions.map((fuel) => ({ label: fuel, value: fuel })),
                        onChange: onFuelChange,
                    },
                    {
                        id: "status",
                        label: "Filter by status",
                        allLabel: "All statuses",
                        value: status,
                        options: [
                            { label: "Draft", value: "draft" },
                            { label: "Submitted", value: "submitted" },
                            { label: "Approved", value: "approved" },
                            { label: "Rejected", value: "rejected" },
                        ],
                        onChange: onStatusChange,
                    },
                    {
                        id: "emissionType",
                        label: "Filter by emission type",
                        allLabel: "All types",
                        value: emissionType,
                        options: [
                            { label: "Stationary", value: "stationary" },
                            { label: "Mobile", value: "mobile" },
                            { label: "Process", value: "process" },
                            { label: "Fugitive", value: "fugitive" },
                        ],
                        onChange: onEmissionTypeChange,
                    },
                ]}
            />
            {onSearchChange ? (
                <div className="border-b border-outline-variant/60 bg-surface px-4 py-3">
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder="Search activities"
                        className="w-full rounded border border-outline-variant bg-surface-container-high px-3 py-2 font-sans text-sm text-slate-950 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                    />
                </div>
            ) : null}

            <ExportReportModal
                isOpen={isExportModalOpen}
                onClose={() => setIsExportModalOpen(false)}
                title="Export Scope 1 Fuel Report"
                description="Select a date range to generate and download the Scope 1 fuel report (.xlsx)."
                onExport={async (startDate, endDate) => {
                    const blob = await getScope1Report(startDate, endDate);
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    const fileName = `scope1-fuel-report-${startDate}-to-${endDate}.xlsx`;
                    a.download = fileName;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    window.URL.revokeObjectURL(url);
                }}
            />

            <div className="bg-white">
                <Table className="w-full table-fixed">
                    <TableHeader>
                        <TableRow className="bg-slate-50/80 border-b border-outline-variant/60">
                            <TableHead className="w-[17%] py-2.5 px-3 font-sans text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">Period</TableHead>
                            <TableHead className="w-[10%] py-2.5 px-2 font-sans text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">Type</TableHead>
                            <TableHead className="w-[21%] py-2.5 px-2 font-sans text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">Fuel Source</TableHead>
                            <TableHead className="w-[10%] py-2.5 px-2 text-center font-sans text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">Quantity</TableHead>
                            <TableHead className="w-[12%] py-2.5 px-2 text-center font-sans text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">tCO₂e / Unit</TableHead>
                            <TableHead className="w-[13%] py-2.5 px-2 text-right font-sans text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">Emissions</TableHead>
                            <TableHead className="w-[6%] py-2.5 px-1 text-center font-sans text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">Docs</TableHead>
                            <TableHead className="w-[8%] py-2.5 px-1.5 text-center font-sans text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">Status</TableHead>
                            <TableHead className="w-[3%] py-2.5 px-1" />
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading || isFetching ? (
                            <TableSkeletonRows
                                rows={Math.min(pagination?.page_size ?? 8, 8)}
                                columns={9}
                                cellClassName="py-3 px-2"
                            />
                        ) : isError ? (
                            <TableRow className="border-none">
                                <TableCell className="py-12 text-center font-sans text-xs text-error font-medium" colSpan={9}>
                                    Unable to load fuel activities. Refresh to try again.
                                </TableCell>
                            </TableRow>
                        ) : activities.length === 0 ? (
                            <TableRow className="border-none">
                                <TableCell className="py-12 text-center font-sans text-xs text-on-surface-variant" colSpan={9}>
                                    No fuel activity records available.
                                </TableCell>
                            </TableRow>
                        ) : (
                            activities.map((activity) => {
                                const status = getStatusLabel(activity.workflowStatus);
                                const statusClass = getStatusClass(activity.workflowStatus);
                                const activityStart = new Date(activity.activityStartDate);
                                const activityEnd = new Date(activity.activityEndDate);
                                const activeDays = Math.max(
                                    1,
                                    Math.ceil(
                                        (activityEnd.getTime() - activityStart.getTime()) / (1000 * 60 * 60 * 24),
                                    ) + 1,
                                );
                                const perUnitTco2e =
                                    activity.quantity > 0
                                        ? activity.calculatedTCo2e / activity.quantity
                                        : activity.factorTCo2e;

                                return (
                                    <TableRow
                                        key={activity.id}
                                        onClick={() => router.push(`/activities/fuel/${activity.id}`)}
                                        className="hover:bg-slate-50/90 transition-colors cursor-pointer border-b border-slate-100 last:border-none">
                                        <TableCell className="py-2.5 px-3 align-middle">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <span className="truncate font-sans font-semibold text-xs text-slate-900 tabular-nums" title={formatShortPeriod(activity.activityStartDate, activity.activityEndDate)}>
                                                    {formatShortPeriod(activity.activityStartDate, activity.activityEndDate)}
                                                </span>
                                                <span className="shrink-0 px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px] font-medium text-slate-600 tabular-nums">
                                                    {activeDays}d
                                                </span>
                                            </div>
                                            {(activity.subUnitName || activity.subUnit?.name) && (
                                                <div className="mt-0.5 flex items-center gap-1 font-sans text-[10.5px] text-primary/80 font-medium min-w-0">
                                                    <MaterialIcon name="domain" size="xs" className="text-secondary shrink-0" />
                                                    <span className="truncate">{activity.subUnitName || activity.subUnit?.name}</span>
                                                </div>
                                            )}
                                        </TableCell>
                                        <TableCell className="py-2.5 px-2 align-middle">
                                            <span
                                                className={`inline-flex items-center rounded px-1.5 py-0.5 font-sans text-[10px] font-semibold tracking-wide uppercase whitespace-nowrap ${getEmissionTypeClass(
                                                    activity.emissionType,
                                                )}`}>
                                                {getEmissionTypeLabel(activity.emissionType)}
                                            </span>
                                        </TableCell>
                                        <TableCell className="py-2.5 px-2 align-middle">
                                            <div className="truncate font-sans font-semibold text-xs text-slate-900" title={activity.fuelName}>
                                                {activity.fuelName}
                                            </div>
                                            <div
                                                className="truncate font-sans text-[10.5px] text-slate-500 font-medium"
                                                title={`${activity.fuelFactorStandard} ${activity.fuelFactorGwpBasis ? `(GWP: ${activity.fuelFactorGwpBasis})` : activity.source?.gwpBasis ? `(GWP: ${activity.source.gwpBasis})` : ""}`}>
                                                {activity.fuelFactorStandard}{" "}
                                                {activity.fuelFactorGwpBasis
                                                    ? `(GWP: ${activity.fuelFactorGwpBasis})`
                                                    : activity.source?.gwpBasis
                                                      ? `(GWP: ${activity.source.gwpBasis})`
                                                      : ""}
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-2.5 px-2 text-center align-middle font-sans text-xs">
                                            <div className="font-semibold text-slate-900 tabular-nums">
                                                {activity.quantity.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                            </div>
                                            <div className="text-[10px] text-slate-500 uppercase font-medium truncate">
                                                {activity.unitSymbol}
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-2.5 px-2 text-center align-middle font-sans text-xs">
                                            <div className="font-semibold text-secondary tabular-nums">
                                                {perUnitTco2e.toLocaleString(undefined, {
                                                    minimumFractionDigits: 4,
                                                    maximumFractionDigits: 4,
                                                })}
                                            </div>
                                            <div className="text-[10px] text-slate-500 font-medium truncate">
                                                tCO₂e / {activity.unitSymbol.toLowerCase()}
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-2.5 px-2 text-right align-middle font-sans text-xs">
                                            <div className="font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                                {activity.calculatedTCo2e.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} tCO₂e
                                            </div>
                                            {activity.energyContentGJ > 0 ? (
                                                <div className="text-[10px] text-slate-500 font-medium tabular-nums">
                                                    {activity.energyContentGJ.toFixed(1)} GJ
                                                </div>
                                            ) : null}
                                        </TableCell>
                                        <TableCell className="py-2.5 px-1 text-center align-middle">
                                            <div
                                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-slate-700 tabular-nums"
                                                title={`${activity.documentsCount} ${activity.documentsCount === 1 ? "doc" : "docs"}`}>
                                                <MaterialIcon name="insert_drive_file" size="xs" className="text-slate-500" />
                                                {activity.documentsCount}
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-2.5 px-1.5 text-center align-middle">
                                            <span
                                                className={`inline-flex items-center rounded px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap ${statusClass}`}>
                                                {status}
                                            </span>
                                        </TableCell>
                                        <TableCell className="relative py-2 px-1 text-center align-middle" onClick={(e) => e.stopPropagation()}>
                                            <button
                                                aria-label="Open actions"
                                                data-action-toggle
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    const id = activity.id;
                                                    setOpenMenuId((current) => (current === id ? null : id));
                                                }}
                                                className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-surface-container-high cursor-pointer">
                                                <MaterialIcon name="more_horiz" size="sm" />
                                            </button>

                                            {openMenuId === activity.id ? (
                                                <div
                                                    data-action-menu
                                                    className="absolute right-0 top-8 z-50 w-44 rounded-md border border-outline-variant bg-white shadow-lg font-sans text-xs">
                                                    <button
                                                        onClick={() => {
                                                            setOpenMenuId(null);
                                                            router.push(`/activities/fuel/${activity.id}`);
                                                        }}
                                                        className="w-full text-left px-3 py-2 hover:bg-surface-container-high">
                                                        <div className="flex items-center gap-2">
                                                            <MaterialIcon name="visibility" size="sm" />
                                                            <span>View Details</span>
                                                        </div>
                                                    </button>
                                                    {["locked", "archived"].includes((activity.periodStatus ?? "").toLowerCase()) ? (
                                                        <div
                                                            className="block px-3 py-2 text-on-surface-variant/50 cursor-not-allowed"
                                                            title="Locked or archived reporting periods cannot be modified">
                                                            <div className="flex items-center gap-2">
                                                                <MaterialIcon name="lock" size="sm" />
                                                                <span>Period Locked</span>
                                                            </div>
                                                        </div>
                                                    ) : ["approved", "verified"].includes(activity.workflowStatus.toLowerCase()) ? (
                                                        <Link
                                                            href={`/activities/fuel/${activity.id}/edit`}
                                                            className="block px-3 py-2 hover:bg-surface-container-high">
                                                            <div className="flex items-center gap-2 text-amber-700 font-medium">
                                                                <MaterialIcon name="history_edu" size="sm" />
                                                                <span>Amend</span>
                                                            </div>
                                                        </Link>
                                                    ) : (
                                                        <Link
                                                            href={`/activities/fuel/${activity.id}/edit`}
                                                            className="block px-3 py-2 hover:bg-surface-container-high">
                                                            <div className="flex items-center gap-2">
                                                                <MaterialIcon name="edit" size="sm" />
                                                                <span>Edit</span>
                                                            </div>
                                                        </Link>
                                                    )}                                                    {activity.workflowStatus.toLowerCase() === "draft" ? (
                                                        <button
                                                            onClick={() => {
                                                                setConfirmState({
                                                                    open: true,
                                                                    action: "submit",
                                                                    activityId: activity.id,
                                                                });
                                                                setOpenMenuId(null);
                                                            }}
                                                            className="w-full text-left px-3 py-2 hover:bg-surface-container-high">
                                                            <div className="flex items-center gap-2 text-primary font-medium">
                                                                <MaterialIcon name="send" size="sm" />
                                                                <span>Submit</span>
                                                            </div>
                                                        </button>
                                                    ) : null}

                                                    {["draft", "submitted", "pending"].includes(
                                                        activity.workflowStatus.toLowerCase(),
                                                    ) ? (
                                                        <>
                                                            <button
                                                                onClick={() => {
                                                                    setConfirmState({
                                                                        open: true,
                                                                        action: "approve",
                                                                        activityId: activity.id,
                                                                    });
                                                                    setOpenMenuId(null);
                                                                }}
                                                                className="w-full text-left px-3 py-2 hover:bg-surface-container-high">
                                                                <div className="flex items-center gap-2 text-emerald-600 font-medium">
                                                                    <MaterialIcon name="check_circle" size="sm" />
                                                                    <span>Approve</span>
                                                                </div>
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setConfirmState({
                                                                        open: true,
                                                                        action: "reject",
                                                                        activityId: activity.id,
                                                                    });
                                                                    setOpenMenuId(null);
                                                                }}
                                                                className="w-full text-left px-3 py-2 hover:bg-surface-container-high">
                                                                <div className="flex items-center gap-2 text-amber-600 font-medium">
                                                                    <MaterialIcon name="block" size="sm" />
                                                                    <span>Reject</span>
                                                                </div>
                                                            </button>
                                                        </>
                                                    ) : null}

                                                    <button
                                                        onClick={() => {
                                                            setConfirmState({
                                                                open: true,
                                                                action: "delete",
                                                                activityId: activity.id,
                                                            });
                                                            setOpenMenuId(null);
                                                        }}
                                                        className="w-full text-left px-3 py-2 hover:bg-surface-container-high border-t border-slate-100">
                                                        <div className="flex items-center gap-2 text-rose-600 font-medium">
                                                            <MaterialIcon name="delete" size="sm" />
                                                            <span>Delete</span>
                                                        </div>
                                                    </button>
                                                </div>
                                            ) : null}
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>

            <Pagination
                page={pagination?.page ?? 1}
                pageSize={pagination?.page_size ?? 15}
                total={pagination?.total ?? activities.length}
                totalPages={pagination?.total_pages ?? 1}
                onPageChange={(nextPage) => onPageChange?.(nextPage)}
                onPageSizeChange={onPageSizeChange}
                itemLabel="activities"
                isFetching={isFetching}
            />

            {selectedActivity && (
                <FuelActivityDetailModal
                    activity={selectedActivity}
                    onClose={() => setSelectedActivityId(null)}
                    onApprove={(id) => {
                        setSelectedActivityId(null);
                        setConfirmState({ open: true, action: "approve", activityId: id });
                    }}
                    onVerify={(id) => {
                        setSelectedActivityId(null);
                        setConfirmState({ open: true, action: "approve", activityId: id });
                    }}
                    onReject={(id) => {
                        setSelectedActivityId(null);
                        setConfirmState({ open: true, action: "reject", activityId: id });
                    }}
                    onSubmit={(id) => {
                        setSelectedActivityId(null);
                        setConfirmState({ open: true, action: "submit", activityId: id });
                    }}
                />
            )}

            {confirmState.open ? (
                <Portal
                    lockScroll
                    onEscape={() => setConfirmState({ open: false, action: null, activityId: null })}
                >
                <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
                    <button
                        type="button"
                        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                        onClick={() => setConfirmState({ open: false, action: null, activityId: null })}
                        aria-label="Close modal"
                    />
                    <div className="relative w-full max-w-lg overflow-hidden rounded-md border border-outline-variant bg-white shadow-2xl">
                        <div className="flex items-start justify-between gap-4 px-6 py-5">
                            <div>
                                <h3 className="font-display text-base font-semibold text-primary">
                                    {(confirmState.action === "approve" || confirmState.action === "verify") && "Approve activity"}
                                    {confirmState.action === "reject" && "Reject activity"}
                                    {confirmState.action === "submit" && "Submit activity"}
                                    {confirmState.action === "delete" && "Delete activity"}
                                </h3>
                                <p className="font-sans text-xs text-on-surface-variant mt-1">
                                    {(confirmState.action === "approve" || confirmState.action === "verify") && "This will mark the activity as approved."}
                                    {confirmState.action === "reject" && "Please provide a reason for rejecting this activity (1-2000 characters)."}
                                    {confirmState.action === "submit" && "This will submit the activity for reviewer approval."}
                                    {confirmState.action === "delete" && "Are you sure you want to delete this fuel activity? This action cannot be undone."}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setConfirmState({ open: false, action: null, activityId: null })}
                                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant transition hover:bg-surface-container-high">
                                <MaterialIcon name="close" size="sm" />
                            </button>
                        </div>

                        {confirmState.action === "reject" ? (
                            <div className="p-6 pt-0">
                                <textarea
                                    value={rejectReason}
                                    onChange={(e) => setRejectReason(e.target.value)}
                                    placeholder="Enter rejection reason..."
                                    className="w-full rounded border border-outline-variant p-3 font-sans text-xs"
                                    rows={5}
                                    maxLength={2000}
                                />
                            </div>
                        ) : null}

                        <div className="flex items-center gap-3 border-t border-outline-variant bg-surface p-4 justify-end">
                            <Button
                                variant="secondary"
                                onClick={() => setConfirmState({ open: false, action: null, activityId: null })}>
                                Cancel
                            </Button>
                            {(confirmState.action === "approve" || confirmState.action === "verify") && (
                                <button
                                    className="bg-emerald-600 text-white px-5 py-2 flex items-center gap-2 hover:opacity-90 transition-opacity rounded shadow-sm disabled:opacity-70 font-sans text-xs font-semibold uppercase tracking-wider"
                                    onClick={() => performApprove(confirmState.activityId)}
                                    disabled={isSubmitting}>
                                    <MaterialIcon name="check_circle" size="sm" />
                                    <span>{approveMutation.status === "pending" ? "Approving..." : "Confirm approve"}</span>
                                </button>
                            )}
                            {confirmState.action === "submit" && (
                                <button
                                    className="bg-primary text-white px-5 py-2 flex items-center gap-2 hover:opacity-90 transition-opacity rounded shadow-sm disabled:opacity-70 font-sans text-xs font-semibold uppercase tracking-wider"
                                    onClick={() => performSubmit(confirmState.activityId)}
                                    disabled={isSubmitting}>
                                    <MaterialIcon name="send" size="sm" />
                                    <span>{submitMutation.status === "pending" ? "Submitting..." : "Confirm submit"}</span>
                                </button>
                            )}
                            {confirmState.action === "reject" && (
                                <Button
                                    variant="danger"
                                    onClick={() => performReject(confirmState.activityId, rejectReason)}
                                    disabled={isSubmitting || rejectReason.length < 1 || rejectReason.length > 2000}>
                                    {rejectMutation.status === "pending" ? "Rejecting..." : "Confirm reject"}
                                </Button>
                            )}
                            {confirmState.action === "delete" && (
                                <Button
                                    variant="danger"
                                    onClick={() => performDelete(confirmState.activityId)}
                                    disabled={isSubmitting}>
                                    {deleteMutation.status === "pending" ? "Deleting..." : "Confirm delete"}
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
                </Portal>
            ) : null}
        </Card>
    );
}
