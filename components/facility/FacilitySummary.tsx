import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Card } from "@/components/ui/card";
import type { Facility } from "@/lib/facility/types";

type FacilitySummaryProps = {
    facilities: Facility[];
};

interface StatCardProps {
    label: string;
    value: string | number;
    unit?: string;
    icon: string;
    subtext?: string;
}

function formatNumber(value: number): string {
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

function StatCard({ label, value, unit, icon, subtext }: StatCardProps) {
    return (
        <Card className="p-card-padding flex flex-col gap-2">
            <div className="flex items-start justify-between">
                <p className="font-sans text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                    {label}
                </p>
                <MaterialIcon name={icon} className="text-on-secondary-container" size="sm" />
            </div>
            <div className="font-display text-headline-md font-bold text-primary tabular-nums tracking-tight">
                {value}
                {unit && (
                    <span className="font-sans text-body-md font-normal text-on-surface-variant">
                        {" "}
                        {unit}
                    </span>
                )}
            </div>
            {subtext && <p className="font-sans text-xs text-on-surface-variant">{subtext}</p>}
        </Card>
    );
}

export function FacilitySummary({ facilities }: FacilitySummaryProps) {
    const facilityCount = facilities.length;
    const activeCount = facilities.filter((f) => f.facilityStatus === "active").length;
    const pinnedCount = facilities.filter((f) => f.latitude !== null && f.longitude !== null).length;
    const boundaryCount = facilities.filter((f) => f.isReportingBoundary).length;

    const totalFloorArea = facilities.reduce((sum, f) => sum + Number(f.floorArea || 0), 0);
    const avgFloorArea = facilityCount > 0 ? Math.round(totalFloorArea / facilityCount) : 0;
    const totalEmployees = facilities.reduce((sum, f) => sum + (f.employeeCount || 0), 0);

    const scopesList = [
        { label: "SCOPE 1", enabled: facilities.some((f) => f.scope1Enabled !== false) },
        { label: "SCOPE 2", enabled: facilities.some((f) => f.scope2Enabled !== false) },
        { label: "SCOPE 3", enabled: facilities.some((f) => f.scope3Enabled !== false) },
    ].filter((s) => s.enabled);

    return (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            <StatCard
                label="Total Facilities"
                value={formatNumber(facilityCount)}
                icon="domain"
                subtext={`${activeCount} operational · ${pinnedCount} pinned on map`}
            />

            <StatCard
                label="Total Floor Area"
                value={formatNumber(totalFloorArea)}
                unit="sqm"
                icon="straighten"
                subtext={`Avg: ${formatNumber(avgFloorArea)} / site`}
            />

            <StatCard
                label="Total Headcount"
                value={formatNumber(totalEmployees)}
                icon="badge"
                subtext={`${boundaryCount} of ${facilityCount} in GHG boundary`}
            />

            <Card className="p-card-padding flex flex-col justify-between">
                <div>
                    <p className="font-sans text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant mb-2">
                        Active Scopes
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {scopesList.slice(0, 3).map(({ label }) => (
                            <span
                                key={label}
                                className="px-2 py-0.5 text-[11px] font-bold rounded bg-secondary-container/30 text-on-secondary-container font-sans">
                                {label}
                            </span>
                        ))}
                    </div>
                </div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant mt-2 font-sans">
                    BOUNDARY COVERAGE:{" "}
                    <span className="font-display font-bold text-primary tabular-nums">
                        {facilityCount > 0 ? Math.round((boundaryCount / facilityCount) * 100) : 0}%
                    </span>
                </div>
            </Card>
        </div>
    );
}
