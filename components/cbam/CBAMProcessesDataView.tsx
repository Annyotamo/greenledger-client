"use client";

import { useState } from "react";
import Link from "next/link";
import { AiAssistantFAB } from "@/components/dashboard/AiAssistantFAB";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
    useBulkUpdateCbamProcessesData,
    useCbamConstants,
    useCbamProcessesData,
    useCbamWorkspace,
    useUpdateCbamProcessData,
} from "@/lib/cbam/hooks";
import type {
    CBAMProcessEmissionDataInput,
    CBAMProcessEmissionDataResponse,
} from "@/lib/cbam/types";
import { formatCbamBoundaryLabel, parseCbamApiError } from "@/lib/cbam/validation";
import { useCbamStore } from "@/stores/cbam-store";
import { CBAMNavbar } from "./CBAMNavbar";
import { ProcessAllocationEditor, RouteAmountEditor } from "./CBAMSheetAllocations";
import { CBAMStatusBanner } from "./CBAMStatusBanner";

type ProcessDraft = Required<
    Omit<
        CBAMProcessEmissionDataInput,
        "waste_gas_imported_ef_tco2_per_tj" | "waste_gas_exported_ef_tco2_per_tj" | "electricity_ef_source"
    >
> & {
    waste_gas_imported_ef_tco2_per_tj: number | null;
    waste_gas_exported_ef_tco2_per_tj: number | null;
    electricity_ef_source: string | null;
};

function toProcessDraft(row: CBAMProcessEmissionDataResponse): ProcessDraft {
    return {
        route_production_amounts: row.route_production_amounts ?? [],
        produced_for_market_tonnes: row.produced_for_market_tonnes ?? 0,
        consumed_in_other_processes: row.consumed_in_other_processes ?? [],
        consumed_for_non_cbam_tonnes: row.consumed_for_non_cbam_tonnes ?? 0,
        measurable_heat_applicable: Boolean(row.measurable_heat_applicable),
        waste_gases_applicable: Boolean(row.waste_gases_applicable),
        directly_attributable_emissions_tco2e: row.directly_attributable_emissions_tco2e ?? 0,
        heat_imported_tj: row.heat_imported_tj ?? 0,
        heat_exported_tj: row.heat_exported_tj ?? 0,
        heat_imported_ef_tco2_per_tj: row.heat_imported_ef_tco2_per_tj ?? 0,
        heat_exported_ef_tco2_per_tj: row.heat_exported_ef_tco2_per_tj ?? 0,
        waste_gas_imported_tj: row.waste_gas_imported_tj ?? 0,
        waste_gas_exported_tj: row.waste_gas_exported_tj ?? 0,
        waste_gas_imported_ef_tco2_per_tj: row.waste_gas_imported_ef_tco2_per_tj ?? null,
        waste_gas_exported_ef_tco2_per_tj: row.waste_gas_exported_ef_tco2_per_tj ?? null,
        electricity_consumed_mwh: row.electricity_consumed_mwh ?? 0,
        electricity_ef_tco2_per_mwh: row.electricity_ef_tco2_per_mwh ?? 0,
        electricity_ef_source: row.electricity_ef_source ?? null,
        electricity_exported_mwh: row.electricity_exported_mwh ?? 0,
        electricity_exported_ef_tco2_per_mwh: row.electricity_exported_ef_tco2_per_mwh ?? 0,
    };
}

