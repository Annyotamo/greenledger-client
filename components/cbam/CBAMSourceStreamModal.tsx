"use client";

import { useEffect, useMemo, useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { calculateCbamPreview } from "@/lib/cbam/api";
import { useCbamIpccFuels } from "@/lib/cbam/hooks";
import type {
    CBAMActivityUnit,
    CBAMCalculatePreviewResponse,
    CBAMEmissionFactorUnit,
    CBAMIPCCFuelOption,
    CBAMSourceStreamCreate,
    CBAMSourceStreamResponse,
    CBAMSourceStreamUpdate,
    CBAMStreamMethod,
} from "@/lib/cbam/types";
import {
    buildSourceStreamCreatePayload,
    buildSourceStreamUpdatePayload,
    CBAM_MAX_SOURCE_STREAMS,
    getAllowedEmissionFactorUnits,
    getAvailableSlots,
    getDefaultCompatibleEfUnit,
    isCompatibleUnitPair,
    normalizeActivityUnit,
    parseCbamApiError,
    type SourceStreamDraftValues,
} from "@/lib/cbam/validation";
import { CBAMIPCCFuelPickerModal } from "./CBAMIPCCFuelPickerModal";

interface CBAMSourceStreamModalProps {
    isOpen: boolean;
    installationId: string;
    streams?: CBAMSourceStreamResponse[];
    streamToEdit?: CBAMSourceStreamResponse | null;
    readOnly?: boolean;
    onClose: () => void;
    onSubmit: (payload: CBAMSourceStreamCreate | CBAMSourceStreamUpdate) => Promise<void>;
    isSubmitting?: boolean;
}

interface DraftBuildArgs {
    slotSelection: string;
    method: CBAMStreamMethod;
    name: string;
    activityData: string;
    activityUnit: CBAMActivityUnit;
    biomassFraction: string;
    emissionInputMode: "ipcc" | "custom";
    selectedIpccFuelId: string | null;
    ipccOverrideEnabled: boolean;
    ncv: string;
    emissionFactor: string;
    emissionFactorUnit: CBAMEmissionFactorUnit;
    oxidationFactor: string;
    conversionFactor: string;
    massBalanceNcv: string;
    carbonContent: string;
}

function buildSourceStreamDraft(
    args: DraftBuildArgs,
    requirePreviewPlaceholderName: boolean,
): SourceStreamDraftValues | null {
    const parsedSlot =
        args.slotSelection === "auto"
            ? null
            : Number.isInteger(Number(args.slotSelection))
              ? Number(args.slotSelection)
              : null;
    const actNum = Number(args.activityData);
    const bioNum = Number(args.biomassFraction || "0");
    const oxNum = Number(args.oxidationFactor || "100");
    const convNum = Number(args.conversionFactor || "100");
    const trimmedName =
        args.name.trim() || (requirePreviewPlaceholderName ? "Preview Stream" : "");

    if (!Number.isFinite(actNum) || actNum === 0) return null;

    if (args.method === "Combustion" || args.method === "Process emissions") {
        if (actNum <= 0) return null;
        if (args.method === "Process emissions" && (!Number.isFinite(convNum) || convNum < 0 || convNum > 100)) {
            return null;
        }
        const useOverride = args.emissionInputMode === "custom" || args.ipccOverrideEnabled;
        const efVal =
            useOverride && args.emissionFactor.trim() !== ""
                ? Number(args.emissionFactor)
                : null;
        const ncvVal = useOverride && args.ncv.trim() !== "" ? Number(args.ncv) : null;

        if (args.emissionInputMode === "ipcc") {
            if (!args.selectedIpccFuelId) return null;
            if (args.ipccOverrideEnabled) {
                if (efVal !== null && (!Number.isFinite(efVal) || efVal < 0)) return null;
                if (efVal !== null && !isCompatibleUnitPair(args.activityUnit, args.emissionFactorUnit)) {
                    return null;
                }
            }
        } else {
            if (efVal === null || !Number.isFinite(efVal) || efVal < 0) return null;
            if (!isCompatibleUnitPair(args.activityUnit, args.emissionFactorUnit)) return null;
            if (
                args.emissionFactorUnit === "tCO2/TJ" &&
                (ncvVal === null || !Number.isFinite(ncvVal) || ncvVal < 0)
            ) {
                return null;
            }
        }

        return {
            slot_number: parsedSlot,
            method: args.method,
            name: trimmedName,
            activity_data: actNum,
            activity_unit: args.activityUnit,
            biomass_fraction: Number.isFinite(bioNum) ? bioNum : 0,
            emission_input_mode: args.emissionInputMode,
            ipcc_fuel_id: args.emissionInputMode === "ipcc" ? args.selectedIpccFuelId : null,
            ncv: ncvVal,
            emission_factor: efVal,
            emission_factor_unit: efVal !== null ? args.emissionFactorUnit : null,
            oxidation_factor: Number.isFinite(oxNum) ? oxNum : 100,
            conversion_factor:
                args.method === "Process emissions"
                    ? Number.isFinite(convNum)
                        ? convNum
                        : 100
                    : null,
            carbon_content: null,
        };
    }

    if (args.carbonContent.trim() === "") return null;
    const ccNum = Number(args.carbonContent);
    if (!Number.isFinite(ccNum) || ccNum < 0) return null;
    const mbNcvNum = args.massBalanceNcv.trim() !== "" ? Number(args.massBalanceNcv) : null;
    if (mbNcvNum !== null && (!Number.isFinite(mbNcvNum) || mbNcvNum < 0)) return null;

    return {
        slot_number: parsedSlot,
        method: "Mass Balance",
        name: trimmedName,
        activity_data: actNum,
        activity_unit: args.activityUnit,
        biomass_fraction: Number.isFinite(bioNum) ? bioNum : 0,
        emission_input_mode: "custom",
        ipcc_fuel_id: null,
        ncv: mbNcvNum,
        emission_factor: null,
        emission_factor_unit: null,
        oxidation_factor: 100,
        carbon_content: ccNum,
    };
}

const EF_UNIT_LABELS: Record<CBAMEmissionFactorUnit, string> = {
    "tCO2/TJ": "t CO₂ / TJ (Energy-based factor)",
    "tCO2/t": "t CO₂ / t (Mass-based direct factor)",
    "tCO2/1000Nm3": "t CO₂ / 1000 Nm3 (Gas volume factor)",
};

export function CBAMSourceStreamModal({
    isOpen,
    installationId,
    streams = [],
    streamToEdit,
    readOnly = false,
    onClose,
    onSubmit,
    isSubmitting = false,
}: CBAMSourceStreamModalProps) {
    const [isIpccModalOpen, setIsIpccModalOpen] = useState(false);

    return (
        <Modal
            isOpen={isOpen}
            onClose={isSubmitting ? () => {} : onClose}
            maxWidthClass="max-w-3xl"
            closeOnEscape={!isIpccModalOpen && !isSubmitting}
            closeOnBackdrop={!isSubmitting}
            className="p-0 overflow-hidden">
            {isOpen && (
                <SourceStreamModalContent
                    key={streamToEdit?.id ?? "create"}
                    installationId={installationId}
                    streams={streams}
                    streamToEdit={streamToEdit ?? null}
                    readOnly={readOnly}
                    isIpccModalOpen={isIpccModalOpen}
                    onOpenIpccModal={() => setIsIpccModalOpen(true)}
                    onCloseIpccModal={() => setIsIpccModalOpen(false)}
                    onClose={onClose}
                    onSubmit={onSubmit}
                    isSubmitting={isSubmitting}
                />
            )}
        </Modal>
    );
}

function SourceStreamModalContent({
    installationId,
    streams,
    streamToEdit,
    readOnly,
    isIpccModalOpen,
    onOpenIpccModal,
    onCloseIpccModal,
    onClose,
    onSubmit,
    isSubmitting,
}: {
    installationId: string;
    streams: CBAMSourceStreamResponse[];
    streamToEdit: CBAMSourceStreamResponse | null;
    readOnly: boolean;
    isIpccModalOpen: boolean;
    onOpenIpccModal: () => void;
    onCloseIpccModal: () => void;
    onClose: () => void;
    onSubmit: (payload: CBAMSourceStreamCreate | CBAMSourceStreamUpdate) => Promise<void>;
    isSubmitting: boolean;
}) {
    const isEdit = Boolean(streamToEdit);
    const { data: ipccFuels = [] } = useCbamIpccFuels();

    const initialMethod: CBAMStreamMethod =
        streamToEdit?.method?.toLowerCase() === "mass balance"
            ? "Mass Balance"
            : streamToEdit?.method?.toLowerCase() === "process emissions"
              ? "Process emissions"
              : "Combustion";
    const initialUnit = normalizeActivityUnit(streamToEdit?.activity_unit);
    const initialHasIpcc = Boolean(streamToEdit?.ipcc_fuel_id);

    const [method, setMethod] = useState<CBAMStreamMethod>(initialMethod);
    const [name, setName] = useState(streamToEdit?.name ?? "");
    const [slotSelection, setSlotSelection] = useState<string>(
        streamToEdit ? String(streamToEdit.slot_number) : "auto",
    );
    const [activityData, setActivityData] = useState(
        streamToEdit ? String(streamToEdit.activity_data) : "",
    );
    const [activityUnit, setActivityUnit] = useState<CBAMActivityUnit>(initialUnit);
    const [biomassFraction, setBiomassFraction] = useState(
        streamToEdit ? String(streamToEdit.biomass_fraction ?? 0) : "0",
    );

    // Combustion input mode: IPCC fallback vs Custom EF
    const [emissionInputMode, setEmissionInputMode] = useState<"ipcc" | "custom">(
        initialHasIpcc || !streamToEdit ? "ipcc" : "custom",
    );
    const [selectedIpccFuelId, setSelectedIpccFuelId] = useState<string | null>(
        streamToEdit?.ipcc_fuel_id ?? null,
    );
    const [ipccOverrideEnabled, setIpccOverrideEnabled] = useState(false);

    const [ncv, setNcv] = useState(
        streamToEdit && !initialHasIpcc && streamToEdit.ncv !== null && streamToEdit.ncv !== undefined
            ? String(streamToEdit.ncv)
            : "",
    );
    const [emissionFactor, setEmissionFactor] = useState(
        streamToEdit &&
            !initialHasIpcc &&
            streamToEdit.emission_factor !== null &&
            streamToEdit.emission_factor !== undefined
            ? String(streamToEdit.emission_factor)
            : "",
    );
    const [emissionFactorUnit, setEmissionFactorUnit] = useState<CBAMEmissionFactorUnit>(
        getDefaultCompatibleEfUnit(initialUnit, streamToEdit?.emission_factor_unit ?? null),
    );
    const [oxidationFactor, setOxidationFactor] = useState(
        streamToEdit ? String(streamToEdit.oxidation_factor ?? 100) : "100",
    );
    const [conversionFactor, setConversionFactor] = useState(
        streamToEdit?.conversion_factor !== null && streamToEdit?.conversion_factor !== undefined
            ? String(streamToEdit.conversion_factor)
            : "100",
    );

    // Mass Balance NCV & Carbon Content
    const [massBalanceNcv, setMassBalanceNcv] = useState(
        initialMethod === "Mass Balance" &&
            streamToEdit?.ncv !== null &&
            streamToEdit?.ncv !== undefined
            ? String(streamToEdit.ncv)
            : "",
    );
    const [carbonContent, setCarbonContent] = useState(
        streamToEdit?.carbon_content !== null && streamToEdit?.carbon_content !== undefined
            ? String(streamToEdit.carbon_content)
            : "",
    );

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [submitError, setSubmitError] = useState<string | null>(null);

    // Live backend preview state
    const [previewData, setPreviewData] = useState<CBAMCalculatePreviewResponse | null>(null);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const [isPreviewLoading, setIsPreviewLoading] = useState(false);

    const availableSlots = useMemo(
        () => getAvailableSlots(streams, streamToEdit?.id),
        [streams, streamToEdit?.id],
    );
    const nextAutoSlot = availableSlots[0] ?? null;
    const allowedEfUnits = useMemo(
        () => getAllowedEmissionFactorUnits(activityUnit),
        [activityUnit],
    );

    const selectedIpccFuel = useMemo(() => {
        if (!selectedIpccFuelId) return null;
        return ipccFuels.find((f) => f.id === selectedIpccFuelId) ?? null;
    }, [ipccFuels, selectedIpccFuelId]);

    const resolvedIpccFuelName =
        selectedIpccFuel?.fuel_name ?? streamToEdit?.ipcc_fuel_name ?? null;

    function handleActivityUnitChange(nextUnit: CBAMActivityUnit) {
        setActivityUnit(nextUnit);
        setEmissionFactorUnit((prev) => getDefaultCompatibleEfUnit(nextUnit, prev));
    }

    function handleMethodChange(nextMethod: CBAMStreamMethod) {
        if (readOnly) return;
        setMethod(nextMethod);
        setErrors({});
        setSubmitError(null);
    }

    function handleSelectIpccFuel(fuel: CBAMIPCCFuelOption) {
        setSelectedIpccFuelId(fuel.id);
        setEmissionInputMode("ipcc");
        setIpccOverrideEnabled(false);
        setNcv("");
        setEmissionFactor("");
        if (!name.trim()) {
            setName(fuel.fuel_name);
        }
        const sym = fuel.unit_symbol.toLowerCase();
        if (sym.includes("nm3") || sym.includes("m3")) {
            handleActivityUnitChange("1000Nm3");
        } else if (activityUnit !== "1000Nm3") {
            handleActivityUnitChange("t");
        }
        setErrors((prev) => {
            const next = { ...prev };
            delete next.ipcc_fuel_id;
            delete next.emission_factor;
            delete next.ncv;
            return next;
        });
    }

    const previewDraft = useMemo(
        () =>
            buildSourceStreamDraft(
                {
                    slotSelection,
                    method,
                    name,
                    activityData,
                    activityUnit,
                    biomassFraction,
                    emissionInputMode,
                    selectedIpccFuelId,
                    ipccOverrideEnabled,
                    ncv,
                    emissionFactor,
                    emissionFactorUnit,
                    oxidationFactor,
                    conversionFactor,
                    massBalanceNcv,
                    carbonContent,
                },
                true,
            ),
        [
            method,
            name,
            slotSelection,
            activityData,
            activityUnit,
            biomassFraction,
            emissionInputMode,
            selectedIpccFuelId,
            ipccOverrideEnabled,
            ncv,
            emissionFactor,
            emissionFactorUnit,
            oxidationFactor,
            conversionFactor,
            massBalanceNcv,
            carbonContent,
        ],
    );

    // 300ms Debounced Backend Live Calculation Preview (calculate-preview)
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
                const payload = buildSourceStreamCreatePayload(previewDraft);
                const result = await calculateCbamPreview(installationId, payload, {
                    signal: controller.signal,
                });
                if (!controller.signal.aborted) {
                    setPreviewData(result);
                    setPreviewError(null);
                }
            } catch (err) {
                if (controller.signal.aborted) return;
                const parsed = parseCbamApiError(err, "Unable to calculate live preview.");
                setPreviewError(parsed.message);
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

    function validate(): SourceStreamDraftValues | null {
        const nextErrors: Record<string, string> = {};

        if (!name.trim()) {
            nextErrors.name = "Source stream name is required.";
        }

        const actVal = Number(activityData);
        if (!activityData.trim() || !Number.isFinite(actVal) || actVal === 0) {
            nextErrors.activity_data = "Activity data must be a valid non-zero number.";
        } else if (
            (method === "Combustion" || method === "Process emissions") &&
            actVal <= 0
        ) {
            nextErrors.activity_data =
                `${method} activity data must be strictly positive (> 0).`;
        }

        const bioVal = Number(biomassFraction || "0");
        if (!Number.isFinite(bioVal) || bioVal < 0 || bioVal > 100) {
            nextErrors.biomass_fraction = "Biomass fraction must be between 0% and 100%.";
        }

        if (!isEdit && slotSelection === "auto" && nextAutoSlot === null) {
            nextErrors.slot_number =
                `All ${CBAM_MAX_SOURCE_STREAMS} source stream slots are occupied. Delete an unused stream first.`;
        }

        if (method === "Combustion" || method === "Process emissions") {
            const oxVal = Number(oxidationFactor || "100");
            if (!Number.isFinite(oxVal) || oxVal < 0 || oxVal > 100) {
                nextErrors.oxidation_factor = "Oxidation factor must be between 0% and 100%.";
            }
            if (method === "Process emissions") {
                const convVal = Number(conversionFactor || "100");
                if (!Number.isFinite(convVal) || convVal < 0 || convVal > 100) {
                    nextErrors.conversion_factor =
                        "Conversion factor (ConvF) must be between 0% and 100%.";
                }
            }

            if (emissionInputMode === "ipcc") {
                if (!selectedIpccFuelId) {
                    nextErrors.ipcc_fuel_id =
                        "Select a standard IPCC fuel or switch to Custom Emission Factor.";
                }
                if (ipccOverrideEnabled) {
                    if (emissionFactor.trim() !== "") {
                        const efVal = Number(emissionFactor);
                        if (!Number.isFinite(efVal) || efVal < 0) {
                            nextErrors.emission_factor =
                                "Emission factor must be a non-negative number (>= 0).";
                        } else if (!isCompatibleUnitPair(activityUnit, emissionFactorUnit)) {
                            nextErrors.emission_factor_unit = `Unit '${emissionFactorUnit}' is incompatible with '${activityUnit}'.`;
                        }
                    }
                    if (ncv.trim() !== "") {
                        const ncvVal = Number(ncv);
                        if (!Number.isFinite(ncvVal) || ncvVal < 0) {
                            nextErrors.ncv = "NCV must be a non-negative number (>= 0).";
                        }
                    }
                }
            } else {
                const efVal = Number(emissionFactor);
                if (emissionFactor.trim() === "" || !Number.isFinite(efVal) || efVal < 0) {
                    nextErrors.emission_factor =
                        "Emission factor (>= 0) is required in Custom mode.";
                }
                if (!isCompatibleUnitPair(activityUnit, emissionFactorUnit)) {
                    nextErrors.emission_factor_unit = `Unit '${emissionFactorUnit}' is incompatible with activity unit '${activityUnit}'.`;
                }
                if (emissionFactorUnit === "tCO2/TJ") {
                    const ncvVal = Number(ncv);
                    if (ncv.trim() === "" || !Number.isFinite(ncvVal) || ncvVal < 0) {
                        nextErrors.ncv =
                            "NCV (>= 0 GJ/unit) is required when Emission Factor unit is tCO2/TJ.";
                    }
                } else if (ncv.trim() !== "") {
                    const ncvVal = Number(ncv);
                    if (!Number.isFinite(ncvVal) || ncvVal < 0) {
                        nextErrors.ncv = "NCV must be a non-negative number (>= 0).";
                    }
                }
            }
        } else {
            const ccVal = Number(carbonContent);
            if (carbonContent.trim() === "" || !Number.isFinite(ccVal) || ccVal < 0) {
                nextErrors.carbon_content =
                    "Carbon content (>= 0 tC/unit) is required for Mass Balance methodology.";
            }
            if (massBalanceNcv.trim() !== "") {
                const mbNcv = Number(massBalanceNcv);
                if (!Number.isFinite(mbNcv) || mbNcv < 0) {
                    nextErrors.ncv = "Optional NCV must be non-negative (>= 0).";
                }
            }
        }

        setErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return null;
        return buildSourceStreamDraft(
            {
                slotSelection,
                method,
                name,
                activityData,
                activityUnit,
                biomassFraction,
                emissionInputMode,
                selectedIpccFuelId,
                ipccOverrideEnabled,
                ncv,
                emissionFactor,
                emissionFactorUnit,
                oxidationFactor,
                conversionFactor,
                massBalanceNcv,
                carbonContent,
            },
            false,
        );
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (readOnly) return;
        setSubmitError(null);
        const draft = validate();
        if (!draft) return;

        const payload = streamToEdit
            ? buildSourceStreamUpdatePayload(streamToEdit, draft)
            : buildSourceStreamCreatePayload(draft);

        try {
            await onSubmit(payload);
        } catch (err) {
            const parsed = parseCbamApiError(err, "Failed to save source stream.");
            setSubmitError(parsed.message);
            if (parsed.errorCode === "CBAM_SLOT_CONFLICT") {
                setErrors((prev) => ({
                    ...prev,
                    slot_number: parsed.message,
                }));
            } else if (Object.keys(parsed.fieldErrors).length > 0) {
                setErrors((prev) => ({ ...prev, ...parsed.fieldErrors }));
            }
        }
    }

    const displayFossil = previewData?.fossil_co2_emissions ?? streamToEdit?.fossil_co2_emissions ?? 0;
    const displayBio = previewData?.biomass_co2_emissions ?? streamToEdit?.biomass_co2_emissions ?? 0;
    const displayTotalCo2 = displayFossil + displayBio;
    const displayFossilTj =
        previewData !== null
            ? previewData.energy_content_fossil_tj
            : streamToEdit?.energy_content_fossil_tj ?? null;
    const displayBioTj =
        previewData !== null
            ? previewData.energy_content_bio_tj
            : streamToEdit?.energy_content_bio_tj ?? null;
    const displayTotalTj =
        displayFossilTj !== null || displayBioTj !== null
            ? (displayFossilTj ?? 0) + (displayBioTj ?? 0)
            : null;

    return (
        <>
            <div className="flex max-h-[90vh] flex-col font-sans">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/70">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                            <MaterialIcon name="tune" size="sm" />
                        </div>
                        <div>
                            <h3 className="font-display text-base font-bold text-slate-900">
                                {readOnly
                                    ? `Inspect Source Stream (Slot #${streamToEdit?.slot_number})`
                                    : isEdit
                                      ? `Edit Source Stream (Slot #${streamToEdit?.slot_number})`
                                      : "Configure New Source Stream (Sheet B_EmInst)"}
                            </h3>
                            <p className="text-xs text-slate-500">
                                Backend-synchronized Decimal calculation engine &amp; Sheet B_EmInst slot manager.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close source stream modal"
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer">
                        <MaterialIcon name="close" size="sm" />
                    </button>
                </div>

                {/* Body */}
                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
                    {submitError && (
                        <div
                            role="alert"
                            className="flex items-start gap-2 rounded-xl border border-error/40 bg-error-container/80 px-4 py-3 text-xs text-on-error-container">
                            <MaterialIcon name="error" size="sm" className="shrink-0 mt-0.5" />
                            <span>{submitError}</span>
                        </div>
                    )}

                    {/* Methodology & Slot Assignment */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-start">
                        <div className="sm:col-span-8">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5 whitespace-nowrap">
                                Calculation Methodology
                            </label>
                            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 h-[40px]">
                                <button
                                    type="button"
                                    disabled={readOnly}
                                    onClick={() => handleMethodChange("Combustion")}
                                    className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
                                        method === "Combustion"
                                            ? "bg-white text-slate-900 shadow-xs border border-slate-200/60"
                                            : "text-slate-600 hover:text-slate-900"
                                    }`}>
                                    <MaterialIcon
                                        name="local_fire_department"
                                        size="xs"
                                        className="text-blue-600 shrink-0"
                                    />
                                    <span>Combustion</span>
                                </button>

                                <button
                                    type="button"
                                    disabled={readOnly}
                                    onClick={() => handleMethodChange("Process emissions")}
                                    className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
                                        method === "Process emissions"
                                            ? "bg-white text-slate-900 shadow-xs border border-slate-200/60"
                                            : "text-slate-600 hover:text-slate-900"
                                    }`}>
                                    <MaterialIcon
                                        name="factory"
                                        size="xs"
                                        className="text-indigo-600 shrink-0"
                                    />
                                    <span>Process Emissions</span>
                                </button>

                                <button
                                    type="button"
                                    disabled={readOnly}
                                    onClick={() => handleMethodChange("Mass Balance")}
                                    className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
                                        method === "Mass Balance"
                                            ? "bg-white text-slate-900 shadow-xs border border-slate-200/60"
                                            : "text-slate-600 hover:text-slate-900"
                                    }`}>
                                    <MaterialIcon
                                        name="balance"
                                        size="xs"
                                        className="text-amber-600 shrink-0"
                                    />
                                    <span>Mass Balance</span>
                                </button>
                            </div>
                        </div>

                        <div className="sm:col-span-4 space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                                Sheet B Slot (1..{CBAM_MAX_SOURCE_STREAMS})
                            </label>
                            <select
                                value={slotSelection}
                                disabled={readOnly}
                                onChange={(e) => setSlotSelection(e.target.value)}
                                className="w-full h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-mono text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100">
                                {!isEdit && (
                                    <option value="auto">
                                        {nextAutoSlot !== null
                                            ? `Auto (Next free: #${nextAutoSlot})`
                                            : "Full (75/75 slots used)"}
                                    </option>
                                )}
                                {streamToEdit && (
                                    <option value={String(streamToEdit.slot_number)}>
                                        Slot #{streamToEdit.slot_number} (Current)
                                    </option>
                                )}
                                {availableSlots
                                    .filter((s) => s !== streamToEdit?.slot_number)
                                    .map((slot) => (
                                        <option key={slot} value={String(slot)}>
                                            Slot #{slot}
                                        </option>
                                    ))}
                            </select>
                            {errors.slot_number && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.slot_number}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Stream Name */}
                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                            Source Stream Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            disabled={readOnly}
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder={
                                method === "Combustion"
                                    ? "e.g. Heavy fuel oil or Natural gas"
                                    : "e.g. Coking coal input or Crude steel output"
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                        />
                        {errors.name && (
                            <p className="text-[11px] text-rose-600 font-medium">{errors.name}</p>
                        )}
                    </div>

                    {/* Activity Data & Unit */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Activity Data (Quantity) <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="number"
                                step="any"
                                disabled={readOnly}
                                value={activityData}
                                onChange={(e) => setActivityData(e.target.value)}
                                placeholder={
                                    method === "Combustion"
                                        ? "e.g. 252000 (> 0)"
                                        : "e.g. 50000 (input) or -1500.25 (output)"
                                }
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                            />
                            {errors.activity_data && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.activity_data}
                                </p>
                            )}
                            {method === "Mass Balance" && (
                                <p className="text-[10px] text-amber-800 font-medium">
                                    Positive (+) = carbon input stream, Negative (-) = carbon bound in exported product.
                                </p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Activity Unit
                            </label>
                            <select
                                value={activityUnit}
                                disabled={readOnly}
                                onChange={(e) =>
                                    handleActivityUnitChange(e.target.value as CBAMActivityUnit)
                                }
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100">
                                <option value="t">Tonnes (t)</option>
                                <option value="1000Nm3">
                                    Thousand Normal Cubic Metres (1000Nm3)
                                </option>
                            </select>
                        </div>
                    </div>

                    {/* Method Specific Fields */}
                    {method === "Combustion" || method === "Process emissions" ? (
                        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                    {method === "Process emissions"
                                        ? "Process Emissions Parameters"
                                        : "Combustion Parameters"}
                                </span>

                                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px]">
                                    <button
                                        type="button"
                                        disabled={readOnly}
                                        onClick={() => setEmissionInputMode("ipcc")}
                                        className={`rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed ${
                                            emissionInputMode === "ipcc"
                                                ? "bg-emerald-700 text-white"
                                                : "text-slate-600 hover:text-slate-900"
                                        }`}>
                                        IPCC Default Fallback
                                    </button>
                                    <button
                                        type="button"
                                        disabled={readOnly}
                                        onClick={() => setEmissionInputMode("custom")}
                                        className={`rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed ${
                                            emissionInputMode === "custom"
                                                ? "bg-emerald-700 text-white"
                                                : "text-slate-600 hover:text-slate-900"
                                        }`}>
                                        Custom NCV / EF
                                    </button>
                                </div>
                            </div>

                            {emissionInputMode === "ipcc" ? (
                                <div className="space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white p-3">
                                        <div className="min-w-0">
                                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                                Selected IPCC Fallback Fuel
                                            </span>
                                            <p className="text-xs font-semibold text-slate-900 truncate mt-0.5">
                                                {resolvedIpccFuelName || "No IPCC fuel selected yet"}
                                            </p>
                                            {selectedIpccFuel && (
                                                <p className="text-[11px] text-slate-500 mt-0.5">
                                                    Source Factor Unit: {selectedIpccFuel.unit_symbol} (Backend handles TJ / t / 1000Nm3 conversion)
                                                </p>
                                            )}
                                        </div>

                                        {!readOnly && (
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                size="sm"
                                                onClick={onOpenIpccModal}
                                                className="gap-1 text-xs shrink-0">
                                                <MaterialIcon name="search" size="xs" />
                                                <span>
                                                    {selectedIpccFuelId ? "Change Fuel" : "Browse IPCC Fuels"}
                                                </span>
                                            </Button>
                                        )}
                                    </div>
                                    {errors.ipcc_fuel_id && (
                                        <p className="text-[11px] text-rose-600 font-medium">
                                            {errors.ipcc_fuel_id}
                                        </p>
                                    )}

                                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            disabled={readOnly}
                                            checked={ipccOverrideEnabled}
                                            onChange={(e) => {
                                                const checked = e.target.checked;
                                                setIpccOverrideEnabled(checked);
                                                if (!checked) {
                                                    setNcv("");
                                                    setEmissionFactor("");
                                                }
                                            }}
                                            className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                                        />
                                        <span>Manually override NCV or Emission Factor</span>
                                    </label>
                                </div>
                            ) : null}

                            {(emissionInputMode === "custom" || ipccOverrideEnabled) && (
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-1 items-start">
                                    <div className="space-y-1.5">
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                                            Emission Factor Unit
                                        </label>
                                        <select
                                            value={emissionFactorUnit}
                                            disabled={readOnly}
                                            onChange={(e) =>
                                                setEmissionFactorUnit(
                                                    e.target.value as CBAMEmissionFactorUnit,
                                                )
                                            }
                                            className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100">
                                            {allowedEfUnits.map((unitOpt) => (
                                                <option key={unitOpt} value={unitOpt}>
                                                    {EF_UNIT_LABELS[unitOpt]}
                                                </option>
                                            ))}
                                        </select>
                                        {errors.emission_factor_unit && (
                                            <p className="text-[11px] text-rose-600 font-medium">
                                                {errors.emission_factor_unit}
                                            </p>
                                        )}
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                                            Emission Factor {emissionInputMode === "custom" && <span className="text-rose-500">*</span>}
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            disabled={readOnly}
                                            value={emissionFactor}
                                            onChange={(e) => setEmissionFactor(e.target.value)}
                                            placeholder="e.g. 73.3"
                                            className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 tabular-nums focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                        />
                                        {errors.emission_factor && (
                                            <p className="text-[11px] text-rose-600 font-medium">
                                                {errors.emission_factor}
                                            </p>
                                        )}
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                                            NCV (GJ/{activityUnit === "1000Nm3" ? "1000Nm3" : "t"}){" "}
                                            {emissionInputMode === "custom" &&
                                                emissionFactorUnit === "tCO2/TJ" && (
                                                    <span className="text-rose-500">*</span>
                                                )}
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            disabled={readOnly}
                                            value={ncv}
                                            onChange={(e) => setNcv(e.target.value)}
                                            placeholder="e.g. 42.3"
                                            className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 tabular-nums focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                        />
                                        {errors.ncv && (
                                            <p className="text-[11px] text-rose-600 font-medium">
                                                {errors.ncv}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className={`grid grid-cols-1 gap-4 items-start ${method === "Process emissions" ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                                <div className="space-y-1.5">
                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                                        Oxidation Factor (%)
                                    </label>
                                    <input
                                        type="number"
                                        step="any"
                                        disabled={readOnly}
                                        value={oxidationFactor}
                                        onChange={(e) => setOxidationFactor(e.target.value)}
                                        placeholder="100"
                                        className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 tabular-nums focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                    />
                                    {errors.oxidation_factor && (
                                        <p className="text-[11px] text-rose-600 font-medium">
                                            {errors.oxidation_factor}
                                        </p>
                                    )}
                                </div>

                                {method === "Process emissions" && (
                                    <div className="space-y-1.5">
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                                            Conversion Factor (%)
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            disabled={readOnly}
                                            value={conversionFactor}
                                            onChange={(e) => setConversionFactor(e.target.value)}
                                            placeholder="100"
                                            className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 tabular-nums focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                        />
                                        {errors.conversion_factor && (
                                            <p className="text-[11px] text-rose-600 font-medium">
                                                {errors.conversion_factor}
                                            </p>
                                        )}
                                    </div>
                                )}

                                <div className="space-y-1.5">
                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                                        Biomass Fraction (%)
                                    </label>
                                    <input
                                        type="number"
                                        step="any"
                                        disabled={readOnly}
                                        value={biomassFraction}
                                        onChange={(e) => setBiomassFraction(e.target.value)}
                                        placeholder="0"
                                        className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 tabular-nums focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                    />
                                    {errors.biomass_fraction && (
                                        <p className="text-[11px] text-rose-600 font-medium">
                                            {errors.biomass_fraction}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                            <span className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1">
                                Mass Balance Carbon Content &amp; Stoichiometry
                            </span>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 items-start">
                                <div className="space-y-1.5">
                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                                        Carbon Content (tC/unit){" "}
                                        <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="number"
                                        step="any"
                                        disabled={readOnly}
                                        value={carbonContent}
                                        onChange={(e) => setCarbonContent(e.target.value)}
                                        placeholder="e.g. 0.0040"
                                        className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 tabular-nums focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                    />
                                    {errors.carbon_content && (
                                        <p className="text-[11px] text-rose-600 font-medium">
                                            {errors.carbon_content}
                                        </p>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                                        NCV (GJ/unit) <span className="text-slate-400 font-normal">(Opt.)</span>
                                    </label>
                                    <input
                                        type="number"
                                        step="any"
                                        disabled={readOnly}
                                        value={massBalanceNcv}
                                        onChange={(e) => setMassBalanceNcv(e.target.value)}
                                        placeholder="Leave blank if N/A"
                                        className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 tabular-nums focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                    />
                                    {errors.ncv && (
                                        <p className="text-[11px] text-rose-600 font-medium">
                                            {errors.ncv}
                                        </p>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                                        Biomass Fraction (%)
                                    </label>
                                    <input
                                        type="number"
                                        step="any"
                                        disabled={readOnly}
                                        value={biomassFraction}
                                        onChange={(e) => setBiomassFraction(e.target.value)}
                                        placeholder="0"
                                        className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 tabular-nums focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                    />
                                    {errors.biomass_fraction && (
                                        <p className="text-[11px] text-rose-600 font-medium">
                                            {errors.biomass_fraction}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <p className="text-[11px] text-slate-500">
                                Formula:{" "}
                                <code className="font-mono text-emerald-800 font-semibold">
                                    Emissions = ActivityData × CarbonContent × 3.664
                                </code>{" "}
                                (EF &amp; Oxidation Factor are hidden for Mass Balance).
                            </p>
                        </div>
                    )}

                    {/* Server-Synced Live Preview Banner */}
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/60 pb-2">
                            <span className="flex items-center gap-1.5 font-display text-xs font-bold text-emerald-950">
                                <MaterialIcon name="calculate" size="xs" className="text-emerald-700" />
                                Server Calculation Preview (Decimal Engine)
                            </span>
                            <span className="rounded bg-emerald-200/70 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                                {isPreviewLoading
                                    ? "Calculating..."
                                    : previewData
                                      ? "Verified Live Output"
                                      : "Enter Required Fields"}
                            </span>
                        </div>

                        {previewError && (
                            <div className="rounded-lg border border-error/30 bg-error-container/80 px-3 py-2 text-xs text-on-error-container">
                                {previewError}
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-sans text-xs">
                            <div>
                                <span className="block text-[10px] uppercase font-bold text-emerald-800">
                                    Fossil CO₂
                                </span>
                                <span className="font-display text-base font-bold text-emerald-950 tabular-nums">
                                    {displayFossil.toLocaleString("en-US", {
                                        minimumFractionDigits: 1,
                                        maximumFractionDigits: 3,
                                    })}{" "}
                                    <span className="text-[11px] font-medium font-sans">t</span>
                                </span>
                            </div>

                            <div>
                                <span className="block text-[10px] uppercase font-bold text-emerald-800">
                                    Biomass CO₂
                                </span>
                                <span className="font-display text-base font-bold text-emerald-950 tabular-nums">
                                    {displayBio.toLocaleString("en-US", {
                                        minimumFractionDigits: 1,
                                        maximumFractionDigits: 3,
                                    })}{" "}
                                    <span className="text-[11px] font-medium font-sans">t</span>
                                </span>
                            </div>

                            <div>
                                <span className="block text-[10px] uppercase font-bold text-emerald-800">
                                    Total CO₂
                                </span>
                                <span className="font-display text-base font-bold text-emerald-950 tabular-nums">
                                    {displayTotalCo2.toLocaleString("en-US", {
                                        minimumFractionDigits: 1,
                                        maximumFractionDigits: 3,
                                    })}{" "}
                                    <span className="text-[11px] font-medium font-sans">t</span>
                                </span>
                            </div>

                            <div>
                                <span className="block text-[10px] uppercase font-bold text-emerald-800">
                                    Energy Content
                                </span>
                                <span className="font-display text-base font-bold text-emerald-950 tabular-nums">
                                    {displayTotalTj !== null
                                        ? `${displayTotalTj.toLocaleString("en-US", {
                                              minimumFractionDigits: 1,
                                              maximumFractionDigits: 3,
                                          })} TJ`
                                        : "N/A"}
                                </span>
                            </div>
                        </div>

                        {previewData &&
                            (previewData.ncv_applied !== null ||
                                previewData.emission_factor_applied !== null) && (
                                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-200/60 text-[11px]">
                                    <span className="font-semibold text-emerald-900">
                                        {emissionInputMode === "ipcc" && method === "Combustion"
                                            ? "Resolved from IPCC:"
                                            : "Applied Factors:"}
                                    </span>
                                    {previewData.ncv_applied !== null && (
                                        <span className="rounded bg-white border border-emerald-200 px-2 py-0.5 font-mono text-slate-800 tabular-nums">
                                            NCV: {previewData.ncv_applied}
                                        </span>
                                    )}
                                    {previewData.emission_factor_applied !== null && (
                                        <span className="rounded bg-white border border-emerald-200 px-2 py-0.5 font-mono text-slate-800 tabular-nums">
                                            EF: {previewData.emission_factor_applied}{" "}
                                            {previewData.emission_factor_unit_applied ?? ""}
                                        </span>
                                    )}
                                </div>
                            )}
                    </div>

                    {/* Footer Buttons */}
                    <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                        <Button
                            type="button"
                            variant="secondary"
                            size="md"
                            onClick={onClose}
                            className="font-sans text-xs">
                            {readOnly ? "Close" : "Cancel"}
                        </Button>
                        {!readOnly && (
                            <Button
                                type="submit"
                                variant="primary"
                                size="md"
                                disabled={isSubmitting}
                                className="gap-2 font-sans text-xs font-semibold">
                                <MaterialIcon name={isEdit ? "check" : "add"} size="xs" />
                                <span>
                                    {isSubmitting
                                        ? "Calculating & Saving..."
                                        : isEdit
                                          ? "Update Source Stream"
                                          : "Save Source Stream"}
                                </span>
                            </Button>
                        )}
                    </div>
                </form>
            </div>

            <CBAMIPCCFuelPickerModal
                isOpen={isIpccModalOpen}
                onClose={onCloseIpccModal}
                onSelectFuel={handleSelectIpccFuel}
            />
        </>
    );
}
