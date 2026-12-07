"use client";

import { useState } from "react";
import Link from "next/link";
import { AiAssistantFAB } from "@/components/dashboard/AiAssistantFAB";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
    useBulkUpdateCbamPrecursorsData,
    useCbamConstants,
    useCbamPrecursorsData,
    useCbamProcessesData,
    useCbamWorkspace,
    useUpdateCbamPrecursorData,
} from "@/lib/cbam/hooks";
import type {
    CBAMDataSourceType,
    CBAMPurchasedPrecursorDataInput,
    CBAMPurchasedPrecursorDataResponse,
} from "@/lib/cbam/types";
import { parseCbamApiError } from "@/lib/cbam/validation";
import { useCbamStore } from "@/stores/cbam-store";
import { CBAMNavbar } from "./CBAMNavbar";
import { ProcessAllocationEditor, RouteAmountEditor } from "./CBAMSheetAllocations";
import { CBAMStatusBanner } from "./CBAMStatusBanner";

type PrecursorDraft = Required<Omit<CBAMPurchasedPrecursorDataInput, "default_values_justification">> & {
    default_values_justification: string | null;
};

function toPrecursorDraft(row: CBAMPurchasedPrecursorDataResponse): PrecursorDraft {
    return {
        route_purchased_amounts: row.route_purchased_amounts ?? [],
        consumed_in_processes: row.consumed_in_processes ?? [],
        consumed_other_tonnes: row.consumed_other_tonnes ?? 0,
        see_direct_tco2e_per_t: row.see_direct_tco2e_per_t ?? 0,
        see_direct_source: row.see_direct_source ?? "Default",
        specific_electricity_mwh_per_t: row.specific_electricity_mwh_per_t ?? 0,
        elec_cons_source: row.elec_cons_source ?? "Default",
        electricity_ef_tco2_per_mwh: row.electricity_ef_tco2_per_mwh ?? 0,
        electricity_ef_source: row.electricity_ef_source ?? "D.4.1",
        default_values_justification: row.default_values_justification ?? null,
    };
}

export function CBAMPrecursorsDataView() {
    const {
        canWrite,
        selectedInstallation,
        isLoading: loadingInst,
        error: workspaceError,
    } = useCbamWorkspace();
    const installationId = selectedInstallation?.id || "";

    const { data: precursors = [], isLoading: loadingPrecursors } =
        useCbamPrecursorsData(installationId);
    const { data: processes = [] } = useCbamProcessesData(installationId);
    const { data: constants } = useCbamConstants();

    const versionKey = `${installationId}:${precursors.map((p) => p.updated_at ?? p.precursor_id).join("|")}`;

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
                    <span className="text-secondary font-semibold">Sheet E_PurchPrec</span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary tracking-tight">
                    Purchased Precursors Consumption &amp; SEE (Sheet E)
                </h1>
                <p className="font-sans text-xs text-slate-500 max-w-3xl leading-relaxed">
                    Allocate imported precursors PP1..PP20 across installation processes P1..P10, declare supplier specific embedded emissions (SEE), and provide EU CBAM justification whenever default/unknown values are used.
                </p>
            </div>

            {loadingInst || loadingPrecursors ? (
                <div className="py-16 text-center text-xs text-slate-500">
                    Loading Sheet E purchased precursors...
                </div>
            ) : !installationId ? (
                <div className="rounded-xl border-2 border-dashed border-slate-300 p-8 text-center bg-slate-50">
                    <p className="text-xs text-slate-600">
                        Select or configure an active CBAM installation first.
                    </p>
                </div>
            ) : precursors.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-slate-300 p-8 text-center bg-slate-50 space-y-3">
                    <MaterialIcon
                        name="local_shipping"
                        size="lg"
                        className="text-slate-400 mx-auto"
                    />
                    <h3 className="font-bold text-slate-800 text-sm">
                        No Purchased Precursors Configured in Sheet A
                    </h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                        Declare purchased precursors PP1..PP20 in Installation Setup (Sheet A) before entering Sheet E data.
                    </p>
                    {canWrite && (
                        <Link href="/tenant-cbam/installation">
                            <Button variant="primary" size="sm">
                                Configure Precursors in Sheet A
                            </Button>
                        </Link>
                    )}
                </div>
            ) : (
                <PrecursorsDataEditor
                    key={versionKey}
                    installationId={installationId}
                    initialRows={precursors}
                    processOptions={processes.map((p) => ({
                        process_id: p.process_id,
                        process_name: p.process_name,
                    }))}
                    constants={constants}
                    canWrite={canWrite}
                />
            )}

            <AiAssistantFAB />
        </div>
    );
}

