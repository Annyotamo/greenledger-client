"use client";

import { useEffect, useMemo, useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { calculateCbamCemsPreview } from "@/lib/cbam/api";
import { useCbamConstants } from "@/lib/cbam/hooks";
import type {
    CBAMCEMSGasType,
    CBAMCEMSSourceInput,
    CBAMCEMSSourcePreviewResponse,
    CBAMCEMSSourceResponse,
    CBAMCEMSSourceUpdate,
} from "@/lib/cbam/types";
import {
    CBAM_MAX_CEMS_SOURCES,
    getAvailableCemsSlots,
    parseCbamApiError,
} from "@/lib/cbam/validation";

interface CBAMCemsModalProps {
    isOpen: boolean;
    installationId: string;
    sources: CBAMCEMSSourceResponse[];
    cemsToEdit: CBAMCEMSSourceResponse | null;
    readOnly?: boolean;
    onClose: () => void;
    onSubmit: (payload: CBAMCEMSSourceInput | CBAMCEMSSourceUpdate) => Promise<void>;
    isSubmitting?: boolean;
}

export function CBAMCemsModal({
    isOpen,
    installationId,
    sources,
    cemsToEdit,
    readOnly = false,
    onClose,
    onSubmit,
    isSubmitting = false,
}: CBAMCemsModalProps) {
    return (
        <Modal
            isOpen={isOpen}
            onClose={isSubmitting ? () => {} : onClose}
            maxWidthClass="max-w-2xl"
            closeOnEscape={!isSubmitting}
            closeOnBackdrop={!isSubmitting}
            className="p-0 overflow-hidden">
            {isOpen && (
                <CemsModalContent
                    key={cemsToEdit?.id ?? "create"}
                    installationId={installationId}
                    sources={sources}
                    cemsToEdit={cemsToEdit}
                    readOnly={readOnly}
                    onClose={onClose}
                    onSubmit={onSubmit}
                    isSubmitting={isSubmitting}
                />
            )}
        </Modal>
    );
}

function buildCemsDraft(args: {
    slotSelection: string;
    name: string;
    ghgType: CBAMCEMSGasType;
    biomassFraction: string;
    hourlyConc: string;
    hoursOperating: string;
    hourlyFlow: string;
    usePlaceholderName: boolean;
}): CBAMCEMSSourceInput | null {
    const conc = Number(args.hourlyConc);
    const hours = Number(args.hoursOperating);
    const flow = Number(args.hourlyFlow);
    const bio = Number(args.biomassFraction || "0");
    const trimmedName = args.name.trim() || (args.usePlaceholderName ? "Preview Stack" : "");

    if (
        !trimmedName ||
        !Number.isFinite(conc) ||
        conc <= 0 ||
        !Number.isFinite(hours) ||
        hours <= 0 ||
        !Number.isFinite(flow) ||
        flow <= 0 ||
        !Number.isFinite(bio) ||
        bio < 0 ||
        bio > 100
    ) {
        return null;
    }

    const parsedSlot =
        args.slotSelection === "auto"
            ? undefined
            : Number.isInteger(Number(args.slotSelection))
              ? Number(args.slotSelection)
              : undefined;

    return {
        slot_number: parsedSlot,
        name: trimmedName,
        ghg_type: args.ghgType,
        biomass_fraction: bio,
        hourly_ghg_conc_g_per_nm3: conc,
        hours_operating: hours,
        hourly_flue_gas_flow_1000nm3_per_h: flow,
    };
}

function CemsModalContent({
    installationId,
    sources,
    cemsToEdit,
    readOnly,
    onClose,
    onSubmit,
    isSubmitting,
}: Omit<CBAMCemsModalProps, "isOpen">) {
    const isEdit = Boolean(cemsToEdit);
    const { data: constants } = useCbamConstants();
    const gasTypes = constants?.cems_gas_types ?? ["CO2", "N2O"];

    const [slotSelection, setSlotSelection] = useState(
        cemsToEdit ? String(cemsToEdit.slot_number) : "auto",
    );
    const [name, setName] = useState(cemsToEdit?.name ?? "");
    const [ghgType, setGhgType] = useState<CBAMCEMSGasType>(cemsToEdit?.ghg_type ?? "CO2");
    const [biomassFraction, setBiomassFraction] = useState(
        cemsToEdit ? String(cemsToEdit.biomass_fraction ?? 0) : "0",
    );
    const [hourlyConc, setHourlyConc] = useState(
        cemsToEdit ? String(cemsToEdit.hourly_ghg_conc_g_per_nm3) : "",
    );
    const [hoursOperating, setHoursOperating] = useState(
        cemsToEdit ? String(cemsToEdit.hours_operating) : "",
    );
    const [hourlyFlow, setHourlyFlow] = useState(
        cemsToEdit ? String(cemsToEdit.hourly_flue_gas_flow_1000nm3_per_h) : "",
    );

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [previewData, setPreviewData] = useState<CBAMCEMSSourcePreviewResponse | null>(null);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const [isPreviewLoading, setIsPreviewLoading] = useState(false);

    const availableSlots = useMemo(
        () => getAvailableCemsSlots(sources, cemsToEdit?.id),
        [sources, cemsToEdit?.id],
    );
    const nextAutoSlot = availableSlots[0] ?? null;

    const previewDraft = useMemo(
        () =>
            buildCemsDraft({
                slotSelection,
                name,
                ghgType,
                biomassFraction,
                hourlyConc,
                hoursOperating,
                hourlyFlow,
                usePlaceholderName: true,
            }),
        [slotSelection, name, ghgType, biomassFraction, hourlyConc, hoursOperating, hourlyFlow],
    );

    useEffect(() => {
        if (!installationId || !previewDraft) {
            setPreviewData(null);
            setPreviewError(null);
            setIsPreviewLoading(false);
            return;
        }
        const controller = new AbortController();
        setIsPreviewLoading(true);
        setPreviewError(null);

        const timer = setTimeout(async () => {
            try {
                const previewPayload: CBAMCEMSSourceInput = {
                    name: previewDraft.name,
                    ghg_type: previewDraft.ghg_type,
                    biomass_fraction: previewDraft.biomass_fraction,
                    hourly_ghg_conc_g_per_nm3: previewDraft.hourly_ghg_conc_g_per_nm3,
                    hours_operating: previewDraft.hours_operating,
                    hourly_flue_gas_flow_1000nm3_per_h:
                        previewDraft.hourly_flue_gas_flow_1000nm3_per_h,
                };
                const res = await calculateCbamCemsPreview(installationId, previewPayload, {
                    signal: controller.signal,
                });
                if (!controller.signal.aborted) {
                    setPreviewData(res);
                    setPreviewError(null);
                }
            } catch (err) {
                if (controller.signal.aborted) return;
                setPreviewError(parseCbamApiError(err, "Unable to preview CEMS emissions.").message);
            } finally {
                if (!controller.signal.aborted) {
                    setIsPreviewLoading(false);
                }
            }
        }, 300);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [installationId, previewDraft]);

    function validate(): CBAMCEMSSourceInput | null {
        const errs: Record<string, string> = {};
        if (!name.trim()) errs.name = "CEMS source name is required.";

        const conc = Number(hourlyConc);
        if (!hourlyConc.trim() || !Number.isFinite(conc) || conc <= 0) {
            errs.hourly_ghg_conc_g_per_nm3 = "Hourly GHG concentration (> 0 g/Nm3) is required.";
        }
        const hours = Number(hoursOperating);
        if (!hoursOperating.trim() || !Number.isFinite(hours) || hours <= 0) {
            errs.hours_operating = "Operating hours (> 0 h) is required.";
        }
        const flow = Number(hourlyFlow);
        if (!hourlyFlow.trim() || !Number.isFinite(flow) || flow <= 0) {
            errs.hourly_flue_gas_flow_1000nm3_per_h =
                "Hourly flue gas flow (> 0 1000Nm3/h) is required.";
        }
        const bio = Number(biomassFraction || "0");
        if (!Number.isFinite(bio) || bio < 0 || bio > 100) {
            errs.biomass_fraction = "Biomass fraction must be between 0% and 100%.";
        }
        if (!isEdit && slotSelection === "auto" && nextAutoSlot === null) {
            errs.slot_number = `All ${CBAM_MAX_CEMS_SOURCES} CEMS slots are occupied.`;
        }

        setErrors(errs);
        if (Object.keys(errs).length > 0) return null;

        return buildCemsDraft({
            slotSelection,
            name,
            ghgType,
            biomassFraction,
            hourlyConc,
            hoursOperating,
            hourlyFlow,
            usePlaceholderName: false,
        });
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (readOnly) return;
        setSubmitError(null);
        const payload = validate();
        if (!payload) return;

        try {
            await onSubmit(payload);
        } catch (err) {
            const parsed = parseCbamApiError(err, "Failed to save CEMS source.");
            setSubmitError(parsed.message);
            if (parsed.errorCode === "CBAM_CEMS_SLOT_CONFLICT") {
                setErrors((prev) => ({ ...prev, slot_number: parsed.message }));
            } else if (Object.keys(parsed.fieldErrors).length > 0) {
                setErrors((prev) => ({ ...prev, ...parsed.fieldErrors }));
            }
        }
    }

    const displayFossil =
        previewData?.fossil_co2e_emissions ?? cemsToEdit?.fossil_co2e_emissions ?? 0;
    const displayBio =
        previewData?.biomass_co2e_emissions ?? cemsToEdit?.biomass_co2e_emissions ?? 0;
    const displayFlueGas =
        previewData?.annual_flue_gas_1000nm3 ?? cemsToEdit?.annual_flue_gas_1000nm3 ?? 0;
    const displayGwp = previewData?.gwp_factor ?? (ghgType === "N2O" ? 265 : 1);

    return (
        <div className="flex max-h-[90vh] flex-col font-sans">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/70">
                <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-100 text-purple-800">
                        <MaterialIcon name="sensors" size="sm" />
                    </div>
                    <div>
                        <h3 className="font-display text-base font-bold text-slate-900">
                            {readOnly
                                ? `Inspect CEMS Source (Slot #${cemsToEdit?.slot_number})`
                                : isEdit
                                  ? `Edit CEMS Source (Slot #${cemsToEdit?.slot_number})`
                                  : "Add CEMS Measurement Source (Section c)"}
                        </h3>
                        <p className="text-xs text-slate-500">
                            Continuous Emission Monitoring System (Slots 1..{CBAM_MAX_CEMS_SOURCES}) for CO₂ &amp; N₂O.
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close CEMS modal"
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer">
                    <MaterialIcon name="close" size="sm" />
                </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
                {submitError && (
                    <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-error/40 bg-error-container/80 px-4 py-3 text-xs text-on-error-container">
                        <MaterialIcon name="error" size="sm" className="shrink-0 mt-0.5" />
                        <span>{submitError}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2 space-y-1.5">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                            CEMS Source Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            disabled={readOnly}
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Blast Furnace Stack CEMS-1"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                        />
                        {errors.name && <p className="text-[11px] text-rose-600 font-medium">{errors.name}</p>}
                    </div>

                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                            Slot (1..{CBAM_MAX_CEMS_SOURCES})
                        </label>
                        <select
                            value={slotSelection}
                            disabled={readOnly}
                            onChange={(e) => setSlotSelection(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 disabled:bg-slate-100">
                            {!isEdit && (
                                <option value="auto">
                                    {nextAutoSlot !== null
                                        ? `Auto (Next: #${nextAutoSlot})`
                                        : "Full (10/10 slots)"}
                                </option>
                            )}
                            {cemsToEdit && (
                                <option value={String(cemsToEdit.slot_number)}>
                                    Slot #{cemsToEdit.slot_number} (Current)
                                </option>
                            )}
                            {availableSlots
                                .filter((s) => s !== cemsToEdit?.slot_number)
                                .map((slot) => (
                                    <option key={slot} value={String(slot)}>
                                        Slot #{slot}
                                    </option>
                                ))}
                        </select>
                        {errors.slot_number && (
                            <p className="text-[11px] text-rose-600 font-medium">{errors.slot_number}</p>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                            Greenhouse Gas <span className="text-rose-500">*</span>
                        </label>
                        <select
                            value={ghgType}
                            disabled={readOnly}
                            onChange={(e) => setGhgType(e.target.value as CBAMCEMSGasType)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100">
                            {gasTypes.map((g) => (
                                <option key={g} value={g}>
                                    {g} (GWP = {g === "N2O" ? constants?.gwp_n2o ?? 265 : 1})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                            Biomass Fraction (%)
                        </label>
                        <input
                            type="number"
                            step="any"
                            disabled={readOnly}
                            value={biomassFraction}
                            onChange={(e) => setBiomassFraction(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 tabular-nums disabled:bg-slate-100"
                        />
                        {errors.biomass_fraction && (
                            <p className="text-[11px] text-rose-600 font-medium">{errors.biomass_fraction}</p>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 items-start">
                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                            Hourly Conc. (g/Nm3) <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="number"
                            step="any"
                            disabled={readOnly}
                            value={hourlyConc}
                            onChange={(e) => setHourlyConc(e.target.value)}
                            placeholder="e.g. 120.5"
                            className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 tabular-nums disabled:bg-slate-100"
                        />
                        {errors.hourly_ghg_conc_g_per_nm3 && (
                            <p className="text-[11px] text-rose-600 font-medium">
                                {errors.hourly_ghg_conc_g_per_nm3}
                            </p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                            Operating Hours <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="number"
                            step="any"
                            disabled={readOnly}
                            value={hoursOperating}
                            onChange={(e) => setHoursOperating(e.target.value)}
                            placeholder="e.g. 8000"
                            className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 tabular-nums disabled:bg-slate-100"
                        />
                        {errors.hours_operating && (
                            <p className="text-[11px] text-rose-600 font-medium">{errors.hours_operating}</p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                            Flow (1000Nm3/h) <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="number"
                            step="any"
                            disabled={readOnly}
                            value={hourlyFlow}
                            onChange={(e) => setHourlyFlow(e.target.value)}
                            placeholder="e.g. 45.2"
                            className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 tabular-nums disabled:bg-slate-100"
                        />
                        {errors.hourly_flue_gas_flow_1000nm3_per_h && (
                            <p className="text-[11px] text-rose-600 font-medium">
                                {errors.hourly_flue_gas_flow_1000nm3_per_h}
                            </p>
                        )}
                    </div>
                </div>

                {/* Live Server Preview */}
                <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-4 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-purple-200/60 pb-2">
                        <span className="flex items-center gap-1.5 font-display text-xs font-bold text-purple-950">
                            <MaterialIcon name="calculate" size="xs" className="text-purple-700" />
                            <span>Live CEMS Calculation Preview (GWP = {displayGwp})</span>
                        </span>
                        <span className="rounded bg-purple-200/70 px-2 py-0.5 text-[10px] font-bold text-purple-900">
                            {isPreviewLoading
                                ? "Calculating..."
                                : previewData
                                  ? "Server Verified"
                                  : "Enter Values"}
                        </span>
                    </div>

                    {previewError && (
                        <div className="rounded-lg border border-error/30 bg-error-container/80 px-3 py-2 text-xs text-on-error-container">
                            {previewError}
                        </div>
                    )}

                    <div className="grid grid-cols-3 gap-3 text-xs">
                        <div>
                            <span className="block text-[10px] uppercase font-bold text-purple-800">
                                Annual Flue Gas
                            </span>
                            <span className="font-display text-sm font-bold text-purple-950 tabular-nums">
                                {displayFlueGas.toLocaleString("en-US", { maximumFractionDigits: 2 })}{" "}
                                1000Nm3
                            </span>
                        </div>
                        <div>
                            <span className="block text-[10px] uppercase font-bold text-purple-800">
                                Fossil CO₂e
                            </span>
                            <span className="font-display text-sm font-bold text-purple-950 tabular-nums">
                                {displayFossil.toLocaleString("en-US", { maximumFractionDigits: 3 })} t
                            </span>
                        </div>
                        <div>
                            <span className="block text-[10px] uppercase font-bold text-purple-800">
                                Biomass CO₂e
                            </span>
                            <span className="font-display text-sm font-bold text-purple-950 tabular-nums">
                                {displayBio.toLocaleString("en-US", { maximumFractionDigits: 3 })} t
                            </span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                    <Button type="button" variant="secondary" size="md" onClick={onClose} className="text-xs">
                        {readOnly ? "Close" : "Cancel"}
                    </Button>
                    {!readOnly && (
                        <Button
                            type="submit"
                            variant="primary"
                            size="md"
                            disabled={isSubmitting}
                            className="gap-2 text-xs font-semibold">
                            <MaterialIcon name={isEdit ? "check" : "add"} size="xs" />
                            <span>
                                {isSubmitting
                                    ? "Saving..."
                                    : isEdit
                                      ? "Update CEMS Source"
                                      : "Save CEMS Source"}
                            </span>
                        </Button>
                    )}
                </div>
            </form>
        </div>
    );
}
