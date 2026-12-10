"use client";

import Link from "next/link";
import { useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
    FACILITY_STATUS_LABELS,
    formatFacilityTypeLabel,
    type Facility,
    type FacilityStatus,
    type PaginationMeta,
} from "@/lib/facility/types";
import { FacilitySubUnitsModal } from "./FacilitySubUnitsModal";

type FacilityPortfolioTableProps = {
    facilities: Facility[];
    isLoading: boolean;
    isError: boolean;
    pagination?: PaginationMeta;
    onPageChange?: (page: number) => void;
};

const statusMap: Record<string, { label: string; dotClass: string }> = {
    active: { label: FACILITY_STATUS_LABELS.active, dotClass: "bg-secondary" },
    inactive: { label: FACILITY_STATUS_LABELS.inactive, dotClass: "bg-outline-variant" },
    under_construction: {
        label: FACILITY_STATUS_LABELS.under_construction,
        dotClass: "bg-amber-500",
    },
    decommissioned: { label: FACILITY_STATUS_LABELS.decommissioned, dotClass: "bg-error" },
};

export function FacilityPortfolioTable({
    facilities,
    isLoading,
    isError,
    pagination,
    onPageChange,
}: FacilityPortfolioTableProps) {
    const [selectedSubUnitsFacility, setSelectedSubUnitsFacility] = useState<Facility | null>(null);

    return (
        <>
            {selectedSubUnitsFacility && (
                <FacilitySubUnitsModal
                    facility={selectedSubUnitsFacility}
                    onClose={() => setSelectedSubUnitsFacility(null)}
                />
            )}

            <Card className="overflow-hidden">
                <div className="flex items-center justify-between gap-4 border-b border-outline-variant bg-surface p-4">
                    <div>
                        <h3 className="font-display text-headline-sm font-semibold tracking-tight text-primary">
                            Portfolio Inventory
                        </h3>
                        {pagination && (
                            <p className="font-mono text-[11px] text-on-surface-variant mt-0.5 tabular-nums">
                                Showing {facilities.length} of {pagination.total} facilities
                            </p>
                        )}
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <Table className="min-w-[880px]">
                        <TableHeader>
                            <TableRow className="bg-surface-container-low border-b border-outline-variant">
                                <TableHead>Facility Name / Code</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead>Location &amp; Pin</TableHead>
                                <TableHead>Ownership / Boundary</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Sub-Units</TableHead>
                                <TableHead className="text-right">Manage</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                <TableRow className="border-none">
                                    <TableCell
                                        className="py-12 px-4 text-center text-on-surface-variant"
                                        colSpan={7}>
                                        Loading facilities...
                                    </TableCell>
                                </TableRow>
                            ) : isError ? (
                                <TableRow className="border-none">
                                    <TableCell className="py-12 px-4 text-center text-error" colSpan={7}>
                                        Unable to load facilities. Refresh to try again.
                                    </TableCell>
                                </TableRow>
                            ) : facilities.length === 0 ? (
                                <TableRow className="border-none">
                                    <TableCell
                                        className="py-12 px-4 text-center text-on-surface-variant"
                                        colSpan={7}>
                                        No facilities match the current filters.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                facilities.map((facility) => {
                                    const statusKey = facility.facilityStatus.toLowerCase() as FacilityStatus;
                                    const status = statusMap[statusKey] ?? {
                                        label: facility.facilityStatus,
                                        dotClass: "bg-outline-variant",
                                    };
                                    const isPinned =
                                        facility.latitude !== null && facility.longitude !== null;

                                    return (
                                        <TableRow
                                            key={facility.id}
                                            className="hover:bg-surface-container-lowest transition-colors group border-b border-outline-variant">
                                            <TableCell className="py-3 px-4">
                                                <Link
                                                    href={`/facilities/${facility.id}`}
                                                    className="font-semibold text-body-md text-primary hover:text-secondary transition-colors">
                                                    {facility.name}
                                                </Link>
                                                <div className="font-mono text-xs text-on-surface-variant">
                                                    {facility.facilityCode}
                                                </div>
                                            </TableCell>

                                            <TableCell className="py-3 px-4">
                                                <Badge variant="neutral" size="sm">
                                                    {formatFacilityTypeLabel(facility.facilityType)}
                                                </Badge>
                                            </TableCell>

                                            <TableCell className="py-3 px-4">
                                                <div className="flex items-center gap-1.5 text-body-md">
                                                    <MaterialIcon
                                                        name={isPinned ? "location_on" : "location_off"}
                                                        size="xs"
                                                        className={isPinned ? "text-secondary" : "text-outline"}
                                                    />
                                                    <span>
                                                        {facility.city}
                                                        {facility.state ? `, ${facility.state}` : ""}
                                                    </span>
                                                </div>
                                                {facility.electricityGridRegion && (
                                                    <span className="font-mono text-[11px] text-on-surface-variant">
                                                        Grid: {facility.electricityGridRegion}
                                                    </span>
                                                )}
                                            </TableCell>

                                            <TableCell className="py-3 px-4">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono text-body-sm tabular-nums">
                                                        {facility.ownershipPercent}%
                                                    </span>
                                                    <Badge
                                                        variant={facility.isReportingBoundary ? "active" : "neutral"}
                                                        size="sm">
                                                        {facility.isReportingBoundary ? "In Boundary" : "Excluded"}
                                                    </Badge>
                                                </div>
                                            </TableCell>

                                            <TableCell className="py-3 px-4">
                                                <div className="flex items-center gap-2">
                                                    <span className={`h-2 w-2 rounded-full ${status.dotClass}`} />
                                                    <span className="text-body-md font-medium">{status.label}</span>
                                                </div>
                                            </TableCell>

                                            <TableCell className="py-3 px-4">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedSubUnitsFacility(facility)}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-outline-variant bg-surface-container-low hover:bg-surface-container hover:border-primary/40 text-primary transition-all text-xs font-medium shadow-2xs cursor-pointer">
                                                    <MaterialIcon name="layers" size="xs" className="text-secondary" />
                                                    <span>Sub-Units</span>
                                                    {facility.subUnits && facility.subUnits.length > 0 && (
                                                        <span className="px-1.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                                                            {facility.subUnits.length}
                                                        </span>
                                                    )}
                                                </button>
                                            </TableCell>

                                            <TableCell className="py-3 px-4 text-right">
                                                <Link
                                                    href={`/facilities/${facility.id}`}
                                                    className="inline-flex items-center gap-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-1 text-xs font-medium text-primary hover:border-primary transition-colors">
                                                    <span>Open</span>
                                                    <MaterialIcon name="arrow_forward" size="xs" />
                                                </Link>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </div>

                {pagination && pagination.total_pages > 1 && onPageChange && (
                    <div className="flex items-center justify-between border-t border-outline-variant bg-surface-container-low px-4 py-3">
                        <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                            Page {pagination.page} of {pagination.total_pages}
                        </span>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={!pagination.has_prev}
                                onClick={() => onPageChange(pagination.page - 1)}>
                                Previous
                            </Button>
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={!pagination.has_next}
                                onClick={() => onPageChange(pagination.page + 1)}>
                                Next
                            </Button>
                        </div>
                    </div>
                )}
            </Card>
        </>
    );
}