export function CBAMProcessesDataView() {
    const {
        canWrite,
        selectedInstallation,
        isLoading: loadingInst,
        error: workspaceError,
    } = useCbamWorkspace();
    const installationId = selectedInstallation?.id || "";

    const { data: processes = [], isLoading: loadingProcesses } =
        useCbamProcessesData(installationId);
    const { data: constants } = useCbamConstants();

    const versionKey = `${installationId}:${processes.map((p) => p.updated_at ?? p.process_id).join("|")}`;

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
                    <span className="text-secondary font-semibold">Sheet D_Processes</span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary tracking-tight">
                    Process Production &amp; Attributed Emissions (Sheet D)
                </h1>
                <p className="font-sans text-xs text-slate-500 max-w-3xl leading-relaxed">
                    Configure route production volumes, internal process-to-process allocations, measurable heat, regulated waste gases, and electricity consumption across configured processes P1..P10.
                </p>
            </div>

            {loadingInst || loadingProcesses ? (
                <div className="py-16 text-center text-xs text-slate-500">
                    Loading Sheet D process allocations...
                </div>
            ) : !installationId ? (
                <div className="rounded-xl border-2 border-dashed border-slate-300 p-8 text-center bg-slate-50">
                    <p className="text-xs text-slate-600">
                        Select or configure an active CBAM installation first.
                    </p>
                </div>
            ) : processes.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-slate-300 p-8 text-center bg-slate-50 space-y-3">
                    <MaterialIcon
                        name="precision_manufacturing"
                        size="lg"
                        className="text-slate-400 mx-auto"
                    />
                    <h3 className="font-bold text-slate-800 text-sm">
                        No Production Processes Configured in Sheet A
                    </h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                        Declare processes P1..P10 in Installation Setup (Sheet A) before entering production amounts and emissions in Sheet D.
                    </p>
                    {canWrite && (
                        <Link href="/tenant-cbam/installation">
                            <Button variant="primary" size="sm">
                                Configure Processes in Sheet A
                            </Button>
                        </Link>
                    )}
                </div>
            ) : (
                <ProcessesDataEditor
                    key={versionKey}
                    installationId={installationId}
                    initialRows={processes}
                    constants={constants}
                    canWrite={canWrite}
                />
            )}

            <AiAssistantFAB />
        </div>
    );
}

