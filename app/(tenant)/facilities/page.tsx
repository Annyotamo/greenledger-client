"use client";

import Link from "next/link";
import { useState } from "react";
import { FacilitiesMapOverview } from "@/components/facility/FacilitiesMapOverview";
import { FacilityPortfolioTable } from "@/components/facility/FacilityPortfolioTable";
import { FacilitySummary } from "@/components/facility/FacilitySummary";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Authorize } from "@/components/rbac/Authorize";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CustomSelect } from "@/components/ui/select";
import { KpiSummarySkeleton } from "@/components/ui/skeleton";
import {
    useFacilities,
    useFacilitiesMap,
    useFacilitiesPaginated,
} from "@/lib/facility/hooks";
import {
    FACILITY_STATUS_LABELS,
    FACILITY_TYPE_LABELS,
    type FacilityStatus,
    type FacilityType,
} from "@/lib/facility/types";

type ViewMode = "table" | "map";

const STATUS_FILTER_OPTIONS = [
    { value: "", label: "All Statuses" },
    ...(Object.keys(FACILITY_STATUS_LABELS) as FacilityStatus[]).map((key) => ({
        value: key,
        label: FACILITY_STATUS_LABELS[key],
    })),
];

const TYPE_FILTER_OPTIONS = [
    { value: "", label: "All Types" },
    ...(Object.keys(FACILITY_TYPE_LABELS) as FacilityType[]).map((key) => ({
        value: key,
        label: FACILITY_TYPE_LABELS[key],
    })),
];

function FacilitiesContent() {
    const [viewMode, setViewMode] = useState<ViewMode>("table");
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [typeFilter, setTypeFilter] = useState("");
    const [page, setPage] = useState(1);

    const allFacilitiesQuery = useFacilities();
    const allFacilities = allFacilitiesQuery.data ?? [];
    const paginatedQuery = useFacilitiesPaginated({
        page,
        page_size: 20,
        search: search.trim() || undefined,
        facility_status: statusFilter || undefined,
        facility_type: typeFilter || undefined,
        active_only: statusFilter ? false : undefined,
    });

    const mapQuery = useFacilitiesMap({
        facility_status: statusFilter || undefined,
        facility_type: typeFilter || undefined,
        active_only: statusFilter ? false : undefined,
    });

    return (
        <div className="space-y-6 animate-fade-up">
            {/* Header Section */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                    <h2 className="font-display text-headline-lg text-primary tracking-tight">
                        Facilities Management
                    </h2>
                    <p className="mt-1 text-body-md text-on-surface-variant">
                        Inventory of operational centers, geospatial pins, meters, contacts, and ESG boundaries.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex rounded-lg border border-outline-variant bg-surface-container-low p-1">
                        <button
                            type="button"
                            onClick={() => setViewMode("table")}
                            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-sans text-xs font-medium transition-all cursor-pointer ${
                                viewMode === "table"
                                    ? "bg-surface-container-lowest text-primary shadow-2xs font-semibold"
                                    : "text-on-surface-variant hover:text-on-surface"
                            }`}>
                            <MaterialIcon name="table_rows" size="xs" />
                            <span>Table</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode("map")}
                            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-sans text-xs font-medium transition-all cursor-pointer ${
                                viewMode === "map"
                                    ? "bg-surface-container-lowest text-primary shadow-2xs font-semibold"
                                    : "text-on-surface-variant hover:text-on-surface"
                            }`}>
                            <MaterialIcon name="map" size="xs" />
                            <span>Map</span>
                        </button>
                    </div>

                    <Authorize
                        feature="facilities"
                        level="write"
                        disabledTooltip="Requires Write permission on Facilities to add a new facility">
                        <Link href="/facilities/create">
                            <Button variant="primary">
                                <MaterialIcon name="add" size="sm" />
                                <span>New Facility</span>
                            </Button>
                        </Link>
                    </Authorize>
                </div>
            </div>

            {/* Stats Row */}
            {allFacilitiesQuery.isPending ? (
                <KpiSummarySkeleton count={4} />
            ) : (
                <FacilitySummary facilities={allFacilities} />
            )}

            {/* Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-3">
                <div className="relative">
                    <MaterialIcon
                        name="search"
                        size="sm"
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none"
                    />
                    <Input
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        placeholder="Search name, code, or city..."
                        className="pl-9"
                    />
                </div>
                <CustomSelect
                    options={STATUS_FILTER_OPTIONS}
                    value={statusFilter}
                    onChange={(val) => {
                        setStatusFilter(val);
                        setPage(1);
                    }}
                    placeholder="All Statuses"
                />
                <CustomSelect
                    options={TYPE_FILTER_OPTIONS}
                    value={typeFilter}
                    onChange={(val) => {
                        setTypeFilter(val);
                        setPage(1);
                    }}
                    placeholder="All Types"
                />
            </div>

            {viewMode === "table" ? (
                <FacilityPortfolioTable
                    facilities={paginatedQuery.data?.items ?? []}
                    pagination={paginatedQuery.data?.pagination}
                    onPageChange={setPage}
                    isLoading={paginatedQuery.isPending || paginatedQuery.isFetching}
                    isError={paginatedQuery.isError}
                />
            ) : (
                <FacilitiesMapOverview
                    items={mapQuery.data ?? []}
                    isLoading={mapQuery.isPending}
                    isError={mapQuery.isError}
                />
            )}
        </div>
    );
}

export default function FacilitiesPage() {
    return (
        <ProtectedRoute feature="facilities" requiredLevel="read" featureTitle="Facilities Management">
            <FacilitiesContent />
        </ProtectedRoute>
    );
}
