"use client";

import { useState } from "react";
import Link from "next/link";
import { AiAssistantFAB } from "@/components/dashboard/AiAssistantFAB";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
    useCbamConstants,
    useCbamEmissionsEnergy,
    useCbamEmissionsEnergyPrefill,
    useCbamWorkspace,
    useUpdateCbamEmissionsEnergy,
} from "@/lib/cbam/hooks";
import type { CBAMEmissionsEnergyResponse, CBAMEmissionsEnergyUpdate } from "@/lib/cbam/types";
import { parseCbamApiError } from "@/lib/cbam/validation";
import { useCbamStore } from "@/stores/cbam-store";
import { CBAMNavbar } from "./CBAMNavbar";
import { CBAMStatusBanner } from "./CBAMStatusBanner";

const DEFAULT_COMMISSION_QUALITY =
    "Mostly default values provided by the European Commission";

function toStr(val: number | null | undefined): string {
    return val !== null && val !== undefined ? String(val) : "";
}

function parseOptionalNonNegative(val: string): number | null {
    if (val.trim() === "") return null;
    const num = Number(val);
    return Number.isFinite(num) ? num : null;
}

export function CBAMEmissionsEnergyView() {
    const {
        canWrite,
        selectedInstallation,
        isLoading: loadingInst,
        error: workspaceError,
    } = useCbamWorkspace();
    const installationId = selectedInstallation?.id || "";

    const { data, isLoading: loadingSheet } = useCbamEmissionsEnergy(installationId);
    const { data: constants } = useCbamConstants();

    return (
        <div className="relative mx-auto max-w-[1400px] space-y-6 pb-12 font-sans">
            <CBAMNavbar />
            <CBAMStatusBanner queryErrorMessage={workspaceError?.message ?? null} />

            <div className="flex flex-col gap-2 border-b border-outline-variant/40 pb-4">
                <div className="flex items-center gap-2 font-sans text-xs text-slate-500 font-medium">
                    <Link href="/tenant-cbam" className="hover:text-primary transition-colors">
                        EU CBAM Declaration
                    </Link>
                    <span>/</span>
                    <span className="text-secondary font-semibold">
                        Sheet C_Emissions&amp;Energy
                    </span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary tracking-tight">
                    Emissions &amp; Energy Balance (Sheet C)
                </h1>
                <p className="font-sans text-xs text-slate-500 max-w-3xl leading-relaxed">
                    Reconcile installation-wide fuel balance (TJ), review auto-aggregated Sheet B CO₂/N₂O totals, apply optional overrides or indirect emissions, and set official EU CBAM data quality &amp; verification declarations.
                </p>
            </div>

            {loadingInst || loadingSheet ? (
                <div className="py-16 text-center text-xs text-slate-500">
                    Loading Sheet C balance...
                </div>
            ) : !installationId || !data ? (
                <div className="rounded-xl border-2 border-dashed border-slate-300 p-8 text-center bg-slate-50">
                    <MaterialIcon
                        name="domain_disabled"
                        size="lg"
                        className="text-slate-400 mx-auto mb-2"
                    />
                    <h3 className="font-bold text-slate-800 text-sm">
                        Installation Profile Required
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 mb-4">
                        Set up or activate an installation profile first to view Sheet C totals.
                    </p>
                    {canWrite && (
                        <Link href="/tenant-cbam/installation">
                            <Button variant="primary" size="sm">
                                Go to Installation Setup
                            </Button>
                        </Link>
                    )}
                </div>
            ) : (
                <EmissionsEnergyForm
                    key={`${installationId}:${data.updated_at ?? "init"}`}
                    installationId={installationId}
                    initial={data}
                    constants={constants}
                    canWrite={canWrite}
                />
            )}

            <AiAssistantFAB />
        </div>
    );
}

