"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AiAssistantFAB } from "@/components/dashboard/AiAssistantFAB";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { previewCbamChpUnit } from "@/lib/cbam/api";
import {
    useCbamCurrencies,
    useCbamTools,
    useCbamWorkspace,
    usePreviewCbamCarbonPrice,
    useUpdateCbamChpUnit,
} from "@/lib/cbam/hooks";
import type {
    CBAMCarbonPricePreviewItemInput,
    CBAMCarbonPricePreviewResponse,
    CBAMCHPUnitInput,
    CBAMCHPUnitResponse,
} from "@/lib/cbam/types";
import { parseCbamApiError } from "@/lib/cbam/validation";
import { useCbamStore } from "@/stores/cbam-store";
import { CBAMNavbar } from "./CBAMNavbar";
import { CBAMStatusBanner } from "./CBAMStatusBanner";

function toOptNum(val: string): number | null {
    if (val.trim() === "") return null;
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? n : null;
}

export function CBAMToolsView() {
    const {
        canWrite,
        selectedInstallation,
        isLoading: loadingInst,
        error: workspaceError,
    } = useCbamWorkspace();
    const installationId = selectedInstallation?.id || "";

    const { data: chpUnits = [], isLoading: loadingTools } = useCbamTools(installationId);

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
                    <span className="text-secondary font-semibold">Sheet F_Tools</span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary tracking-tight">
                    CHP Allocation Tool &amp; Carbon Price Calculator (Sheet F)
                </h1>
                <p className="font-sans text-xs text-slate-500 max-w-3xl leading-relaxed">
                    Allocate Combined Heat and Power (CHP Units 1 &amp; 2) emissions between measurable heat and electricity using EU CBAM reference efficiencies, and preview Carbon Price Due in 167 ISO 4217 currencies.
                </p>
            </div>

            {loadingInst || loadingTools ? (
                <div className="py-16 text-center text-xs text-slate-500">
                    Loading Sheet F tools...
                </div>
            ) : !installationId ? (
                <div className="rounded-xl border-2 border-dashed border-slate-300 p-8 text-center bg-slate-50">
                    <p className="text-xs text-slate-600">
                        Select or configure an active CBAM installation first.
                    </p>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* Sub-panel 1: CHP Units 1 & 2 */}
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                        {([1, 2] as const).map((unitIdx) => {
                            const existing = chpUnits.find((u) => u.unit_index === unitIdx);
                            return (
                                <CHPUnitCard
                                    key={`${installationId}:chp:${unitIdx}:${existing?.updated_at ?? "init"}`}
                                    installationId={installationId}
                                    unitIndex={unitIdx}
                                    initial={existing}
                                    canWrite={canWrite}
                                />
                            );
                        })}
                    </div>

                    {/* Sub-panel 2: Carbon Price Due Calculator */}
                    <CarbonPriceCalculatorPanel installationId={installationId} />
                </div>
            )}

            <AiAssistantFAB />
        </div>
    );
}

