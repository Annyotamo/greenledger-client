"use client";

import type { FormEvent } from "react";
import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { format, parse } from "date-fns";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DateRangeCalendar } from "@/components/ui/date-range-calendar";
import { FormErrorSummary } from "@/components/ui/FormErrorSummary";
import { Modal } from "@/components/ui/modal";
import { CustomSelect } from "@/components/ui/select";
import { FormPageSkeleton } from "@/components/ui/skeleton";
import {
    ActivityDocumentsManager,
    type ActivityDocument,
} from "@/components/activity/ActivityDocumentsManager";
import { CustomFuelSection } from "@/components/activity/CustomFuelSection";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";
import {
    amendFuelActivity,
    deleteFuelActivityDocument,
    resolveActivityDocumentUrl,
    updateFuelActivity,
    uploadFuelActivityDocument,
    uploadS3File,
} from "@/lib/activity/api";
import { useFuelActivity } from "@/lib/activity/hooks";
import type { FuelActivity, FuelActivityDocumentItem } from "@/lib/activity/types";
import { useEmissionSources } from "@/lib/emissionSource/hooks";
import { useFacilities, useSubUnits } from "@/lib/facility/hooks";
import { formatSubUnitTypeLabel } from "@/lib/facility/types";
import { getFuels, type FuelQueryType } from "@/lib/fuel/api";
import { useReportingPeriods } from "@/lib/reportingPeriods/hooks";
import { getErrorMessage } from "@/lib/utils/error";

const emissionTypeOptions = [
    { label: "Stationary", value: "stationary" },
    { label: "Mobile", value: "mobile" },
    { label: "Process", value: "process" },
    { label: "Fugitive", value: "fugitive" },
];

const dataQualityOptions = [
    { label: "Measured", value: "measured" },
    { label: "Calculated", value: "calculated" },
    { label: "Estimated", value: "estimated" },
];

