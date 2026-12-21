"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { AnimatePresence, motion } from "framer-motion";
import { FuelActivitySummary } from "@/components/activity/FuelActivitySummary";
import { FuelActivityTable } from "@/components/activity/FuelActivityTable";
import { KpiSummarySkeleton } from "@/components/ui/skeleton";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";
import { Authorize } from "@/components/rbac/Authorize";
import { useFuelActivitiesPaginated } from "@/lib/activity/hooks";
import { useFacilities } from "@/lib/facility/hooks";

function FuelActivitiesContent() {
    const [status, setStatus] = useState("");
    const [emissionType, setEmissionType] = useState("");
    const [selectedFacility, setSelectedFacility] = useState("");
    const [selectedFuel, setSelectedFuel] = useState("");
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(15);

    const filterParams = useMemo(
        () => ({
            status: status || undefined,
            emission_type: emissionType || undefined,
            facility_id: selectedFacility || undefined,
            page,
            page_size: pageSize,
        }),
        [status, emissionType, selectedFacility, page, pageSize],
    );

    const { data: paginatedResult, isPending, isFetching, isError } = useFuelActivitiesPaginated(filterParams);
    const activities = useMemo(() => paginatedResult?.items ?? [], [paginatedResult]);
    const pagination = paginatedResult?.pagination ?? {
        total: activities.length,
        page,
        page_size: pageSize,
        total_pages: 1,
    };
    const { data: facilities = [] } = useFacilities();

    const facilityOptions = useMemo(() => facilities.map((f) => ({ id: f.id, name: f.name })), [facilities]);

    const fuelOptions = useMemo(
        () => Array.from(new Set(activities.map((activity) => activity.fuelName))).sort(),
        [activities],
    );

    function handleRefresh() {
        setStatus("");
        setEmissionType("");
        setSelectedFacility("");
        setSelectedFuel("");
        setPage(1);
    }

    const filteredActivities = useMemo(() => {
        return activities.filter((activity) => {
            const matchesFuel = !selectedFuel || activity.fuelName === selectedFuel;
            return matchesFuel;
        });
    }, [activities, selectedFuel]);

    return (
        <div className="space-y-8 animate-fade-up">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                    <h2 className="font-headline-lg text-headline-lg text-primary tracking-tight">Fuel Activity Log</h2>
                    <p className="mt-1 text-body-md text-on-surface-variant">
                        Review, filter and manage fuel activity emissions with quick access to new entries.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <Authorize
                        feature="scope_1"
                        level="write"
                        disabledTooltip="Requires Write permission on Scope 1 to add activities">
                        <div className="relative">
                            <button
                                onClick={() => setDropdownOpen((prev) => !prev)}
                                className="bg-primary text-on-primary px-6 py-2 flex items-center gap-2 hover:opacity-90 transition-opacity rounded shadow-sm">
                                <span className="font-label-md text-label-md uppercase">New Fuel Activity</span>
                                <MaterialIcon
                                    name="arrow_drop_down"
                                    size="sm"
                                    className={`transition-transform duration-200 ${dropdownOpen ? "rotate-180" : ""}`}
                                />
                            </button>

                            <AnimatePresence>
                                {dropdownOpen && (
                                    <>
                                        <div
                                            className="fixed inset-0 z-10"
                                            onClick={() => setDropdownOpen(false)}
                                        />
                                        <motion.div
                                            initial={{ opacity: 0, y: 8, scale: 0.95 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            exit={{ opacity: 0, y: 8, scale: 0.95 }}
                                            transition={{ duration: 0.15 }}
                                            className="absolute right-0 mt-2 w-56 rounded-lg border border-outline-variant bg-white p-1.5 shadow-lg z-20">
                                            <Link href="/activities/fuel/create">
                                                <button
                                                    onClick={() => setDropdownOpen(false)}
                                                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-on-surface hover:bg-surface-container-low transition-colors">
                                                    <MaterialIcon name="add" size="sm" />
                                                    Single Activity
                                                </button>
                                            </Link>
                                            <Link href="/activities/fuel/bulk">
                                                <button
                                                    onClick={() => setDropdownOpen(false)}
                                                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-on-surface hover:bg-surface-container-low transition-colors">
                                                    <MaterialIcon name="upload_file" size="sm" />
                                                    Bulk Upload
                                                </button>
                                            </Link>
                                        </motion.div>
                                    </>
                                )}
                            </AnimatePresence>
                        </div>
                    </Authorize>
                </div>
            </div>

            {isPending ? <KpiSummarySkeleton count={4} /> : <FuelActivitySummary activities={filteredActivities} />}

            <FuelActivityTable
                activities={filteredActivities}
                isLoading={isPending}
                isFetching={isFetching}
                isError={isError}
                selectedFacility={selectedFacility}
                selectedFuel={selectedFuel}
                status={status}
                emissionType={emissionType}
                onFacilityChange={(val) => {
                    setSelectedFacility(val);
                    setPage(1);
                }}
                onFuelChange={(val) => {
                    setSelectedFuel(val);
                    setPage(1);
                }}
                onStatusChange={(val) => {
                    setStatus(val);
                    setPage(1);
                }}
                onEmissionTypeChange={(val) => {
                    setEmissionType(val);
                    setPage(1);
                }}
                onClearFilters={handleRefresh}
                facilityOptions={facilityOptions}
                fuelOptions={fuelOptions}
                pagination={pagination}
                onPageChange={setPage}
                onPageSizeChange={(nextSize) => {
                    setPageSize(nextSize);
                    setPage(1);
                }}
            />
        </div>
    );
}

export default function FuelActivitiesPage() {
    return (
        <ProtectedRoute feature="scope_1" requiredLevel="read" featureTitle="Scope 1: Direct Combustion (Fuel)">
            <FuelActivitiesContent />
        </ProtectedRoute>
    );
}