function PrecursorsDataEditor({
    installationId,
    initialRows,
    processOptions,
    constants,
    canWrite,
}: {
    installationId: string;
    initialRows: CBAMPurchasedPrecursorDataResponse[];
    processOptions: Array<{ process_id: string; process_name: string }>;
    constants: ReturnType<typeof useCbamConstants>["data"];
    canWrite: boolean;
}) {
    const updateSingle = useUpdateCbamPrecursorData();
    const bulkUpdate = useBulkUpdateCbamPrecursorsData();
    const showBanner = useCbamStore((s) => s.showBanner);

    const [drafts, setDrafts] = useState<Record<string, PrecursorDraft>>(() => {
        const map: Record<string, PrecursorDraft> = {};
        for (const row of initialRows) {
            map[row.precursor_id] = toPrecursorDraft(row);
        }
        return map;
    });
    const [expandedId, setExpandedId] = useState<string>(initialRows[0]?.precursor_id ?? "");
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    function updateDraft(precursorId: string, patch: Partial<PrecursorDraft>) {
        setDrafts((prev) => ({
            ...prev,
            [precursorId]: { ...prev[precursorId], ...patch },
        }));
    }

    function validateDraft(precursorId: string, draft: PrecursorDraft): string | null {
        const needsJustification =
            draft.see_direct_source !== "Measured" || draft.elec_cons_source !== "Measured";
        if (needsJustification && !draft.default_values_justification?.trim()) {
            return `Precursor ${precursorId} requires Default Values Justification because Direct or Electricity source is not "Measured".`;
        }
        return null;
    }

    async function handleSaveSingle(precursorId: string) {
        if (!canWrite) return;
        const draft = drafts[precursorId];
        const validationErr = validateDraft(precursorId, draft);
        if (validationErr) {
            setErrorMsg(validationErr);
            return;
        }
        setErrorMsg(null);
        try {
            await updateSingle.mutateAsync({
                installationId,
                precursorId,
                payload: draft,
            });
            showBanner("success", `Precursor ${precursorId} saved to Sheet E.`);
        } catch (err) {
            const msg = parseCbamApiError(err, `Failed to save precursor ${precursorId}.`).message;
            setErrorMsg(msg);
            showBanner("error", msg);
        }
    }

    async function handleBulkSave() {
        if (!canWrite) return;
        for (const row of initialRows) {
            const validationErr = validateDraft(row.precursor_id, drafts[row.precursor_id]);
            if (validationErr) {
                setErrorMsg(validationErr);
                setExpandedId(row.precursor_id);
                return;
            }
        }
        setErrorMsg(null);
        try {
            await bulkUpdate.mutateAsync({
                installationId,
                payload: {
                    precursors: initialRows.map((row) => ({
                        precursor_id: row.precursor_id,
                        ...drafts[row.precursor_id],
                    })),
                },
            });
            showBanner("success", "All Sheet E purchased precursors saved successfully.");
        } catch (err) {
            const msg = parseCbamApiError(err, "Failed to bulk save Sheet E precursors.").message;
            setErrorMsg(msg);
            showBanner("error", msg);
        }
    }

    const sourceOptions: CBAMDataSourceType[] =
        constants?.precursor_source_options ?? ["Measured", "Default", "Unknown"];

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
                <div className="flex justify-end">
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
                                ? "Saving All Precursors..."
                                : "Save All Precursors (Bulk)"}
                        </span>
                    </Button>
                </div>
            )}

            {initialRows.map((row) => {
                const draft = drafts[row.precursor_id];
                const isExpanded = expandedId === row.precursor_id;
                const totalPurchased = draft.route_purchased_amounts.reduce(
                    (acc, r) => acc + (r.amount_tonnes || 0),
                    0,
                );
                const allocated = draft.consumed_in_processes.reduce(
                    (acc, c) => acc + (c.amount_tonnes || 0),
                    0,
                );
                const controlBalance = totalPurchased - (allocated + draft.consumed_other_tonnes);
                const isBalanced = Math.abs(controlBalance) <= 0.0001;
                const seeIndirect =
                    draft.specific_electricity_mwh_per_t * draft.electricity_ef_tco2_per_mwh;
                const needsJustification =
                    draft.see_direct_source !== "Measured" ||
                    draft.elec_cons_source !== "Measured";

                return (
                    <Card key={row.precursor_id} className="border-outline-variant/60 shadow-sm overflow-hidden">
                        <button
                            type="button"
                            onClick={() =>
                                setExpandedId(isExpanded ? "" : row.precursor_id)
                            }
                            className="w-full flex flex-wrap items-center justify-between gap-3 p-4 bg-surface-container-low/60 hover:bg-surface-container-low transition-colors text-left cursor-pointer">
                            <div className="flex items-center gap-3">
                                <span className="inline-flex h-8 px-2.5 items-center justify-center rounded-lg bg-amber-100 text-amber-900 font-bold text-xs tabular-nums">
                                    {row.precursor_id}
                                </span>
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-display text-sm font-bold text-slate-900">
                                            {row.precursor_name}
                                        </span>
                                        <span className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                                            {row.country_code}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                                        Purchased: {totalPurchased.toFixed(2)} t · SEE Direct: {draft.see_direct_tco2e_per_t.toFixed(3)} · SEE Indirect: {seeIndirect.toFixed(3)} tCO₂e/t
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
                                        : `Balance: ${controlBalance.toFixed(2)} t`}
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
                                            label="Purchased Amounts by Route (t)"
                                            items={draft.route_purchased_amounts}
                                            maxItems={8}
                                            readOnly={!canWrite}
                                            onChange={(items) =>
                                                updateDraft(row.precursor_id, {
                                                    route_purchased_amounts: items,
                                                })
                                            }
                                        />

                                        <ProcessAllocationEditor
                                            label="Consumed in Installation Processes"
                                            items={draft.consumed_in_processes}
                                            targetOptions={processOptions}
                                            maxItems={10}
                                            readOnly={!canWrite}
                                            onChange={(items) =>
                                                updateDraft(row.precursor_id, {
                                                    consumed_in_processes: items,
                                                })
                                            }
                                        />

                                        <div className="space-y-1 pt-2 border-t border-slate-200">
                                            <label className="block text-[11px] font-semibold text-slate-500">
                                                Consumed for Other Purposes (t)
                                            </label>
                                            <input
                                                type="number"
                                                step="any"
                                                min="0"
                                                disabled={!canWrite}
                                                value={draft.consumed_other_tonnes}
                                                onChange={(e) =>
                                                    updateDraft(row.precursor_id, {
                                                        consumed_other_tonnes: Math.max(
                                                            0,
                                                            Number(e.target.value) || 0,
                                                        ),
                                                    })
                                                }
                                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:bg-slate-100"
                                            />
                                        </div>
                                    </div>

                                    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            <div className="space-y-1">
                                                <label className="block text-[11px] font-semibold text-slate-500">
                                                    SEE Direct (tCO₂e/t)
                                                </label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    disabled={!canWrite}
                                                    value={draft.see_direct_tco2e_per_t}
                                                    onChange={(e) =>
                                                        updateDraft(row.precursor_id, {
                                                            see_direct_tco2e_per_t: Math.max(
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
                                                    Direct Source
                                                </label>
                                                <select
                                                    disabled={!canWrite}
                                                    value={draft.see_direct_source}
                                                    onChange={(e) =>
                                                        updateDraft(row.precursor_id, {
                                                            see_direct_source: e.target
                                                                .value as CBAMDataSourceType,
                                                        })
                                                    }
                                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100">
                                                    {sourceOptions.map((opt) => (
                                                        <option key={opt} value={opt}>
                                                            {opt}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            <div className="space-y-1">
                                                <label className="block text-[11px] font-semibold text-slate-500">
                                                    Specific Electricity (MWh/t)
                                                </label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    disabled={!canWrite}
                                                    value={draft.specific_electricity_mwh_per_t}
                                                    onChange={(e) =>
                                                        updateDraft(row.precursor_id, {
                                                            specific_electricity_mwh_per_t:
                                                                Math.max(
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
                                                    Electricity Cons. Source
                                                </label>
                                                <select
                                                    disabled={!canWrite}
                                                    value={draft.elec_cons_source}
                                                    onChange={(e) =>
                                                        updateDraft(row.precursor_id, {
                                                            elec_cons_source: e.target
                                                                .value as CBAMDataSourceType,
                                                        })
                                                    }
                                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100">
                                                    {sourceOptions.map((opt) => (
                                                        <option key={opt} value={opt}>
                                                            {opt}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            <div className="space-y-1">
                                                <label className="block text-[11px] font-semibold text-slate-500">
                                                    Electricity EF (tCO₂/MWh)
                                                </label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    disabled={!canWrite}
                                                    value={draft.electricity_ef_tco2_per_mwh}
                                                    onChange={(e) =>
                                                        updateDraft(row.precursor_id, {
                                                            electricity_ef_tco2_per_mwh: Math.max(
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
                                                    Electricity EF Source
                                                </label>
                                                <select
                                                    disabled={!canWrite}
                                                    value={draft.electricity_ef_source}
                                                    onChange={(e) =>
                                                        updateDraft(row.precursor_id, {
                                                            electricity_ef_source: e.target.value,
                                                        })
                                                    }
                                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100">
                                                    {(constants?.electricity_ef_sources ?? ["D.4.1"]).map(
                                                        (s) => (
                                                            <option key={s} value={s}>
                                                                {s}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="space-y-1">
                                            <label className="block text-[11px] font-semibold text-slate-500">
                                                Default Values Justification{" "}
                                                {needsJustification && (
                                                    <span className="text-rose-500">* (Required)</span>
                                                )}
                                            </label>
                                            <select
                                                disabled={!canWrite}
                                                value={draft.default_values_justification ?? ""}
                                                onChange={(e) =>
                                                    updateDraft(row.precursor_id, {
                                                        default_values_justification:
                                                            e.target.value || null,
                                                    })
                                                }
                                                className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100 ${
                                                    needsJustification &&
                                                    !draft.default_values_justification
                                                        ? "border-amber-500 ring-1 ring-amber-400"
                                                        : "border-slate-300"
                                                }`}>
                                                <option value="">
                                                    {needsJustification
                                                        ? "Select required justification..."
                                                        : "Not required (Both sources Measured)"}
                                                </option>
                                                {(constants?.default_justification_options ?? []).map(
                                                    (opt) => (
                                                        <option key={opt} value={opt}>
                                                            {opt}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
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
                                            onClick={() => handleSaveSingle(row.precursor_id)}
                                            className="gap-1.5 text-xs font-semibold">
                                            <MaterialIcon name="save" size="xs" />
                                            <span>Save Precursor {row.precursor_id}</span>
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
