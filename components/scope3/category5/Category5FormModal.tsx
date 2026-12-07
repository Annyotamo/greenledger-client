"use client";

import { useState, useMemo, useRef } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { CustomSelect, CustomSelectOption } from "@/components/ui/select";
import { FormErrorSummary } from "@/components/ui/FormErrorSummary";
import { useFacilities } from "@/lib/facility/hooks";
import { useReportingPeriods } from "@/lib/reportingPeriods/hooks";
import {
    AmendCategory5WastePayload,
    Category5WasteActivityEntry,
    CreateCategory5WastePayload,
    normalizeWasteTreatmentMethods,
    TREATMENT_METHOD_LABELS,
    WasteTreatmentFactorDetail,
    WasteTreatmentMethodEnum,
    WasteType,
} from "@/lib/scope3/category5/types";
import { useWasteTypeDetail, useWasteTypes } from "@/lib/scope3/category5/hooks";
import { FormDocumentAttachmentField } from "@/components/scope3/documents/FormDocumentAttachmentField";
import { PendingDocumentAttachment } from "@/lib/scope3/documents/types";
import { Portal } from "@/components/ui/portal";

type RawWasteTypeItem = Partial<WasteType> & {
    id?: string;
    name?: string;
    title?: string;
    waste_id?: string;
    waste_name?: string;
    category?: string;
    category_title?: string;
    treatment_factors?: unknown;
    methods?: unknown;
};

interface Category5FormModalProps {
    isOpen: boolean;
    mode: "create" | "edit" | "amend";
    initialEntry?: Category5WasteActivityEntry | null;
    onClose: () => void;
    onSubmit: (
        payload: CreateCategory5WastePayload | AmendCategory5WastePayload,
        pendingDocument?: PendingDocumentAttachment | null,
    ) => Promise<void>;
    isSubmitting: boolean;
}