function parseDateSafe(value?: string | null): Date | null {
    if (!value) return null;
    const parsed = parse(value.slice(0, 10), "yyyy-MM-dd", new Date());
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function createEmptyDocument(): ActivityDocument {
    return {
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        documentType: "",
        documentName: "",
        documentLink: "",
        documentDate: "",
        file: null,
        attachmentName: "",
        sourceMode: "upload",
        notes: "",
    };
}

function isDocEmpty(doc: ActivityDocument): boolean {
    return (
        !doc.documentType &&
        !doc.documentName &&
        !doc.documentDate &&
        !doc.file &&
        !doc.attachmentName &&
        !doc.documentLink &&
        !doc.notes
    );
}

interface EditFormValues {
    reportingPeriod: string;
    facility: string;
    subUnit: string;
    source: string;
    emissionType: string;
    fuelCategory: string;
    fuelType: string;
    customFuelId: string;
    quantity: string;
    unit: string;
    cost: string;
    dataQualityTier: string;
    estimationBasis: string;
    notes: string;
    activityStartDate: string;
    activityEndDate: string;
}

function ExistingDocumentsCard({
    activityId,
    documents,
    onDeleted,
}: {
    activityId: string;
    documents: FuelActivityDocumentItem[];
    onDeleted: (docId: string) => void;
}) {
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    async function handleDelete(docId: string) {
        setDeletingId(docId);
        setDeleteError(null);
        try {
            await deleteFuelActivityDocument(activityId, docId);
            setConfirmDeleteId(null);
            onDeleted(docId);
        } catch (err) {
            setDeleteError(getErrorMessage(err, "Failed to delete document."));
        } finally {
            setDeletingId(null);
        }
    }

    if (documents.length === 0) {
        return (
            <div className="rounded-lg border border-dashed border-outline-variant bg-surface-container-low/50 px-4 py-6 text-center text-xs text-on-surface-variant">
                No documents are currently attached to this activity. Use the form below to upload supporting evidence.
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {deleteError && (
                <div className="rounded-lg border border-error/30 bg-error-container/20 px-3 py-2 text-xs font-medium text-on-error-container">
                    {deleteError}
                </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {documents.map((doc) => {
                    const viewHref = resolveActivityDocumentUrl(doc, "view");
                    const downloadHref = resolveActivityDocumentUrl(doc, "download");
                    const isConfirming = confirmDeleteId === doc.id;
                    const isDeleting = deletingId === doc.id;

                    return (
                        <div
                            key={doc.id}
                            className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low/40 p-3.5">
                            <div className="flex items-start gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-container-high font-mono text-[10px] font-bold uppercase text-primary">
                                    {doc.fileExtension?.replace(".", "").toUpperCase() || "DOC"}
                                </div>
                                <div className="min-w-0 flex-1 space-y-1">
                                    <p className="truncate font-sans text-sm font-semibold text-primary">
                                        {doc.documentName || doc.fileName || "Supporting Document"}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="inline-flex items-center rounded bg-surface-container-high px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-on-surface-variant">
                                            {doc.documentType.replace(/_/g, " ")}
                                        </span>
                                        {doc.documentDate && (
                                            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                                                {doc.documentDate}
                                            </span>
                                        )}
                                    </div>
                                    {doc.issuedBy && (
                                        <p className="truncate text-[11px] text-on-surface-variant">
                                            Issuer: {doc.issuedBy}
                                        </p>
                                    )}
                                    {doc.notes && (
                                        <p className="line-clamp-2 text-[11px] text-on-surface-variant">
                                            {doc.notes}
                                        </p>
                                    )}
                                    {doc.uploadedBy && (
                                        <p className="truncate font-mono text-[10px] text-on-surface-variant/70">
                                            Uploader: {doc.uploadedBy}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 border-t border-outline-variant/50 pt-2.5">
                                {viewHref && (
                                    <a
                                        href={viewHref}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex-1">
                                        <Button type="button" variant="secondary" size="sm" className="w-full text-xs">
                                            <MaterialIcon name="visibility" size="xs" />
                                            <span>View</span>
                                        </Button>
                                    </a>
                                )}
                                {downloadHref && (
                                    <a
                                        href={downloadHref}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        download={doc.fileName || doc.documentName || true}
                                        className="flex-1">
                                        <Button type="button" variant="primary" size="sm" className="w-full text-xs">
                                            <MaterialIcon name="download" size="xs" />
                                            <span>Download</span>
                                        </Button>
                                    </a>
                                )}
                                {!isConfirming ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setConfirmDeleteId(doc.id)}
                                        className="text-error hover:bg-error-container/20"
                                        title="Remove document">
                                        <MaterialIcon name="delete_outline" size="xs" />
                                    </Button>
                                ) : (
                                    <div className="flex items-center gap-1">
                                        <Button
                                            type="button"
                                            variant="danger"
                                            size="sm"
                                            disabled={isDeleting}
                                            onClick={() => handleDelete(doc.id)}>
                                            {isDeleting ? "..." : "Remove"}
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            disabled={isDeleting}
                                            onClick={() => setConfirmDeleteId(null)}>
                                            Cancel
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function EditFuelActivityForm({ activity }: { activity: FuelActivity }) {
    const router = useRouter();
    const queryClient = useQueryClient();

    const normalizedStatus = activity.workflowStatus.toLowerCase();
    const isAmendmentMode = normalizedStatus === "approved" || normalizedStatus === "verified";

    const [form, setForm] = useState<EditFormValues>(() => ({
        reportingPeriod: activity.reportingPeriodId || "",
        facility: activity.facilityId || "",
        subUnit: activity.subUnitId || "",
        source: activity.source?.id || "",
        emissionType: activity.emissionType || "stationary",
        fuelCategory: "",
        fuelType: activity.customFuelId ? "" : activity.fuelId || "",
        customFuelId: activity.customFuelId || "",
        quantity: activity.quantity != null ? String(activity.quantity) : "",
        unit: activity.quantityUnitId || "",
        cost: activity.cost != null ? String(activity.cost) : "",
        dataQualityTier: activity.dataQualityTier || "measured",
        estimationBasis: activity.estimationBasis || "",
        notes: activity.notes || "",
        activityStartDate: activity.activityStartDate || "",
        activityEndDate: activity.activityEndDate || "",
    }));

    const [selectedStartDate, setSelectedStartDate] = useState<Date | null>(() =>
        parseDateSafe(activity.activityStartDate),
    );
    const [selectedEndDate, setSelectedEndDate] = useState<Date | null>(() =>
        parseDateSafe(activity.activityEndDate),
    );
    const [newDocuments, setNewDocuments] = useState<ActivityDocument[]>([createEmptyDocument()]);
    const [removedDocIds, setRemovedDocIds] = useState<string[]>([]);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [pendingPayload, setPendingPayload] = useState<Record<string, unknown> | null>(null);

    const reportingPeriodsQuery = useReportingPeriods();
    const facilitiesQuery = useFacilities();
    const subUnitsQuery = useSubUnits(form.facility, { active_only: true });
    const emissionSourcesQuery = useEmissionSources("fuel");

    // Automatically resolve the existing fuel's category_id so Fuel Category & Fuel dropdowns pre-populate
    const fuelQueryType: FuelQueryType =
        form.emissionType === "process" || form.emissionType === "fugitive" ? "REFRIGERANT" : "FUEL";

    const fuelCategoryLookupQuery = useQuery({
        queryKey: ["fuels", fuelQueryType, "all-for-category-resolve", form.source],
        queryFn: () => getFuels(fuelQueryType, undefined, form.source || undefined),
        enabled: Boolean(!activity.customFuelId && form.fuelType && !form.fuelCategory && form.source),
        staleTime: 5 * 60 * 1000,
    });

    const resolvedFuelCategoryId = useMemo(() => {
        if (form.fuelCategory) return form.fuelCategory;
        if (!form.fuelType || !fuelCategoryLookupQuery.data) return "";
        const match = fuelCategoryLookupQuery.data.find((f) => String(f.id) === String(form.fuelType));
        return match?.category?.id ? String(match.category.id) : "";
    }, [form.fuelCategory, form.fuelType, fuelCategoryLookupQuery.data]);

    const visibleExistingDocs = useMemo(
        () => (activity.attachedDocuments ?? []).filter((d) => !removedDocIds.includes(d.id)),
        [activity.attachedDocuments, removedDocIds],
    );

    const emissionSourceOptions =
        emissionSourcesQuery.data?.map((src) => ({
            label: `${src.standard} ${src.version} (${src.region})`,
            value: String(src.id),
        })) ?? [];

    const handleChange = useCallback((field: string, value: string) => {
        setForm((current) => {
            const next = { ...current, [field]: value };

            if (field === "facility" && value !== current.facility) {
                next.subUnit = "";
            }
            if (field === "source" && value !== current.source) {
                next.fuelCategory = "";
                next.fuelType = "";
                next.customFuelId = "";
                next.unit = "";
            }
            if (field === "emissionType" && value !== current.emissionType) {
                next.fuelCategory = "";
                next.fuelType = "";
                next.unit = "";
            }
            if (field === "fuelCategory" && value !== current.fuelCategory) {
                next.fuelType = "";
                next.unit = "";
            }
            if (field === "fuelType" && value !== current.fuelType) {
                next.customFuelId = "";
                next.unit = "";
            }
            if (field === "dataQualityTier" && value !== "estimated") {
                next.estimationBasis = "";
            }

            return next;
        });
        setErrors((current) => ({ ...current, [field]: "" }));
        setSubmitError(null);
    }, []);

    const handleCustomFuelSelect = useCallback((customFuelId: string) => {
        setForm((current) => ({
            ...current,
            customFuelId,
            fuelType: customFuelId ? "" : current.fuelType,
            unit: customFuelId ? "" : current.unit,
        }));
        setErrors((current) => ({ ...current, fuelType: "", customFuelId: "" }));
        setSubmitError(null);
    }, []);

    const handleDateRangeChange = useCallback((start: Date | null, end: Date | null) => {
        setSelectedStartDate(start);
        setSelectedEndDate(end);
        setForm((current) => ({
            ...current,
            activityStartDate: start ? format(start, "yyyy-MM-dd") : "",
            activityEndDate: end ? format(end, "yyyy-MM-dd") : "",
        }));
        setErrors((current) => ({ ...current, activityStartDate: "", activityEndDate: "" }));
        setSubmitError(null);
    }, []);

    function validateAndPreparePayload(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (isSubmitting) return;

        const nextErrors: Record<string, string> = {};
        if (!form.reportingPeriod) nextErrors.reportingPeriod = "Reporting period is required.";
        if (!form.facility) nextErrors.facility = "Facility is required.";
        if (!form.activityStartDate) nextErrors.activityStartDate = "Start date is required.";
        if (!form.activityEndDate) nextErrors.activityEndDate = "End date is required.";
        if (!form.emissionType) nextErrors.emissionType = "Emission type is required.";
        if (!form.customFuelId && !form.fuelType) {
            nextErrors.fuelType = "Fuel type or custom fuel is required.";
        }
        const qty = Number(form.quantity);
        if (!form.quantity || !Number.isFinite(qty) || qty <= 0) {
            nextErrors.quantity = "Quantity must be greater than 0.";
        }
        if (!form.unit) nextErrors.unit = "Unit is required.";
        if (form.dataQualityTier === "estimated" && !form.estimationBasis.trim()) {
            nextErrors.estimationBasis = "Estimation basis is required for estimated tier.";
        }

        // Validate non-empty new document entries
        newDocuments.forEach((doc) => {
            if (isDocEmpty(doc)) return;
            if (!doc.documentType) nextErrors[`doc-${doc.id}-type`] = "Document type is required.";
            if (!doc.documentName) nextErrors[`doc-${doc.id}-name`] = "Document name is required.";
            if (!doc.documentDate) nextErrors[`doc-${doc.id}-date`] = "Document date is required.";
            if (doc.sourceMode === "upload" && !doc.file && !doc.attachmentName) {
                nextErrors[`doc-${doc.id}-source`] = "A document file upload is required.";
            }
            if (doc.sourceMode === "link" && !doc.documentLink) {
                nextErrors[`doc-${doc.id}-source`] = "A document link is required.";
            }
        });

        setErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) {
            const firstKey = Object.keys(nextErrors)[0];
            setTimeout(() => {
                document.getElementById(`form-field-${firstKey}`)?.scrollIntoView({
                    behavior: "smooth",
                    block: "center",
                });
            }, 80);
            return;
        }

        // Build strict payload matching backend extra="forbid"
        const payload: Record<string, unknown> = {
            facility_id: form.facility,
            reporting_period_id: form.reportingPeriod,
            sub_unit_id: form.subUnit || null,
            activity_start_date: form.activityStartDate,
            activity_end_date: form.activityEndDate,
            emission_type: form.emissionType,
            quantity: qty,
            quantity_unit_id: form.unit,
            data_quality_tier: form.dataQualityTier,
            estimation_basis: form.dataQualityTier === "estimated" ? form.estimationBasis.trim() : null,
            notes: form.notes.trim() || null,
            cost: form.cost.trim() !== "" ? Number(form.cost) : null,
        };

        if (form.source) {
            payload.source_id = form.source;
        }
        if (form.customFuelId) {
            payload.custom_fuel_id = form.customFuelId;
        } else if (form.fuelType) {
            payload.fuel_id = form.fuelType;
        }

        if (isAmendmentMode) {
            payload.amended_from_id = activity.id;
        }

        setPendingPayload(payload);
        setIsConfirmOpen(true);
    }

    async function handleConfirmedSubmit() {
        if (!pendingPayload || isSubmitting) return;

        setIsSubmitting(true);
        setSubmitError(null);
        try {
            const response = isAmendmentMode
                ? await amendFuelActivity(activity.id, pendingPayload)
                : await updateFuelActivity(activity.id, pendingPayload);

            const targetActivityId =
                response?.data?.id ?? response?.id ?? response?.data?.data?.id ?? activity.id;

            // Upload any newly added documents to the saved/amended activity
            for (const doc of newDocuments) {
                if (isDocEmpty(doc)) continue;

                let sourceUrl = "";
                if (doc.sourceMode === "upload" && doc.file) {
                    const uploadedUrl = await uploadS3File(doc.file);
                    sourceUrl = uploadedUrl || "";
                } else if (doc.sourceMode === "link") {
                    sourceUrl = doc.documentLink || "";
                }

                await uploadFuelActivityDocument(targetActivityId, {
                    fuel_activity_id: targetActivityId,
                    electricity_activity_id: null,
                    document_type: doc.documentType,
                    document_name: doc.documentName,
                    source_url: sourceUrl || undefined,
                    notes: doc.notes || null,
                    document_date: doc.documentDate || null,
                });
            }

            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["fuel-activities"] }),
                queryClient.invalidateQueries({ queryKey: ["fuel-activity", activity.id] }),
                queryClient.invalidateQueries({ queryKey: ["fuel-activity", targetActivityId] }),
                queryClient.invalidateQueries({ queryKey: ["ghg-dashboard"] }),
                queryClient.invalidateQueries({ queryKey: ["energy-dashboard"] }),
            ]);

            setIsConfirmOpen(false);
            router.push(`/activities/fuel/${targetActivityId}`);
        } catch (err) {
            setIsConfirmOpen(false);
            setSubmitError(
                getErrorMessage(
                    err,
                    isAmendmentMode
                        ? "Failed to create amendment. Please try again."
                        : "Failed to update fuel activity. Please try again.",
                ),
            );
        } finally {
            setIsSubmitting(false);
        }
    }

    const newDocsToUploadCount = newDocuments.filter((d) => !isDocEmpty(d)).length;

    return (
        <div className="max-w-4xl mx-auto py-8 px-container-margin space-y-6">
            {/* Confirmation Overlay */}
            <Modal
                isOpen={isConfirmOpen}
                onClose={() => {
                    if (!isSubmitting) setIsConfirmOpen(false);
                }}
                maxWidthClass="max-w-md">
                <div className="space-y-4">
                    <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-700 border border-amber-500/30">
                            <MaterialIcon name={isAmendmentMode ? "history_edu" : "edit_note"} size="md" />
                        </div>
                        <div>
                            <h3 className="font-display text-headline-sm font-semibold text-primary">
                                {isAmendmentMode ? "Confirm New Amendment" : "Confirm Activity Update"}
                            </h3>
                            <p className="mt-1 font-sans text-xs leading-relaxed text-on-surface-variant">
                                {isAmendmentMode
                                    ? "Do you really want to submit? Because this activity is already approved, it will not overwrite the existing record — it will be saved as a new amendment linked to the original for audit integrity."
                                    : "Do you really want to submit these changes? Emissions for this activity will recalculate automatically upon saving."}
                            </p>
                        </div>
                    </div>

                    <div className="rounded-lg border border-outline-variant bg-surface-container-low/60 p-3 text-xs font-sans space-y-1.5">
                        <div className="flex justify-between gap-2">
                            <span className="text-on-surface-variant">Date Range</span>
                            <span className="font-mono font-semibold text-primary tabular-nums">
                                {form.activityStartDate} → {form.activityEndDate}
                            </span>
                        </div>
                        <div className="flex justify-between gap-2">
                            <span className="text-on-surface-variant">Quantity</span>
                            <span className="font-mono font-semibold text-primary tabular-nums">
                                {form.quantity} {activity.unitSymbol}
                            </span>
                        </div>
                        <div className="flex justify-between gap-2">
                            <span className="text-on-surface-variant">New Documents</span>
                            <span className="font-mono font-semibold text-primary tabular-nums">
                                {newDocsToUploadCount}
                            </span>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={isSubmitting}
                            onClick={() => setIsConfirmOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={isSubmitting}
                            onClick={handleConfirmedSubmit}>
                            <MaterialIcon name={isAmendmentMode ? "history_edu" : "save"} size="xs" />
                            <span>
                                {isSubmitting
                                    ? isAmendmentMode
                                        ? "Creating Amendment..."
                                        : "Saving..."
                                    : isAmendmentMode
                                      ? "Confirm & Create Amendment"
                                      : "Confirm & Save"}
                            </span>
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-on-surface-variant font-label-md text-label-md">
                <Link href="/activities/fuel" className="hover:text-primary transition-colors">
                    Fuel Activities
                </Link>
                <MaterialIcon name="chevron_right" size="xs" />
                <Link
                    href={`/activities/fuel/${activity.id}`}
                    className="hover:text-primary transition-colors truncate max-w-[200px]">
                    {activity.fuelName}
                </Link>
                <MaterialIcon name="chevron_right" size="xs" />
                <span className="text-primary font-semibold">{isAmendmentMode ? "Amend" : "Edit"}</span>
            </div>

            <header className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="font-headline-lg text-headline-lg text-primary">
                        {isAmendmentMode ? "Amend Fuel Activity" : "Edit Fuel Activity"}
                    </h1>
                    <Badge variant={isAmendmentMode ? "positive" : "neutral"} size="md">
                        {isAmendmentMode ? "Approved • New Amendment" : normalizedStatus.toUpperCase()}
                    </Badge>
                </div>
                <p className="text-on-surface-variant font-body-md text-body-md">
                    {isAmendmentMode
                        ? "This record is already approved. Review existing values below and submit a new amendment without modifying the original."
                        : "Review existing details below, update fields or attach new documents, and save your changes."}
                </p>

                {/* Existing Record Snapshot */}
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-outline-variant bg-surface-container-low/50 p-4 sm:grid-cols-4">
                    <div>
                        <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                            Current Fuel
                        </span>
                        <span className="mt-0.5 block truncate font-sans text-xs font-semibold text-primary">
                            {activity.fuelName}
                        </span>
                    </div>
                    <div>
                        <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                            Current Quantity
                        </span>
                        <span className="mt-0.5 block font-mono text-xs font-semibold text-primary tabular-nums">
                            {activity.quantity.toLocaleString()} {activity.unitSymbol}
                        </span>
                    </div>
                    <div>
                        <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                            Calculated Emissions
                        </span>
                        <span className="mt-0.5 block font-mono text-xs font-semibold text-secondary tabular-nums">
                            {activity.calculatedTCo2e.toFixed(4)} tCO₂e
                        </span>
                    </div>
                    <div>
                        <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                            Attached Docs
                        </span>
                        <span className="mt-0.5 block font-mono text-xs font-semibold text-primary tabular-nums">
                            {visibleExistingDocs.length}
                        </span>
                    </div>
                </div>
            </header>

            <FormErrorSummary errors={errors} submitError={submitError} />

            <form onSubmit={validateAndPreparePayload} className="space-y-6">
                {/* Activity Context */}
                <section className="bg-white rounded-xl border border-outline-variant relative">
                    <div className="px-card-padding py-4 bg-surface-container-low border-b border-outline-variant rounded-t-xl flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-container-high text-primary">
                            <MaterialIcon name="inventory_2" size="sm" />
                        </div>
                        <div>
                            <h2 className="text-headline-sm font-semibold text-primary">Activity Context</h2>
                            <p className="text-xs text-on-surface-variant">
                                Period, facility, sub-unit, standard, and date range.
                            </p>
                        </div>
                    </div>

                    <div className="p-card-padding space-y-6">
                        <div className="grid gap-4 lg:grid-cols-2">
                            <div id="form-field-reportingPeriod">
                                <label className="block font-label-md text-label-md text-on-surface-variant mb-2">
                                    Reporting Period <span className="text-error">*</span>
                                </label>
                                <CustomSelect
                                    options={
                                        reportingPeriodsQuery.data?.map((p: { id: string; name: string }) => ({
                                            label: p.name,
                                            value: String(p.id),
                                        })) || []
                                    }
                                    value={form.reportingPeriod}
                                    onChange={(val) => handleChange("reportingPeriod", val)}
                                    error={Boolean(errors.reportingPeriod)}
                                    placeholder="Select period..."
                                />
                                {errors.reportingPeriod && (
                                    <p className="mt-1.5 text-xs text-error">{errors.reportingPeriod}</p>
                                )}
                            </div>

                            <div id="form-field-facility">
                                <label className="block font-label-md text-label-md text-on-surface-variant mb-2">
                                    Facility <span className="text-error">*</span>
                                </label>
                                <CustomSelect
                                    options={
                                        facilitiesQuery.data?.map((f: { id: string; name: string }) => ({
                                            label: f.name,
                                            value: String(f.id),
                                        })) || []
                                    }
                                    value={form.facility}
                                    onChange={(val) => handleChange("facility", val)}
                                    error={Boolean(errors.facility)}
                                    placeholder="Select facility..."
                                />
                                {errors.facility && <p className="mt-1.5 text-xs text-error">{errors.facility}</p>}
                            </div>
                        </div>

                        <div className="grid gap-4 lg:grid-cols-2">
                            <div id="form-field-subUnit">
                                <label className="block font-label-md text-label-md text-on-surface-variant mb-2">
                                    Facility Sub-Unit{" "}
                                    <span className="text-xs text-slate-400 font-normal">(Optional)</span>
                                </label>
                                <CustomSelect
                                    options={
                                        subUnitsQuery.data?.map((su) => ({
                                            label: `${su.name}${su.subUnitCode ? ` (${su.subUnitCode})` : ""} • ${formatSubUnitTypeLabel(su.subUnitType, su.customSubUnitType)}`,
                                            value: String(su.id),
                                        })) || []
                                    }
                                    value={form.subUnit}
                                    onChange={(val) => handleChange("subUnit", val)}
                                    isLoading={subUnitsQuery.isLoading}
                                    isDisabled={
                                        !form.facility ||
                                        (subUnitsQuery.data?.length === 0 && !subUnitsQuery.isLoading)
                                    }
                                    placeholder={
                                        !form.facility
                                            ? "Select a facility first..."
                                            : subUnitsQuery.data?.length === 0
                                              ? "No sub-units defined"
                                              : "Select sub-unit..."
                                    }
                                />
                            </div>

                            <div id="form-field-emissionType">
                                <label className="block font-label-md text-label-md text-on-surface-variant mb-2">
                                    Emission Type <span className="text-error">*</span>
                                </label>
                                <CustomSelect
                                    options={emissionTypeOptions}
                                    value={form.emissionType}
                                    onChange={(val) => handleChange("emissionType", val)}
                                    error={Boolean(errors.emissionType)}
                                    placeholder="Select emission type..."
                                />
                                {errors.emissionType && (
                                    <p className="mt-1.5 text-xs text-error">{errors.emissionType}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid gap-4 lg:grid-cols-2">
                            <div id="form-field-source">
                                <label className="block font-label-md text-label-md text-on-surface-variant mb-2">
                                    Emission Standard / Source
                                </label>
                                <CustomSelect
                                    options={emissionSourceOptions}
                                    value={form.source}
                                    onChange={(val) => handleChange("source", val)}
                                    isLoading={emissionSourcesQuery.isLoading}
                                    placeholder="Select source..."
                                />
                            </div>
                        </div>

                        <div id="form-field-activityStartDate" className="space-y-2.5">
                            <div
                                id="form-field-activityEndDate"
                                className="flex flex-wrap items-center justify-between gap-2">
                                <label className="block font-label-md text-label-md text-on-surface-variant">
                                    Activity Date Range <span className="text-error">*</span>
                                </label>
                                {selectedStartDate && selectedEndDate && (
                                    <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                                        {format(selectedStartDate, "PPP")} – {format(selectedEndDate, "PPP")}
                                    </span>
                                )}
                            </div>
                            <DateRangeCalendar
                                startDate={selectedStartDate}
                                endDate={selectedEndDate}
                                onRangeChange={handleDateRangeChange}
                                error={Boolean(errors.activityStartDate || errors.activityEndDate)}
                            />
                            {(errors.activityStartDate || errors.activityEndDate) && (
                                <p className="text-xs text-error">
                                    {errors.activityStartDate || errors.activityEndDate}
                                </p>
                            )}
                        </div>
                    </div>
                </section>

                {/* Fuel & Quantity Details (auto-fills category + fuel from existing record) */}
                <CustomFuelSection
                    sourceId={form.source}
                    emissionType={form.emissionType}
                    fuelCategory={resolvedFuelCategoryId}
                    fuelType={form.fuelType}
                    quantity={form.quantity}
                    cost={form.cost}
                    unit={form.unit}
                    selectedCustomFuelId={form.customFuelId}
                    onFieldChange={handleChange}
                    onCustomFuelSelect={handleCustomFuelSelect}
                    errors={errors}
                />

                {/* Data Quality & Notes */}
                <section className="bg-white rounded-xl border border-outline-variant">
                    <div className="px-card-padding py-4 bg-surface-container-low border-b border-outline-variant rounded-t-xl flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-container-high text-primary">
                            <MaterialIcon name="verified_user" size="sm" />
                        </div>
                        <div>
                            <h2 className="text-headline-sm font-semibold text-primary">Data Quality & Notes</h2>
                            <p className="text-xs text-on-surface-variant">
                                Specify measurement tier and supporting notes.
                            </p>
                        </div>
                    </div>

                    <div className="p-card-padding space-y-4">
                        <div className="grid gap-4 lg:grid-cols-2">
                            <div id="form-field-dataQualityTier">
                                <label className="block font-label-md text-label-md text-on-surface-variant mb-2">
                                    Data Quality Tier
                                </label>
                                <CustomSelect
                                    options={dataQualityOptions}
                                    value={form.dataQualityTier}
                                    onChange={(val) => handleChange("dataQualityTier", val)}
                                    isSearchable={false}
                                />
                            </div>
                        </div>

                        {form.dataQualityTier === "estimated" && (
                            <div id="form-field-estimationBasis">
                                <label className="block font-label-md text-label-md text-on-surface-variant mb-2">
                                    Estimation Basis <span className="text-error">*</span>
                                </label>
                                <textarea
                                    rows={3}
                                    value={form.estimationBasis}
                                    onChange={(e) => handleChange("estimationBasis", e.target.value)}
                                    placeholder="Describe the methodology or assumptions used to estimate fuel consumption..."
                                    className="w-full rounded-lg border border-outline-variant bg-white px-3 py-2 font-sans text-body-md text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-1 focus:ring-primary"
                                />
                                {errors.estimationBasis && (
                                    <p className="mt-1.5 text-xs text-error">{errors.estimationBasis}</p>
                                )}
                            </div>
                        )}

                        <div id="form-field-notes">
                            <label className="block font-label-md text-label-md text-on-surface-variant mb-2">
                                Notes <span className="text-xs text-slate-400 font-normal">(Optional)</span>
                            </label>
                            <textarea
                                rows={3}
                                value={form.notes}
                                onChange={(e) => handleChange("notes", e.target.value)}
                                placeholder="Additional context for auditors or reviewers..."
                                className="w-full rounded-lg border border-outline-variant bg-white px-3 py-2 font-sans text-body-md text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                        </div>
                    </div>
                </section>

                {/* Supporting Documents: Existing + Upload New */}
                <section className="bg-white rounded-xl border border-outline-variant">
                    <div className="px-card-padding py-4 bg-surface-container-low border-b border-outline-variant rounded-t-xl flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-container-high text-primary">
                            <MaterialIcon name="description" size="sm" />
                        </div>
                        <div>
                            <h2 className="text-headline-sm font-semibold text-primary">
                                Supporting Evidence Documents
                            </h2>
                            <p className="text-xs text-on-surface-variant">
                                Review existing audit documents or attach new files/links.
                            </p>
                        </div>
                    </div>

                    <div className="p-card-padding space-y-6">
                        <div className="space-y-3">
                            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                                Existing Documents ({visibleExistingDocs.length})
                            </h3>
                            <ExistingDocumentsCard
                                activityId={activity.id}
                                documents={visibleExistingDocs}
                                onDeleted={(docId) => {
                                    setRemovedDocIds((prev) => [...prev, docId]);
                                    queryClient.invalidateQueries({ queryKey: ["fuel-activity", activity.id] });
                                    queryClient.invalidateQueries({ queryKey: ["fuel-activities"] });
                                }}
                            />
                        </div>

                        <div className="border-t border-outline-variant pt-5 space-y-3">
                            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                                Upload New Documents
                            </h3>
                            <ActivityDocumentsManager
                                documents={newDocuments}
                                onChange={(docs) => {
                                    setNewDocuments(docs);
                                    setErrors((prev) => {
                                        const cleaned = { ...prev };
                                        for (const key of Object.keys(cleaned)) {
                                            if (key.startsWith("doc-")) delete cleaned[key];
                                        }
                                        return cleaned;
                                    });
                                }}
                                errors={errors}
                            />
                        </div>
                    </div>
                </section>

                {/* Form Actions */}
                <div className="flex items-center justify-end gap-3 pt-2 pb-8">
                    <Link href={`/activities/fuel/${activity.id}`}>
                        <Button type="button" variant="secondary" disabled={isSubmitting}>
                            Cancel
                        </Button>
                    </Link>
                    <Button type="submit" variant="primary" disabled={isSubmitting}>
                        <MaterialIcon name={isAmendmentMode ? "history_edu" : "save"} size="sm" />
                        <span>{isAmendmentMode ? "Review & Submit Amendment" : "Review & Save Changes"}</span>
                    </Button>
                </div>
            </form>
        </div>
    );
}

function EditFuelActivityContent() {
    const params = useParams<{ id: string }>();
    const activityId = params?.id ?? "";
    const { data: activity, isLoading, isError, error } = useFuelActivity(activityId);

    if (isLoading) {
        return <FormPageSkeleton />;
    }

    if (isError || !activity) {
        return (
            <div className="max-w-4xl mx-auto py-12 px-container-margin">
                <Card className="p-8 text-center space-y-4">
                    <p className="font-sans text-body-md text-error">
                        {getErrorMessage(error, "Fuel activity not found or you do not have access.")}
                    </p>
                    <Link href="/activities/fuel">
                        <Button variant="secondary">Back to Fuel Activities</Button>
                    </Link>
                </Card>
            </div>
        );
    }

    const isPeriodLocked = ["locked", "archived"].includes((activity.periodStatus ?? "").toLowerCase());

    if (isPeriodLocked) {
        return (
            <div className="max-w-4xl mx-auto py-12 px-container-margin">
                <Card className="p-8 text-center space-y-4 border-amber-500/30 bg-amber-500/5">
                    <MaterialIcon name="lock" size="lg" className="mx-auto text-amber-600" />
                    <div className="space-y-1">
                        <h2 className="font-display text-headline-md text-primary">Reporting Period Is Locked</h2>
                        <p className="font-sans text-body-sm text-on-surface-variant max-w-md mx-auto">
                            Activities inside locked or archived reporting periods cannot be modified or amended.
                        </p>
                    </div>
                    <Link href={`/activities/fuel/${activity.id}`}>
                        <Button variant="secondary">Back to Activity Details</Button>
                    </Link>
                </Card>
            </div>
        );
    }

    return <EditFuelActivityForm key={activity.id} activity={activity} />;
}

export default function EditFuelActivityPage() {
    return (
        <ProtectedRoute feature="scope_1" requiredLevel="write" featureTitle="Edit / Amend Fuel Activity">
            <EditFuelActivityContent />
        </ProtectedRoute>
    );
}
