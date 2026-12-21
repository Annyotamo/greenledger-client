"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { ElectricityActivitySummary } from "@/components/activity/ElectricityActivitySummary";
import { ElectricityActivityTable } from "@/components/activity/ElectricityActivityTable";
import { KpiSummarySkeleton } from "@/components/ui/skeleton";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";
import { Authorize } from "@/components/rbac/Authorize";
import { useElectricityActivities } from "@/lib/activity/hooks";
import { useFacilities } from "@/lib/facility/hooks";

function ElectricityActivitiesContent() {
    const [status, setStatus] = useState("");
    const [accountingMethod, setAccountingMethod] = useState("");
    const [electricityActivityType, setElectricityActivityType] = useState("");
    const [dataQualityTier, setDataQualityTier] = useState("");
    const [sourceType, setSourceType] = useState("");
    const [selectedFacility, setSelectedFacility] = useState("");

    const filterParams = useMemo(
        () => ({
            status: status || undefined,
            accounting_method: accountingMethod || undefined,
            electricity_activity_type: electricityActivityType || undefined,
            data_quality_tier: dataQualityTier || undefined,
            source_type: sourceType || undefined,
            facility_id: selectedFacility || undefined,
        }),
        [status, accountingMethod, electricityActivityType, dataQualityTier, sourceType, selectedFacility],
    );

    const { data: activities = [], isPending, isFetching, isError } = useElectricityActivities(filterParams);
    const { data: facilities = [] } = useFacilities();

    const facilityOptions = useMemo(
        () => facilities.map((f) => ({ id: f.id, name: f.name })),
        [facilities],
    );

    function handleRefresh() {
        setStatus("");
        setAccountingMethod("");
        setElectricityActivityType("");
        setDataQualityTier("");
        setSourceType("");
        setSelectedFacility("");
    }

    const filteredActivities = activities;

    return (
        <div className="space-y-8 animate-fade-up">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                    <h2 className="font-headline-lg text-headline-lg text-primary tracking-tight">Electricity Activity Log</h2>
                    <p className="mt-1 text-body-md text-on-surface-variant">
                        Review, filter and manage purchased electricity activity emissions.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <Authorize
                        feature="scope_2"
                        level="write"
                        disabledTooltip="Requires Write permission on Scope 2 to add electricity entries">
                        <Link href="/activities/electricity/create">
                            <button className="bg-primary text-on-primary px-6 py-2 flex items-center gap-2 hover:opacity-90 transition-opacity rounded shadow-sm">
                                <MaterialIcon name="add" size="sm" />
                                <span className="font-label-md text-label-md uppercase">New Electricity Activity</span>
                            </button>
                        </Link>
                    </Authorize>
                </div>
            </div>

            {isPending ? <KpiSummarySkeleton count={4} /> : <ElectricityActivitySummary activities={filteredActivities} />}

            <ElectricityActivityTable
                activities={filteredActivities}
                isLoading={isPending}
                isFetching={isFetching}
                isError={isError}
                status={status}
                accountingMethod={accountingMethod}
                electricityActivityType={electricityActivityType}
                dataQualityTier={dataQualityTier}
                sourceType={sourceType}
                selectedFacility={selectedFacility}
                onStatusChange={setStatus}
                onAccountingMethodChange={setAccountingMethod}
                onElectricityActivityTypeChange={setElectricityActivityType}
                onDataQualityTierChange={setDataQualityTier}
                onSourceTypeChange={setSourceType}
                onFacilityChange={setSelectedFacility}
                onClearFilters={handleRefresh}
                facilityOptions={facilityOptions}
            />
        </div>
    );
}

export default function ElectricityActivitiesPage() {
    return (
        <ProtectedRoute feature="scope_2" requiredLevel="read" featureTitle="Scope 2: Purchased Electricity">
            <ElectricityActivitiesContent />
        </ProtectedRoute>
    );
}