function ProcessesDataEditor({
    installationId,
    initialRows,
    constants,
    canWrite,
}: {
    installationId: string;
    initialRows: CBAMProcessEmissionDataResponse[];
    constants: ReturnType<typeof useCbamConstants>["data"];
    canWrite: boolean;
}) {
    const updateSingle = useUpdateCbamProcessData();
    const bulkUpdate = useBulkUpdateCbamProcessesData();
    const showBanner = useCbamStore((s) => s.showBanner);

    const [drafts, setDrafts] = useState<Record<string, ProcessDraft>>(() => {
        const map: Record<string, ProcessDraft> = {};
        for (const row of initialRows) {
            map[row.process_id] = toProcessDraft(row);
        }
        return map;
    });
    const [expandedId, setExpandedId] = useState<string>(initialRows[0]?.process_id ?? "");
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    function updateDraft(processId: string, patch: Partial<ProcessDraft>) {
        setDrafts((prev) => ({
            ...prev,
            [processId]: { ...prev[processId], ...patch },
        }));
    }

    async function handleSaveSingle(processId: string) {
        if (!canWrite) return;
        setErrorMsg(null);
        try {
            await updateSingle.mutateAsync({
                installationId,
                processId,
                payload: drafts[processId],
            });
            showBanner("success", `Process ${processId} saved cleanly to Sheet D.`);
        } catch (err) {
            const msg = parseCbamApiError(err, `Failed to save process ${processId}.`).message;
            setErrorMsg(msg);
            showBanner("error", msg);
        }
    }

    async function handleBulkSave() {
        if (!canWrite) return;
        setErrorMsg(null);
        try {
            await bulkUpdate.mutateAsync({
                installationId,
                payload: {
                    processes: initialRows.map((row) => ({
                        process_id: row.process_id,
                        ...drafts[row.process_id],
                    })),
                },
            });
            showBanner("success", "All Sheet D processes saved successfully.");
        } catch (err) {
            const msg = parseCbamApiError(err, "Failed to bulk save Sheet D processes.").message;
            setErrorMsg(msg);
            showBanner("error", msg);
        }
    }

    const efNatGas = constants?.ef_natural_gas_tco2_per_tj ?? 56.1;
    const wgCredit = constants?.waste_gas_export_credit_factor ?? 0.667;

    return (
        <div className="space-y-4">
            {errorMsg && (
                <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-error/40 bg-error-container/80 px-4 py-3 text-xs text-on-error-container">
                    <MaterialIcon name="error" size="sm" className="shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                </div>
            )}

            {canWrite && (
                <div className="flex items-center justify-end gap-2">
                    <Button
                        type="button"
                        variant="primary"
                        size="md"
                        disabled={bulkUpdate.isPending}
                        onClick={handleBulkSave}
                        className="gap-2 text-xs font-semibold">
                        <MaterialIcon name="save" size="sm" />
                        <span>
                            {bulkUpdate.isPending
                                ? "Saving All Processes..."
                                : "Save All Processes (Bulk)"}
                        </span>
                    </Button>
                </div>
            )}

            {initialRows.map((row) => {
                const draft = drafts[row.process_id];
                const isExpanded = expandedId === row.process_id;
                const totalProd = draft.route_production_amounts.reduce(
                    (acc, r) => acc + (r.amount_tonnes || 0),
                    0,
                );
                const internalConsumed = draft.consumed_in_other_processes.reduce(
                    (acc, c) => acc + (c.amount_tonnes || 0),
                    0,
                );
                const controlBalance =
                    totalProd -
                    (draft.produced_for_market_tonnes +
                        internalConsumed +
                        draft.consumed_for_non_cbam_tonnes);
                const isBalanced = Math.abs(controlBalance) <= 0.0001;

                const netHeat = draft.measurable_heat_applicable
                    ? draft.heat_imported_tj * draft.heat_imported_ef_tco2_per_tj -
                      draft.heat_exported_tj * draft.heat_exported_ef_tco2_per_tj
                    : 0;
                const netWasteGas = draft.waste_gases_applicable
                    ? draft.waste_gas_imported_tj *
                          (draft.waste_gas_imported_ef_tco2_per_tj ?? efNatGas) -
                      draft.waste_gas_exported_tj *
                          (draft.waste_gas_exported_ef_tco2_per_tj ?? efNatGas) *
                          wgCredit
                    : 0;
                const elecExportCredit =
                    draft.electricity_exported_mwh * draft.electricity_exported_ef_tco2_per_mwh;
                const liveDirect =
                    draft.directly_attributable_emissions_tco2e +
                    netHeat +
                    netWasteGas -
                    elecExportCredit;
                const liveIndirect =
                    draft.electricity_consumed_mwh * draft.electricity_ef_tco2_per_mwh;

                const otherProcessTargets = initialRows
                    .filter((other) => other.process_id !== row.process_id)
                    .map((other) => ({
                        process_id: other.process_id,
                        process_name: other.process_name,
                    }));

                return (
                    <Card key={row.process_id} className="border-outline-variant/60 shadow-sm overflow-hidden">
                        <button
                            type="button"
                            onClick={() =>
                                setExpandedId(isExpanded ? "" : row.process_id)
                            }
                            className="w-full flex flex-wrap items-center justify-between gap-3 p-4 bg-surface-container-low/60 hover:bg-surface-container-low transition-colors text-left cursor-pointer">
                            <div className="flex items-center gap-3">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-900 font-bold text-xs tabular-nums">
                                    {row.process_id}
                                </span>
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-display text-sm font-bold text-slate-900">
                                            {row.process_name}
                                        </span>
                                        <span className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                                            {row.target_category_name || row.target_category_id}
                                        </span>
                                        <span className="rounded bg-purple-50 border border-purple-200 px-2 py-0.5 text-[10px] font-semibold text-purple-800">
                                            {formatCbamBoundaryLabel(row.boundary_mode)}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                                        Prod: {totalProd.toFixed(2)} t · Direct: {liveDirect.toFixed(2)} tCO₂e · Indirect: {liveIndirect.toFixed(2)} tCO₂e
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <span
                                    className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold tabular-nums border ${
                                        isBalanced
                                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                            : "bg-amber-50 text-amber-800 border-amber-300"
                                    }`}>
                                    {isBalanced
                                        ? "Balanced (0.00 t)"
                                        : `Control Balance: ${controlBalance.toFixed(2)} t`}
                                </span>
                                <MaterialIcon
                                    name={isExpanded ? "expand_less" : "expand_more"}
                                    size="sm"
                                    className="text-slate-500"
                                />
                            </div>
                        </button>

                        {isExpanded && (
                            <div className="p-5 space-y-5 border-t border-outline-variant/40 text-xs">
                                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                                    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
                                        <RouteAmountEditor
                                            label="Route Production Amounts (t)"
                                            items={draft.route_production_amounts}
                                            maxItems={8}
                                            readOnly={!canWrite}
                                            onChange={(items) =>
                                                updateDraft(row.process_id, {
                                                    route_production_amounts: items,
                                                })
                                            }
                                        />

                                        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                                            <div className="space-y-1">
                                                <label className="block text-[11px] font-semibold text-slate-500">
                                                    Produced for Market (t)
                                                </label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    disabled={!canWrite}
                                                    value={draft.produced_for_market_tonnes}
                                                    onChange={(e) =>
                                                        updateDraft(row.process_id, {
                                                            produced_for_market_tonnes: Math.max(
                                                                0,
                                                                Number(e.target.value) || 0,
                                                            ),
                                                        })
                                                    }
                                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:bg-slate-100"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="block text-[11px] font-semibold text-slate-500">
                                                    Consumed Non-CBAM (t)
                                                </label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    disabled={!canWrite}
                                                    value={draft.consumed_for_non_cbam_tonnes}
                                                    onChange={(e) =>
                                                        updateDraft(row.process_id, {
                                                            consumed_for_non_cbam_tonnes: Math.max(
                                                                0,
                                                                Number(e.target.value) || 0,
                                                            ),
                                                        })
                                                    }
                                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:bg-slate-100"
                                                />
                                            </div>
                                        </div>

                                        <ProcessAllocationEditor
                                            label="Consumed in Other Installation Processes"
                                            items={draft.consumed_in_other_processes}
                                            targetOptions={otherProcessTargets}
                                            maxItems={9}
                                            readOnly={!canWrite}
                                            onChange={(items) =>
                                                updateDraft(row.process_id, {
                                                    consumed_in_other_processes: items,
                                                })
                                            }
                                        />
                                    </div>

                                    <div className="space-y-4">
                                        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                                            <label className="block text-[11px] font-semibold text-slate-600 uppercase">
                                                Directly Attributable Emissions (tCO₂e)
                                            </label>
                                            <input
                                                type="number"
                                                step="any"
                                                min="0"
                                                disabled={!canWrite}
                                                value={draft.directly_attributable_emissions_tco2e}
                                                onChange={(e) =>
                                                    updateDraft(row.process_id, {
                                                        directly_attributable_emissions_tco2e:
                                                            Math.max(
                                                                0,
                                                                Number(e.target.value) || 0,
                                                            ),
                                                    })
                                                }
                                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums disabled:bg-slate-100"
                                            />

                                            <div className="flex flex-wrap gap-4 pt-2">
                                                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        disabled={!canWrite}
                                                        checked={draft.measurable_heat_applicable}
                                                        onChange={(e) =>
                                                            updateDraft(row.process_id, {
                                                                measurable_heat_applicable:
                                                                    e.target.checked,
                                                            })
                                                        }
                                                        className="rounded border-slate-300 text-emerald-700"
                                                    />
                                                    <span>Measurable Heat Applicable</span>
                                                </label>

                                                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        disabled={!canWrite}
                                                        checked={draft.waste_gases_applicable}
                                                        onChange={(e) =>
                                                            updateDraft(row.process_id, {
                                                                waste_gases_applicable:
                                                                    e.target.checked,
                                                            })
                                                        }
                                                        className="rounded border-slate-300 text-emerald-700"
                                                    />
                                                    <span>Waste Gases Applicable</span>
                                                </label>
                                            </div>
                                        </div>

                                        {draft.measurable_heat_applicable && (
                                            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-2">
                                                <span className="block text-[11px] font-bold text-amber-900 uppercase">
                                                    Measurable Heat Balance (Net: {netHeat.toFixed(2)} tCO₂e)
                                                </span>
                                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                                    <div className="space-y-1">
                                                        <label className="text-[10px] text-slate-600">Import (TJ)</label>
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            min="0"
                                                            disabled={!canWrite}
                                                            value={draft.heat_imported_tj}
                                                            onChange={(e) =>
                                                                updateDraft(row.process_id, {
                                                                    heat_imported_tj: Math.max(0, Number(e.target.value) || 0),
                                                                })
                                                            }
                                                            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-[10px] text-slate-600">Import EF</label>
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            min="0"
                                                            disabled={!canWrite}
                                                            value={draft.heat_imported_ef_tco2_per_tj}
                                                            onChange={(e) =>
                                                                updateDraft(row.process_id, {
                                                                    heat_imported_ef_tco2_per_tj: Math.max(0, Number(e.target.value) || 0),
                                                                })
                                                            }
                                                            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-[10px] text-slate-600">Export (TJ)</label>
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            min="0"
                                                            disabled={!canWrite}
                                                            value={draft.heat_exported_tj}
                                                            onChange={(e) =>
                                                                updateDraft(row.process_id, {
                                                                    heat_exported_tj: Math.max(0, Number(e.target.value) || 0),
                                                                })
                                                            }
                                                            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-[10px] text-slate-600">Export EF</label>
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            min="0"
                                                            disabled={!canWrite}
                                                            value={draft.heat_exported_ef_tco2_per_tj}
                                                            onChange={(e) =>
                                                                updateDraft(row.process_id, {
                                                                    heat_exported_ef_tco2_per_tj: Math.max(0, Number(e.target.value) || 0),
                                                                })
                                                            }
                                                            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {draft.waste_gases_applicable && (
                                            <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-2">
                                                <span className="block text-[11px] font-bold text-indigo-900 uppercase">
                                                    Waste Gases Benchmark (Net: {netWasteGas.toFixed(2)} tCO₂e)
                                                </span>
                                                <p className="text-[10px] text-indigo-800">
                                                    Leave EF blank to apply official EU benchmark ({efNatGas} tCO₂/TJ import, ×{wgCredit} export credit).
                                                </p>
                                                <div className="grid grid-cols-2 gap-2">
                                                    <div className="space-y-1">
                                                        <label className="text-[10px] text-slate-600">WG Imported (TJ)</label>
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            min="0"
                                                            disabled={!canWrite}
                                                            value={draft.waste_gas_imported_tj}
                                                            onChange={(e) =>
                                                                updateDraft(row.process_id, {
                                                                    waste_gas_imported_tj: Math.max(0, Number(e.target.value) || 0),
                                                                })
                                                            }
                                                            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-[10px] text-slate-600">WG Exported (TJ)</label>
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            min="0"
                                                            disabled={!canWrite}
                                                            value={draft.waste_gas_exported_tj}
                                                            onChange={(e) =>
                                                                updateDraft(row.process_id, {
                                                                    waste_gas_exported_tj: Math.max(0, Number(e.target.value) || 0),
                                                                })
                                                            }
                                                            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                                            <span className="block text-[11px] font-bold text-slate-700 uppercase">
                                                Indirect Electricity &amp; Exported Electricity
                                            </span>
                                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                                <div className="space-y-1">
                                                    <label className="text-[10px] text-slate-600">Consumed (MWh)</label>
                                                    <input
                                                        type="number"
                                                        step="any"
                                                        min="0"
                                                        disabled={!canWrite}
                                                        value={draft.electricity_consumed_mwh}
                                                        onChange={(e) =>
                                                            updateDraft(row.process_id, {
                                                                electricity_consumed_mwh: Math.max(0, Number(e.target.value) || 0),
                                                            })
                                                        }
                                                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <label className="text-[10px] text-slate-600">EF (tCO₂/MWh)</label>
                                                    <input
                                                        type="number"
                                                        step="any"
                                                        min="0"
                                                        disabled={!canWrite}
                                                        value={draft.electricity_ef_tco2_per_mwh}
                                                        onChange={(e) =>
                                                            updateDraft(row.process_id, {
                                                                electricity_ef_tco2_per_mwh: Math.max(0, Number(e.target.value) || 0),
                                                            })
                                                        }
                                                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <label className="text-[10px] text-slate-600">EF Source</label>
                                                    <select
                                                        disabled={!canWrite}
                                                        value={draft.electricity_ef_source ?? ""}
                                                        onChange={(e) =>
                                                            updateDraft(row.process_id, {
                                                                electricity_ef_source: e.target.value || null,
                                                            })
                                                        }
                                                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs">
                                                        <option value="">Select source...</option>
                                                        {(constants?.electricity_ef_sources ?? []).map((s) => (
                                                            <option key={s} value={s}>
                                                                {s}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {canWrite && (
                                    <div className="flex justify-end pt-2 border-t border-outline-variant/40">
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            disabled={updateSingle.isPending}
                                            onClick={() => handleSaveSingle(row.process_id)}
                                            className="gap-1.5 text-xs font-semibold">
                                            <MaterialIcon name="save" size="xs" />
                                            <span>Save Process {row.process_id}</span>
                                        </Button>
                                    </div>
                                )}
                            </div>
                        )}
                    </Card>
                );
            })}
        </div>
    );
}