function EmissionsEnergyForm({
    installationId,
    initial,
    constants,
    canWrite,
}: {
    installationId: string;
    initial: CBAMEmissionsEnergyResponse;
    constants: ReturnType<typeof useCbamConstants>["data"];
    canWrite: boolean;
}) {
    const updateMutation = useUpdateCbamEmissionsEnergy();
    const showBanner = useCbamStore((s) => s.showBanner);

    const [prefillEnabled, setPrefillEnabled] = useState(false);
    const {
        data: prefillData,
        isFetching: loadingPrefill,
        refetch: refetchPrefill,
    } = useCbamEmissionsEnergyPrefill(installationId, prefillEnabled);

    // Section 1: Fuel Balance (TJ)
    const [manualTotalFuel, setManualTotalFuel] = useState(toStr(initial.manual_total_fuel_input_tj));
    const [directFuelCbam, setDirectFuelCbam] = useState(toStr(initial.direct_fuel_cbam_tj));
    const [fuelForElec, setFuelForElec] = useState(toStr(initial.fuel_for_electricity_tj));
    const [directFuelNonCbam, setDirectFuelNonCbam] = useState(
        toStr(initial.direct_fuel_non_cbam_tj),
    );

    // Section 2(a): GHG Overrides & Indirect
    const [manualCo2, setManualCo2] = useState(toStr(initial.manual_co2_tco2e));
    const [manualBiomass, setManualBiomass] = useState(toStr(initial.manual_biomass_tco2e));
    const [manualN2o, setManualN2o] = useState(toStr(initial.manual_n2o_tco2e));
    const [totalIndirect, setTotalIndirect] = useState(
        toStr(initial.total_indirect_emissions_tco2e),
    );

    // Section 2(c): QA
    const [predominantQuality, setPredominantQuality] = useState(
        initial.predominant_data_quality ?? "",
    );
    const [defaultJustification, setDefaultJustification] = useState(
        initial.default_values_justification ?? "",
    );
    const [qualityAssurance, setQualityAssurance] = useState(initial.quality_assurance ?? "");
    const [formError, setFormError] = useState<string | null>(null);

    const effectiveTotalFuel =
        parseOptionalNonNegative(manualTotalFuel) ?? initial.auto_total_fuel_input_tj;
    const allocatedFuelSum =
        (parseOptionalNonNegative(directFuelCbam) ?? 0) +
        (parseOptionalNonNegative(fuelForElec) ?? 0) +
        (parseOptionalNonNegative(directFuelNonCbam) ?? 0);
    const liveRestFuel = effectiveTotalFuel - allocatedFuelSum;

    const effectiveCo2 = parseOptionalNonNegative(manualCo2) ?? initial.auto_co2_tco2e;
    const effectiveN2o = parseOptionalNonNegative(manualN2o) ?? initial.auto_n2o_tco2e;
    const liveDirectTotal = effectiveCo2 + effectiveN2o;
    const liveGrandTotal = liveDirectTotal + (parseOptionalNonNegative(totalIndirect) ?? 0);

    const requiresJustification = predominantQuality === DEFAULT_COMMISSION_QUALITY;

    async function handleFetchPrefill() {
        if (!prefillEnabled) {
            setPrefillEnabled(true);
        } else {
            await refetchPrefill();
        }
    }

    function applyPrefillToDraft() {
        if (!prefillData) return;
        setManualCo2(String(prefillData.suggested_scope1_tco2e));
        setTotalIndirect(String(prefillData.suggested_scope2_tco2e));
        showBanner(
            "success",
            "Suggested Scope 1 & 2 values loaded into draft inputs. Review and click Save Sheet C to persist.",
        );
    }

    async function handleSave(e: React.FormEvent) {
        e.preventDefault();
        if (!canWrite) return;
        setFormError(null);

        if (liveRestFuel < -0.0001) {
            setFormError(
                `Allocated fuel inputs (${allocatedFuelSum.toFixed(2)} TJ) cannot exceed effective total fuel input (${effectiveTotalFuel.toFixed(2)} TJ).`,
            );
            return;
        }
        if (requiresJustification && !defaultJustification.trim()) {
            setFormError(
                "Default values justification is required when predominant data quality is set to Commission default values.",
            );
            return;
        }

        const payload: CBAMEmissionsEnergyUpdate = {
            manual_total_fuel_input_tj: parseOptionalNonNegative(manualTotalFuel),
            direct_fuel_cbam_tj: parseOptionalNonNegative(directFuelCbam),
            fuel_for_electricity_tj: parseOptionalNonNegative(fuelForElec),
            direct_fuel_non_cbam_tj: parseOptionalNonNegative(directFuelNonCbam),
            manual_co2_tco2e: parseOptionalNonNegative(manualCo2),
            manual_biomass_tco2e: parseOptionalNonNegative(manualBiomass),
            manual_n2o_tco2e: parseOptionalNonNegative(manualN2o),
            total_indirect_emissions_tco2e: parseOptionalNonNegative(totalIndirect),
            predominant_data_quality: predominantQuality || null,
            default_values_justification: defaultJustification || null,
            quality_assurance: qualityAssurance || null,
        };

        try {
            await updateMutation.mutateAsync({ installationId, payload });
            showBanner("success", "Sheet C Emissions & Energy balance saved successfully.");
        } catch (err) {
            const msg = parseCbamApiError(err, "Failed to save Sheet C balance.").message;
            setFormError(msg);
            showBanner("error", msg);
        }
    }

    return (
        <form onSubmit={handleSave} className="space-y-6">
            {formError && (
                <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-error/40 bg-error-container/80 px-4 py-3 text-xs text-on-error-container">
                    <MaterialIcon name="error" size="sm" className="shrink-0 mt-0.5" />
                    <span>{formError}</span>
                </div>
            )}

            {/* Non-destructive GHG Activities Prefill Helper */}
            {canWrite && (
                <Card className="p-4 border-emerald-200 bg-emerald-50/50 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-0.5">
                        <h3 className="font-display text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                            <MaterialIcon name="auto_fix_high" size="xs" className="text-emerald-700" />
                            <span>Import Suggested Scope 1 / 2 from GHG Activities</span>
                        </h3>
                        <p className="text-[11px] text-emerald-900/80">
                            {prefillData
                                ? `Found ${prefillData.fuel_activity_count} fuel & ${prefillData.electricity_activity_count} electricity records: Scope 1 = ${prefillData.suggested_scope1_tco2e.toFixed(2)} tCO₂e, Scope 2 = ${prefillData.suggested_scope2_tco2e.toFixed(2)} tCO₂e (${prefillData.suggested_electricity_mwh.toFixed(2)} MWh).`
                                : "Pull non-destructive suggestions from your linked reporting period's Scope 1 & 2 activity logs."}
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={loadingPrefill}
                            onClick={handleFetchPrefill}
                            className="text-xs">
                            {loadingPrefill ? "Checking..." : prefillData ? "Refresh Suggestion" : "Check Activities"}
                        </Button>
                        {prefillData && (
                            <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={applyPrefillToDraft}
                                className="text-xs">
                                Apply to Draft
                            </Button>
                        )}
                    </div>
                </Card>
            )}

            {/* Auto-Aggregated Sheet B Summary & Section 2(b) Methodology Breakdown */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card className="p-5 border-outline-variant/60 space-y-3">
                    <h3 className="font-display text-sm font-bold text-slate-900 border-b border-outline-variant/40 pb-2">
                        Auto-Aggregated from Sheet B (Read-Only)
                    </h3>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                        <div className="rounded-lg bg-slate-50 p-3 border border-slate-200/70">
                            <span className="block text-[10px] font-bold text-slate-400 uppercase">
                                Fuel Input
                            </span>
                            <span className="font-display text-sm font-bold text-slate-900 tabular-nums">
                                {initial.auto_total_fuel_input_tj.toLocaleString("en-US", {
                                    maximumFractionDigits: 2,
                                })}{" "}
                                TJ
                            </span>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-3 border border-slate-200/70">
                            <span className="block text-[10px] font-bold text-slate-400 uppercase">
                                Auto CO₂
                            </span>
                            <span className="font-display text-sm font-bold text-slate-900 tabular-nums">
                                {initial.auto_co2_tco2e.toLocaleString("en-US", {
                                    maximumFractionDigits: 2,
                                })}{" "}
                                t
                            </span>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-3 border border-slate-200/70">
                            <span className="block text-[10px] font-bold text-slate-400 uppercase">
                                Auto Biomass
                            </span>
                            <span className="font-display text-sm font-bold text-emerald-700 tabular-nums">
                                {initial.auto_biomass_tco2e.toLocaleString("en-US", {
                                    maximumFractionDigits: 2,
                                })}{" "}
                                t
                            </span>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-3 border border-slate-200/70">
                            <span className="block text-[10px] font-bold text-slate-400 uppercase">
                                Auto N₂O (CO₂e)
                            </span>
                            <span className="font-display text-sm font-bold text-purple-800 tabular-nums">
                                {initial.auto_n2o_tco2e.toLocaleString("en-US", {
                                    maximumFractionDigits: 2,
                                })}{" "}
                                t
                            </span>
                        </div>
                    </div>
                </Card>

                <Card className="p-5 border-outline-variant/60 space-y-3">
                    <h3 className="font-display text-sm font-bold text-slate-900 border-b border-outline-variant/40 pb-2">
                        Section 2(b): Breakdown by Monitoring Methodology
                    </h3>
                    <div className="grid grid-cols-3 gap-3 text-xs">
                        <div className="rounded-lg bg-blue-50/60 p-3 border border-blue-200/70">
                            <span className="block text-[10px] font-bold text-blue-800 uppercase">
                                Calculation-Based
                            </span>
                            <span className="font-display text-sm font-bold text-blue-950 tabular-nums">
                                {initial.calculation_based_tco2e.toLocaleString("en-US", {
                                    maximumFractionDigits: 2,
                                })}{" "}
                                tCO₂e
                            </span>
                        </div>
                        <div className="rounded-lg bg-purple-50/60 p-3 border border-purple-200/70">
                            <span className="block text-[10px] font-bold text-purple-800 uppercase">
                                Measurement (CEMS)
                            </span>
                            <span className="font-display text-sm font-bold text-purple-950 tabular-nums">
                                {initial.measurement_based_tco2e.toLocaleString("en-US", {
                                    maximumFractionDigits: 2,
                                })}{" "}
                                tCO₂e
                            </span>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-3 border border-slate-200/70">
                            <span className="block text-[10px] font-bold text-slate-500 uppercase">
                                Other / Residual
                            </span>
                            <span className="font-display text-sm font-bold text-slate-900 tabular-nums">
                                {initial.other_residual_tco2e.toLocaleString("en-US", {
                                    maximumFractionDigits: 2,
                                })}{" "}
                                tCO₂e
                            </span>
                        </div>
                    </div>
                </Card>
            </div>

            <fieldset disabled={!canWrite} className="space-y-6 border-0 p-0 m-0">
                {/* Section 1: Fuel Balance */}
                <Card className="p-6 border-outline-variant/60 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/40 pb-3">
                        <div>
                            <h3 className="font-display text-base font-bold text-slate-900">
                                1. Fuel Balance (TJ)
                            </h3>
                            <p className="text-xs text-slate-500">
                                Allocate effective total fuel input across CBAM production, electricity generation, and non-CBAM activities.
                            </p>
                        </div>
                        <span
                            className={`rounded-lg px-3 py-1 text-xs font-bold tabular-nums border ${
                                liveRestFuel < 0
                                    ? "bg-error-container text-on-error-container border-error/40"
                                    : "bg-emerald-50 text-emerald-900 border-emerald-200"
                            }`}>
                            Rest Fuel: {liveRestFuel.toFixed(2)} TJ
                        </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-4 text-xs">
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                                Manual Total Fuel (TJ)
                            </label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                value={manualTotalFuel}
                                onChange={(e) => setManualTotalFuel(e.target.value)}
                                placeholder={`Auto: ${initial.auto_total_fuel_input_tj.toFixed(2)}`}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums disabled:bg-slate-100"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                                Direct Fuel for CBAM (TJ)
                            </label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                value={directFuelCbam}
                                onChange={(e) => setDirectFuelCbam(e.target.value)}
                                placeholder="0.00"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums disabled:bg-slate-100"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                                Fuel for Electricity (TJ)
                            </label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                value={fuelForElec}
                                onChange={(e) => setFuelForElec(e.target.value)}
                                placeholder="0.00"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums disabled:bg-slate-100"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                                Direct Fuel Non-CBAM (TJ)
                            </label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                value={directFuelNonCbam}
                                onChange={(e) => setDirectFuelNonCbam(e.target.value)}
                                placeholder="0.00"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums disabled:bg-slate-100"
                            />
                        </div>
                    </div>
                </Card>

                {/* Section 2(a): GHG Balance Overrides & Indirect */}
                <Card className="p-6 border-outline-variant/60 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/40 pb-3">
                        <div>
                            <h3 className="font-display text-base font-bold text-slate-900">
                                2(a). GHG Balance Overrides &amp; Indirect Emissions (tCO₂e)
                            </h3>
                            <p className="text-xs text-slate-500">
                                Leave manual fields blank to use Sheet B auto-aggregated emissions automatically.
                            </p>
                        </div>
                        <div className="flex items-center gap-2 text-xs tabular-nums">
                            <span className="rounded bg-slate-100 px-2.5 py-1 font-semibold text-slate-800">
                                Effective Direct: {liveDirectTotal.toFixed(2)} tCO₂e
                            </span>
                            <span className="rounded bg-emerald-100 px-2.5 py-1 font-bold text-emerald-900">
                                Total (Direct + Indirect): {liveGrandTotal.toFixed(2)} tCO₂e
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-4 text-xs">
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                                Manual CO₂ Override
                            </label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                value={manualCo2}
                                onChange={(e) => setManualCo2(e.target.value)}
                                placeholder={`Auto: ${initial.auto_co2_tco2e.toFixed(2)}`}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums disabled:bg-slate-100"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                                Manual Biomass CO₂
                            </label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                value={manualBiomass}
                                onChange={(e) => setManualBiomass(e.target.value)}
                                placeholder={`Auto: ${initial.auto_biomass_tco2e.toFixed(2)}`}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums disabled:bg-slate-100"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                                Manual N₂O (tCO₂e)
                            </label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                value={manualN2o}
                                onChange={(e) => setManualN2o(e.target.value)}
                                placeholder={`Auto: ${initial.auto_n2o_tco2e.toFixed(2)}`}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums disabled:bg-slate-100"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                                Total Indirect Emissions
                            </label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                value={totalIndirect}
                                onChange={(e) => setTotalIndirect(e.target.value)}
                                placeholder="0.00"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums disabled:bg-slate-100"
                            />
                        </div>
                    </div>
                </Card>

                {/* Section 2(c): Data Quality & QA */}
                <Card className="p-6 border-outline-variant/60 space-y-4">
                    <h3 className="font-display text-base font-bold text-slate-900 border-b border-outline-variant/40 pb-2">
                        2(c). Data Quality &amp; Quality Assurance Statements
                    </h3>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                                Predominant Data Quality
                            </label>
                            <select
                                value={predominantQuality}
                                onChange={(e) => setPredominantQuality(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100">
                                <option value="">Select data quality...</option>
                                {(constants?.data_quality_options ?? []).map((opt) => (
                                    <option key={opt} value={opt}>
                                        {opt}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                                Default Values Justification{" "}
                                {requiresJustification && <span className="text-rose-500">*</span>}
                            </label>
                            <select
                                value={defaultJustification}
                                onChange={(e) => setDefaultJustification(e.target.value)}
                                className={`w-full rounded-lg border bg-white px-3 py-2 text-xs disabled:bg-slate-100 ${
                                    requiresJustification && !defaultJustification
                                        ? "border-amber-500 ring-1 ring-amber-400"
                                        : "border-slate-300"
                                }`}>
                                <option value="">Select justification (when applicable)...</option>
                                {(constants?.default_justification_options ?? []).map((opt) => (
                                    <option key={opt} value={opt}>
                                        {opt}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                                Quality Assurance / Verification
                            </label>
                            <select
                                value={qualityAssurance}
                                onChange={(e) => setQualityAssurance(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100">
                                <option value="">Select QA status...</option>
                                {(constants?.data_verification_options ?? []).map((opt) => (
                                    <option key={opt} value={opt}>
                                        {opt}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </Card>
            </fieldset>

            {canWrite && (
                <div className="flex justify-end pt-2">
                    <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        disabled={updateMutation.isPending}
                        className="gap-2 text-xs font-semibold">
                        <MaterialIcon name="save" size="sm" />
                        <span>
                            {updateMutation.isPending ? "Saving Sheet C..." : "Save Sheet C Balance"}
                        </span>
                    </Button>
                </div>
            )}
        </form>
    );
}