export function Category5FormModal({
    isOpen,
    mode,
    initialEntry,
    onClose,
    onSubmit,
    isSubmitting,
}: Category5FormModalProps) {
    const facilitiesQuery = useFacilities();
    const wasteTypesQuery = useWasteTypes();
    const reportingPeriodsQuery = useReportingPeriods();

    const wasteTypes = useMemo(() => wasteTypesQuery.data ?? [], [wasteTypesQuery.data]);
    const facilities = useMemo(() => facilitiesQuery.data ?? [], [facilitiesQuery.data]);
    const periods = useMemo(() => reportingPeriodsQuery.data ?? [], [reportingPeriodsQuery.data]);

    const isEditOrAmend = (mode === "edit" || mode === "amend") && Boolean(initialEntry);

    const [submitting, setSubmitting] = useState(false);
    const submittingRef = useRef(false);

    const [wasteCategory, setWasteCategory] = useState<string>("");

    const wasteCategories = useMemo(() => {
        const set = new Set<string>();
        wasteTypes.forEach((w) => {
            const raw = w as RawWasteTypeItem;
            const catName = raw.category_name || raw.category || raw.category_title;
            if (catName) set.add(catName);
        });
        return Array.from(set);
    }, [wasteTypes]);

    const categorySelectOptions: CustomSelectOption[] = useMemo(() => {
        const options: CustomSelectOption[] = [
            { label: `All Waste Categories (${wasteTypes.length} materials)`, value: "" },
        ];
        wasteCategories.forEach((cat) => {
            const count = wasteTypes.filter((w) => {
                const raw = w as RawWasteTypeItem;
                return (raw.category_name || raw.category || raw.category_title) === cat;
            }).length;
            options.push({ label: `${cat} (${count} materials)`, value: cat });
        });
        return options;
    }, [wasteTypes, wasteCategories]);

    const filteredWasteTypes = useMemo(() => {
        if (!wasteCategory) return wasteTypes;
        return wasteTypes.filter((w) => {
            const raw = w as RawWasteTypeItem;
            return (raw.category_name || raw.category || raw.category_title) === wasteCategory;
        });
    }, [wasteTypes, wasteCategory]);

    const [wasteTypeId, setWasteTypeId] = useState<string>(
        () => (isEditOrAmend ? initialEntry?.wasteTypeId || "" : ""),
    );

    const activeWasteTypeId = useMemo(() => {
        if (wasteTypeId && filteredWasteTypes.some((w) => {
            const raw = w as RawWasteTypeItem;
            return (raw.waste_type_id || raw.id || raw.waste_id) === wasteTypeId;
        })) {
            return wasteTypeId;
        }

        const firstFiltered = filteredWasteTypes[0] as RawWasteTypeItem | undefined;
        const firstAll = wasteTypes[0] as RawWasteTypeItem | undefined;

        return firstFiltered?.waste_type_id ?? firstFiltered?.id ?? firstFiltered?.waste_id ?? firstAll?.waste_type_id ?? firstAll?.id ?? firstAll?.waste_id ?? "faa2ea7e-1fe8-46e4-a349-68562c882cf8";
    }, [wasteTypeId, filteredWasteTypes, wasteTypes]);

    const selectedWasteType = useMemo(
        () => wasteTypes.find((w) => {
            const raw = w as RawWasteTypeItem;
            return (raw.waste_type_id || raw.id || raw.waste_id) === activeWasteTypeId;
        }) ?? wasteTypes[0],
        [wasteTypes, activeWasteTypeId],
    );

    const wasteTypeDetailQuery = useWasteTypeDetail(activeWasteTypeId);
    const wasteTypeDetail = wasteTypeDetailQuery.data;

    // Extract supported treatment methods for the selected waste type
    const supportedMethods: WasteTreatmentFactorDetail[] = useMemo(() => {
        const item = wasteTypeDetail || selectedWasteType;
        const raw = item as RawWasteTypeItem | undefined;
        const catName = raw?.category_name || raw?.category || raw?.category_title || "";
        const typeName = raw?.waste_type_name || raw?.name || raw?.title || raw?.waste_name || "";
        const methodsRaw = raw?.treatment_methods || raw?.treatment_factors || raw?.methods;

        return normalizeWasteTreatmentMethods(methodsRaw, catName, typeName);
    }, [wasteTypeDetail, selectedWasteType]);

    const [treatmentMethod, setTreatmentMethod] = useState<WasteTreatmentMethodEnum>(
        () => (isEditOrAmend ? initialEntry?.treatmentMethod || "landfill" : "landfill"),
    );

    const activeTreatmentMethod = useMemo(() => {
        if (treatmentMethod && supportedMethods.some((m) => m.method === treatmentMethod)) {
            return treatmentMethod;
        }
        return supportedMethods[0]?.method ?? "landfill";
    }, [treatmentMethod, supportedMethods]);

    const selectedMethodDetail = useMemo(
        () => supportedMethods.find((m) => m.method === activeTreatmentMethod) ?? supportedMethods[0],
        [supportedMethods, activeTreatmentMethod],
    );

    const [reportingPeriodId, setReportingPeriodId] = useState(
        () => (isEditOrAmend ? initialEntry?.reportingPeriodId || periods[0]?.id || "" : periods[0]?.id || ""),
    );
    const [facilityId, setFacilityId] = useState(
        () => (isEditOrAmend ? initialEntry?.facilityId || "" : ""),
    );
    const [activityDate, setActivityDate] = useState(
        () => (isEditOrAmend ? initialEntry?.activityDate || "2024-11-15" : "2024-11-15"),
    );
    const [wasteTonnes, setWasteTonnes] = useState(
        () => (isEditOrAmend ? String(initialEntry?.wasteGeneratedTonnes || "10.5") : "10.5"),
    );
    const [notes, setNotes] = useState(
        () => (isEditOrAmend ? initialEntry?.notes || "" : ""),
    );
    const [pendingDocument, setPendingDocument] = useState<PendingDocumentAttachment | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const wasteTypeSelectOptions: CustomSelectOption[] = useMemo(
        () =>
            filteredWasteTypes.map((w) => {
                const raw = w as RawWasteTypeItem;
                const id = raw.waste_type_id || raw.id || raw.waste_id || "";
                const name = raw.waste_type_name || raw.name || raw.title || raw.waste_name || "Unknown Waste Material";
                return {
                    value: id,
                    label: name,
                };
            }),
        [filteredWasteTypes],
    );

    const methodSelectOptions: CustomSelectOption[] = useMemo(
        () =>
            supportedMethods.map((m) => {
                const kgVal = Number(m.kg_co2e || 0);
                return {
                    value: m.method,
                    label: `${m.method_label} (${kgVal.toFixed(2)} kgCOâ‚‚e/tonne)`,
                };
            }),
        [supportedMethods],
    );

    const numTonnes = parseFloat(wasteTonnes) || 0;
    const kgPerTonne = Number(selectedMethodDetail?.kg_co2e ?? 578.4);
    const validKgPerTonne = isNaN(kgPerTonne) ? 578.4 : kgPerTonne;
    const estimatedKgCo2e = numTonnes > 0 ? numTonnes * validKgPerTonne : 0;
    const estimatedTCo2e = estimatedKgCo2e / 1000;

    function validate() {
        const newErrors: Record<string, string> = {};

        const activePeriodId = reportingPeriodId || periods[0]?.id;
        if (!activePeriodId) {
            newErrors.reportingPeriodId = "Reporting period is required.";
        }
        if (!activeWasteTypeId) {
            newErrors.wasteTypeId = "Please select a valid operational waste material.";
        }
        if (!activeTreatmentMethod) {
            newErrors.treatmentMethod = "Please select a supported treatment / disposal method.";
        }
        if (!activityDate) {
            newErrors.activityDate = "Activity date is required.";
        }
        if (!numTonnes || numTonnes <= 0) {
            newErrors.wasteTonnes = "Waste generated in tonnes must be greater than 0.";
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (submittingRef.current || isSubmitting || submitting) return;

        if (!validate()) return;

        submittingRef.current = true;
        setSubmitting(true);

        try {
            const basePayload: CreateCategory5WastePayload = {
                reporting_period_id: reportingPeriodId || periods[0]?.id || null,
                facility_id: facilityId || null,
                waste_type_id: activeWasteTypeId,
                treatment_method: activeTreatmentMethod,
                activity_date: activityDate,
                waste_generated_tonnes: numTonnes,
                status: "draft",
                notes: notes.trim() || null,
            };

            if (mode === "amend" && initialEntry) {
                const amendPayload: AmendCategory5WastePayload = {
                    ...basePayload,
                    amended_from_id: initialEntry.id,
                };
                await onSubmit(amendPayload, pendingDocument);
            } else {
                await onSubmit(basePayload, pendingDocument);
            }
        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    }

    if (!isOpen) return null;

    const busy = isSubmitting || submitting;

    return (
        <Portal lockScroll onEscape={onClose}>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto font-sans">
            <div
                className="fixed inset-0 bg-slate-900/60 backdrop-blur-md transition-opacity"
                onClick={onClose}
            />

            <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-2xl z-10 max-h-[85vh] flex flex-col my-auto">
                <div className="flex items-center justify-between border-b border-outline-variant/60 px-6 py-4 bg-surface-container-low/80">
                    <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-secondary text-on-secondary font-sans text-xs font-bold">
                            5
                        </span>
                        <div>
                            <h3 className="font-display text-lg font-bold text-primary tracking-tight">
                                {mode === "create"
                                    ? "Log Category 5 Waste Activity"
                                    : mode === "edit"
                                      ? "Edit Category 5 Waste Activity"
                                      : "Amend Verified Operational Waste Entry"}
                            </h3>
                            <p className="font-sans text-xs text-slate-500 font-medium">
                                Scope 3: Waste Generated in Operations (Disposal & Treatment Model)
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-full p-1.5 text-on-surface-variant hover:bg-surface-container-high transition-colors">
                        <MaterialIcon name="close" size="sm" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
                    <FormErrorSummary errors={errors} />

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label className="block font-sans text-xs font-semibold text-slate-700 mb-1">
                                Reporting Period <span className="text-error">*</span>
                            </label>
                            <select
                                value={reportingPeriodId || (periods[0]?.id ?? "")}
                                onChange={(e) => setReportingPeriodId(e.target.value)}
                                className="w-full rounded-lg border border-outline-variant bg-white px-3 py-2 font-sans text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-primary">
                                {periods.length === 0 && <option value="">Loading reporting periods...</option>}
                                {periods.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name} ({p.reportingYear})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block font-sans text-xs font-semibold text-slate-700 mb-1">
                                Facility (Optional)
                            </label>
                            <select
                                value={facilityId}
                                onChange={(e) => setFacilityId(e.target.value)}
                                className="w-full rounded-lg border border-outline-variant bg-white px-3 py-2 font-sans text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-primary">
                                <option value="">No specific facility (Corporate level)</option>
                                {facilities.map((fac) => (
                                    <option key={fac.id} value={fac.id}>
                                        {fac.name} ({fac.facilityCode})
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Waste Category Filter Dropdown */}
                    <div>
                        <label className="block font-sans text-xs font-semibold text-slate-700 mb-1">
                            Waste Category Filter
                        </label>
                        <CustomSelect
                            options={categorySelectOptions}
                            value={wasteCategory}
                            onChange={(val) => {
                                setWasteCategory(val);
                                setWasteTypeId("");
                            }}
                            placeholder="All Waste Categories..."
                            className="font-sans text-xs"
                            variant="form"
                            isSearchable={true}
                        />
                    </div>

                    {/* Waste Material Dropdown */}
                    <div>
                        <label className="block font-sans text-xs font-semibold text-slate-700 mb-1">
                            Waste Material Type <span className="text-error">*</span>
                        </label>
                        <CustomSelect
                            options={wasteTypeSelectOptions}
                            value={activeWasteTypeId}
                            onChange={(val) => setWasteTypeId(val)}
                            placeholder="Select waste material..."
                            className="font-sans text-xs"
                            variant="form"
                            isSearchable={true}
                        />
                    </div>

                    {/* Supported Treatment Method Dropdown */}
                    <div>
                        <label className="block font-sans text-xs font-semibold text-slate-700 mb-1">
                            Treatment & Disposal Method <span className="text-error">*</span>
                        </label>
                        <CustomSelect
                            options={methodSelectOptions}
                            value={activeTreatmentMethod}
                            onChange={(val) => setTreatmentMethod(val as WasteTreatmentMethodEnum)}
                            placeholder="Select treatment method..."
                            className="font-sans text-xs"
                            variant="form"
                            isSearchable={false}
                        />
                    </div>

                    {/* Activity Date & Tonnes Quantity */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label className="block font-sans text-xs font-semibold text-slate-700 mb-1">
                                Activity Date <span className="text-error">*</span>
                            </label>
                            <DatePicker
                                value={activityDate}
                                onChange={setActivityDate}
                                className="font-sans text-xs"
                            />
                        </div>

                        <div>
                            <label className="block font-sans text-xs font-semibold text-slate-700 mb-1">
                                Waste Generated (Tonnes) <span className="text-error">*</span>
                            </label>
                            <Input
                                type="number"
                                step="0.01"
                                min="0.01"
                                value={wasteTonnes}
                                onChange={(e) => setWasteTonnes(e.target.value)}
                                placeholder="e.g. 10.5"
                                className="font-sans text-xs font-semibold tabular-nums"
                            />
                        </div>
                    </div>

                    {/* Live Preview Box */}
                    <div className="rounded-lg bg-surface-container-low p-3.5 border border-outline-variant/40 space-y-1">
                        <span className="font-sans text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                            Treatment & Disposal Emissions Preview
                        </span>
                        <div className="flex items-baseline justify-between">
                            <span className="font-sans text-xs font-semibold text-slate-900 tabular-nums">
                                {numTonnes.toLocaleString(undefined, { minimumFractionDigits: 2 })} tonnes ({selectedMethodDetail?.method_label || "Treatment"})
                            </span>
                            <span className="font-sans text-xs font-bold text-secondary tabular-nums">
                                {estimatedTCo2e.toFixed(4)} tCOâ‚‚e
                            </span>
                        </div>
                        <p className="font-sans text-[11px] text-slate-500 tabular-nums">
                            Factor: {validKgPerTonne.toFixed(2)} kgCOâ‚‚e / tonne (Ref: {selectedMethodDetail?.source_reference_code || "DEFRA Waste Model"})
                        </p>
                    </div>

                    <div>
                        <label className="block font-sans text-xs font-semibold text-slate-700 mb-1">
                            Notes / Disposal Manifest Remarks
                        </label>
                        <textarea
                            rows={3}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Enter waste disposal manifest numbers, contractor names, landfill tickets, or recycling receipts..."
                            className="w-full rounded-lg border border-outline-variant bg-white px-3 py-2 font-sans text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-primary leading-relaxed"
                        />
                    </div>

                    <FormDocumentAttachmentField
                        value={pendingDocument}
                        onChange={setPendingDocument}
                        disabled={busy}
                        defaultDate={activityDate}
                    />

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/40">
                        <Button type="button" variant="secondary" size="md" onClick={onClose} disabled={busy} className="font-sans text-xs font-semibold">
                            Cancel
                        </Button>
                        <Button type="submit" variant="primary" size="md" disabled={busy} className="font-sans text-xs font-semibold">
                            {busy
                                ? "Saving..."
                                : mode === "create"
                                  ? "Create Waste Activity"
                                  : mode === "edit"
                                    ? "Update Activity"
                                    : "Save Amended Entry"}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
        </Portal>
    );
}