function CHPUnitCard({
    installationId,
    unitIndex,
    initial,
    canWrite,
}: {
    installationId: string;
    unitIndex: 1 | 2;
    initial?: CBAMCHPUnitResponse;
    canWrite: boolean;
}) {
    const saveMutation = useUpdateCbamChpUnit();
    const showBanner = useCbamStore((s) => s.showBanner);

    const [unitName, setUnitName] = useState(initial?.unit_name ?? `CHP Unit ${unitIndex}`);
    const [fuelInput, setFuelInput] = useState(
        initial?.fuel_input_tj !== null && initial?.fuel_input_tj !== undefined
            ? String(initial.fuel_input_tj)
            : "",
    );
    const [heatOutput, setHeatOutput] = useState(
        initial?.heat_output_tj !== null && initial?.heat_output_tj !== undefined
            ? String(initial.heat_output_tj)
            : "",
    );
    const [elecOutput, setElecOutput] = useState(
        initial?.electricity_output_mwh !== null && initial?.electricity_output_mwh !== undefined
            ? String(initial.electricity_output_mwh)
            : "",
    );
    const [fuelEmissions, setFuelEmissions] = useState(
        initial?.fuel_emissions_tco2 !== null && initial?.fuel_emissions_tco2 !== undefined
            ? String(initial.fuel_emissions_tco2)
            : "",
    );
    const [flueGasCleaning, setFlueGasCleaning] = useState(
        initial?.flue_gas_cleaning_tco2 !== null && initial?.flue_gas_cleaning_tco2 !== undefined
            ? String(initial.flue_gas_cleaning_tco2)
            : "",
    );

    const [preview, setPreview] = useState<CBAMCHPUnitResponse | null>(initial ?? null);
    const [previewError, setPreviewError] = useState<string | null>(null);

    const draftPayload: CBAMCHPUnitInput = useMemo(
        () => ({
            unit_name: unitName.trim() || `CHP Unit ${unitIndex}`,
            fuel_input_tj: toOptNum(fuelInput),
            heat_output_tj: toOptNum(heatOutput),
            electricity_output_mwh: toOptNum(elecOutput),
            fuel_emissions_tco2: toOptNum(fuelEmissions),
            flue_gas_cleaning_tco2: toOptNum(flueGasCleaning),
        }),
        [unitName, unitIndex, fuelInput, heatOutput, elecOutput, fuelEmissions, flueGasCleaning],
    );

    useEffect(() => {
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const res = await previewCbamChpUnit(installationId, draftPayload, {
                    signal: controller.signal,
                });
                if (!controller.signal.aborted) {
                    setPreview(res);
                    setPreviewError(null);
                }
            } catch (err) {
                if (controller.signal.aborted) return;
                setPreviewError(parseCbamApiError(err, "Failed to preview CHP calculation.").message);
            }
        }, 300);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [installationId, draftPayload]);

    async function handleSave() {
        if (!canWrite) return;
        try {
            const saved = await saveMutation.mutateAsync({
                installationId,
                unitIndex,
                payload: draftPayload,
            });
            setPreview(saved);
            showBanner("success", `CHP Unit ${unitIndex} saved to Sheet F_Tools.`);
        } catch (err) {
            const msg = parseCbamApiError(err, `Failed to save CHP Unit ${unitIndex}.`).message;
            setPreviewError(msg);
            showBanner("error", msg);
        }
    }

    return (
        <Card className="p-5 border-outline-variant/60 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-outline-variant/40 pb-3">
                <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 font-bold text-xs">
                        #{unitIndex}
                    </span>
                    <div>
                        <h3 className="font-display text-sm font-bold text-slate-900">
                            CHP Unit {unitIndex} (Reference Efficiency Method)
                        </h3>
                        <p className="text-[11px] text-slate-500">
                            Ref η_heat = {preview?.ref_heat_efficiency ?? 0.88} · Ref η_elec ={" "}
                            {preview?.ref_elec_efficiency ?? 0.442}
                        </p>
                    </div>
                </div>
                {canWrite && (
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={saveMutation.isPending}
                        onClick={handleSave}
                        className="gap-1.5 text-xs font-semibold">
                        <MaterialIcon name="save" size="xs" />
                        <span>{saveMutation.isPending ? "Saving..." : "Save Unit"}</span>
                    </Button>
                )}
            </div>

            {previewError && (
                <div className="rounded-lg border border-error/30 bg-error-container/80 px-3 py-2 text-xs text-on-error-container">
                    {previewError}
                </div>
            )}

            <fieldset disabled={!canWrite} className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs border-0 p-0 m-0">
                <div className="sm:col-span-2 space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500">Unit Name</label>
                    <input
                        type="text"
                        value={unitName}
                        onChange={(e) => setUnitName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                    />
                </div>
                <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500">Fuel Input (TJ)</label>
                    <input
                        type="number"
                        step="any"
                        min="0"
                        value={fuelInput}
                        onChange={(e) => setFuelInput(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:bg-slate-100"
                    />
                </div>
                <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500">Heat Output (TJ)</label>
                    <input
                        type="number"
                        step="any"
                        min="0"
                        value={heatOutput}
                        onChange={(e) => setHeatOutput(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:bg-slate-100"
                    />
                </div>
                <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500">Electricity Output (MWh)</label>
                    <input
                        type="number"
                        step="any"
                        min="0"
                        value={elecOutput}
                        onChange={(e) => setElecOutput(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:bg-slate-100"
                    />
                </div>
                <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500">Fuel Emissions (tCO₂)</label>
                    <input
                        type="number"
                        step="any"
                        min="0"
                        value={fuelEmissions}
                        onChange={(e) => setFuelEmissions(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:bg-slate-100"
                    />
                </div>
                <div className="sm:col-span-2 space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500">Flue Gas Cleaning (tCO₂)</label>
                    <input
                        type="number"
                        step="any"
                        min="0"
                        value={flueGasCleaning}
                        onChange={(e) => setFlueGasCleaning(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:bg-slate-100"
                    />
                </div>
            </fieldset>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                <div>
                    <span className="block text-[10px] font-bold uppercase text-emerald-800">
                        Total η
                    </span>
                    <span className="font-display font-bold text-emerald-950 tabular-nums">
                        {preview?.eta_total !== null && preview?.eta_total !== undefined
                            ? `${(preview.eta_total * 100).toFixed(1)}%`
                            : "—"}
                    </span>
                </div>
                <div>
                    <span className="block text-[10px] font-bold uppercase text-emerald-800">
                        EF Heat (tCO₂/TJ)
                    </span>
                    <span className="font-display font-bold text-emerald-950 tabular-nums">
                        {preview?.ef_heat_tco2_per_tj !== null &&
                        preview?.ef_heat_tco2_per_tj !== undefined
                            ? preview.ef_heat_tco2_per_tj.toFixed(2)
                            : "—"}
                    </span>
                </div>
                <div>
                    <span className="block text-[10px] font-bold uppercase text-emerald-800">
                        EF Elec (tCO₂/MWh)
                    </span>
                    <span className="font-display font-bold text-emerald-950 tabular-nums">
                        {preview?.ef_elec_tco2_per_mwh !== null &&
                        preview?.ef_elec_tco2_per_mwh !== undefined
                            ? preview.ef_elec_tco2_per_mwh.toFixed(4)
                            : "—"}
                    </span>
                </div>
                <div>
                    <span className="block text-[10px] font-bold uppercase text-emerald-800">
                        Total CHP CO₂
                    </span>
                    <span className="font-display font-bold text-emerald-950 tabular-nums">
                        {preview?.total_chp_emissions_tco2 !== null &&
                        preview?.total_chp_emissions_tco2 !== undefined
                            ? `${preview.total_chp_emissions_tco2.toFixed(2)} t`
                            : "—"}
                    </span>
                </div>
            </div>
        </Card>
    );
}

function CarbonPriceCalculatorPanel({ installationId }: { installationId: string }) {
    const { data: currencies = [] } = useCbamCurrencies();
    const previewMutation = usePreviewCbamCarbonPrice();

    const [currencyCode, setCurrencyCode] = useState("EUR");
    const [items, setItems] = useState<CBAMCarbonPricePreviewItemInput[]>([
        {
            identifier: "Crude Steel (P1)",
            see_total_tco2e_per_t: 1.85,
            covered_share_pct: 100,
            carbon_price_per_tco2e: 85,
            rebate_per_tco2e: 15,
        },
    ]);
    const [result, setResult] = useState<CBAMCarbonPricePreviewResponse | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    async function handleCalculate(e: React.FormEvent) {
        e.preventDefault();
        setErrorMsg(null);
        try {
            const res = await previewMutation.mutateAsync({
                installationId,
                payload: { currency_code: currencyCode, items },
            });
            setResult(res);
        } catch (err) {
            setErrorMsg(parseCbamApiError(err, "Failed to calculate carbon price preview.").message);
        }
    }

    return (
        <Card className="p-6 border-outline-variant/60 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/40 pb-3">
                <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                        Carbon Price Due Preview Calculator (167 ISO 4217 Currencies)
                    </h3>
                    <p className="text-xs text-slate-500">
                        Stateless dry-run calculation of effective carbon price due per tonne of good after rebates (available to all CBAM roles).
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <select
                        value={currencyCode}
                        onChange={(e) => setCurrencyCode(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs">
                        {currencies.length === 0 ? (
                            <option value="EUR">EUR — Euro</option>
                        ) : (
                            currencies.map((c) => (
                                <option key={c.code} value={c.code}>
                                    {c.code} — {c.name}
                                </option>
                            ))
                        )}
                    </select>
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={items.length >= 30}
                        onClick={() =>
                            setItems((prev) => [
                                ...prev,
                                {
                                    identifier: `Good #${prev.length + 1}`,
                                    see_total_tco2e_per_t: 1,
                                    covered_share_pct: 100,
                                    carbon_price_per_tco2e: 0,
                                    rebate_per_tco2e: 0,
                                },
                            ])
                        }
                        className="text-xs gap-1">
                        <MaterialIcon name="add" size="xs" />
                        <span>Add Row</span>
                    </Button>
                </div>
            </div>

            {errorMsg && (
                <div className="rounded-lg border border-error/30 bg-error-container/80 px-3 py-2 text-xs text-on-error-container">
                    {errorMsg}
                </div>
            )}

            <form onSubmit={handleCalculate} className="space-y-3">
                <div className="space-y-2">
                    {items.map((item, idx) => (
                        <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-end text-xs">
                            <div className="sm:col-span-3 space-y-1">
                                <label className="text-[10px] font-semibold text-slate-500">Identifier</label>
                                <input
                                    type="text"
                                    value={item.identifier ?? ""}
                                    onChange={(e) =>
                                        setItems((prev) =>
                                            prev.map((it, i) =>
                                                i === idx ? { ...it, identifier: e.target.value } : it,
                                            ),
                                        )
                                    }
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                />
                            </div>
                            <div className="sm:col-span-2 space-y-1">
                                <label className="text-[10px] font-semibold text-slate-500">SEE Total (tCO₂e/t)</label>
                                <input
                                    type="number"
                                    step="any"
                                    min="0"
                                    value={item.see_total_tco2e_per_t}
                                    onChange={(e) =>
                                        setItems((prev) =>
                                            prev.map((it, i) =>
                                                i === idx
                                                    ? { ...it, see_total_tco2e_per_t: Number(e.target.value) || 0 }
                                                    : it,
                                            ),
                                        )
                                    }
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                                />
                            </div>
                            <div className="sm:col-span-2 space-y-1">
                                <label className="text-[10px] font-semibold text-slate-500">Covered %</label>
                                <input
                                    type="number"
                                    step="any"
                                    min="0"
                                    max="100"
                                    value={item.covered_share_pct ?? 100}
                                    onChange={(e) =>
                                        setItems((prev) =>
                                            prev.map((it, i) =>
                                                i === idx
                                                    ? { ...it, covered_share_pct: Number(e.target.value) || 0 }
                                                    : it,
                                            ),
                                        )
                                    }
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                                />
                            </div>
                            <div className="sm:col-span-2 space-y-1">
                                <label className="text-[10px] font-semibold text-slate-500">Price / tCO₂e</label>
                                <input
                                    type="number"
                                    step="any"
                                    min="0"
                                    value={item.carbon_price_per_tco2e}
                                    onChange={(e) =>
                                        setItems((prev) =>
                                            prev.map((it, i) =>
                                                i === idx
                                                    ? { ...it, carbon_price_per_tco2e: Number(e.target.value) || 0 }
                                                    : it,
                                            ),
                                        )
                                    }
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                                />
                            </div>
                            <div className="sm:col-span-2 space-y-1">
                                <label className="text-[10px] font-semibold text-slate-500">Rebate / tCO₂e</label>
                                <input
                                    type="number"
                                    step="any"
                                    min="0"
                                    value={item.rebate_per_tco2e ?? 0}
                                    onChange={(e) =>
                                        setItems((prev) =>
                                            prev.map((it, i) =>
                                                i === idx
                                                    ? { ...it, rebate_per_tco2e: Number(e.target.value) || 0 }
                                                    : it,
                                            ),
                                        )
                                    }
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                                />
                            </div>
                            <div className="sm:col-span-1 flex justify-end">
                                {items.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setItems((prev) => prev.filter((_, i) => i !== idx))
                                        }
                                        className="p-1.5 text-rose-500 hover:text-rose-700 cursor-pointer">
                                        <MaterialIcon name="delete" size="xs" />
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                <div className="flex justify-end">
                    <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={previewMutation.isPending}
                        className="gap-1.5 text-xs font-semibold">
                        <MaterialIcon name="calculate" size="xs" />
                        <span>
                            {previewMutation.isPending ? "Calculating..." : "Calculate Carbon Price Due"}
                        </span>
                    </Button>
                </div>
            </form>

            {result && (
                <div className="overflow-x-auto rounded-lg border border-outline-variant/40">
                    <Table>
                        <TableHeader className="bg-surface-container-low">
                            <TableRow>
                                <TableHead className="text-[11px] font-semibold uppercase">Identifier</TableHead>
                                <TableHead className="text-[11px] font-semibold uppercase text-right">Covered tCO₂e/t</TableHead>
                                <TableHead className="text-[11px] font-semibold uppercase text-right">Gross ({result.currency_code}/t)</TableHead>
                                <TableHead className="text-[11px] font-semibold uppercase text-right">Rebate ({result.currency_code}/t)</TableHead>
                                <TableHead className="text-[11px] font-semibold uppercase text-right">Net Due ({result.currency_code}/t good)</TableHead>
                                <TableHead className="text-[11px] font-semibold uppercase text-right">Net ({result.currency_code}/tCO₂e)</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {result.items.map((row, idx) => (
                                <TableRow key={idx} className="text-xs">
                                    <TableCell className="font-semibold text-slate-900">{row.identifier || `#${idx + 1}`}</TableCell>
                                    <TableCell className="text-right tabular-nums">{row.covered_emissions_tco2e_per_t.toFixed(3)}</TableCell>
                                    <TableCell className="text-right tabular-nums">{row.gross_cp_per_t_good.toFixed(2)}</TableCell>
                                    <TableCell className="text-right tabular-nums text-amber-800">{row.rebate_per_t_good.toFixed(2)}</TableCell>
                                    <TableCell className="text-right font-bold text-emerald-900 tabular-nums">{row.net_cp_due_per_t_good.toFixed(2)}</TableCell>
                                    <TableCell className="text-right tabular-nums">{row.net_cp_due_per_tco2e.toFixed(2)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            )}
        </Card>
    );
}
