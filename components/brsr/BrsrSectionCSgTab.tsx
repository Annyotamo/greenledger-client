"use client";

import { useState, useEffect, useMemo } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardBody } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BrsrPrincipleDocumentsUploader } from "./BrsrPrincipleDocumentsUploader";
import { BrsrStatusBanners } from "./BrsrStatusBanners";
import type { BRSRDocumentItem, BRSRSectionCData } from "@/lib/brsr/types";
import { useSaveBrsrSectionC } from "@/lib/brsr/hooks";
import {
    areBrsrDocumentListsEqual,
    BRSR_SECTION_C_DOCUMENT_FOLDERS,
    formatBrsrApiError,
    normalizeBrsrDocuments,
    normalizeSectionCData,
    type BrsrSectionCPrincipleField,
} from "@/lib/brsr/documents";

export type SgPrincipleKey =
    | "sg-p1"
    | "sg-p2"
    | "sg-p3"
    | "sg-p4"
    | "sg-p5"
    | "sg-p7"
    | "sg-p8"
    | "sg-p9";

const SG_PRINCIPLE_DOC_META: Record<
    SgPrincipleKey,
    { field: BrsrSectionCPrincipleField; folder: string; title: string }
> = {
    "sg-p1": {
        field: "principle_1_ethics",
        folder: BRSR_SECTION_C_DOCUMENT_FOLDERS.principle_1_ethics,
        title: "Principle 1 Supporting Documents (Ethics & Anti-Bribery)",
    },
    "sg-p2": {
        field: "principle_2_products",
        folder: BRSR_SECTION_C_DOCUMENT_FOLDERS.principle_2_products,
        title: "Principle 2 Supporting Documents (LCA, EPR & Sustainable Sourcing)",
    },
    "sg-p3": {
        field: "principle_3_employees",
        folder: BRSR_SECTION_C_DOCUMENT_FOLDERS.principle_3_employees,
        title: "Principle 3 Supporting Documents (Workforce Safety & Benefits)",
    },
    "sg-p4": {
        field: "principle_4_stakeholders",
        folder: BRSR_SECTION_C_DOCUMENT_FOLDERS.principle_4_stakeholders,
        title: "Principle 4 Supporting Documents (Stakeholder Engagement)",
    },
    "sg-p5": {
        field: "principle_5_human_rights",
        folder: BRSR_SECTION_C_DOCUMENT_FOLDERS.principle_5_human_rights,
        title: "Principle 5 Supporting Documents (Human Rights & POSH)",
    },
    "sg-p7": {
        field: "principle_7_policy",
        folder: BRSR_SECTION_C_DOCUMENT_FOLDERS.principle_7_policy,
        title: "Principle 7 Supporting Documents (Public Policy & Advocacy)",
    },
    "sg-p8": {
        field: "principle_8_inclusive_growth",
        folder: BRSR_SECTION_C_DOCUMENT_FOLDERS.principle_8_inclusive_growth,
        title: "Principle 8 Supporting Documents (Inclusive Growth & MSME)",
    },
    "sg-p9": {
        field: "principle_9_consumer_value",
        folder: BRSR_SECTION_C_DOCUMENT_FOLDERS.principle_9_consumer_value,
        title: "Principle 9 Supporting Documents (Privacy & Cybersecurity)",
    },
};

interface BrsrSectionCSgTabProps {
    reportingPeriodId: string;
    financialYearLabel: string;
    initialData: BRSRSectionCData | null;
    initialPrinciple?: SgPrincipleKey;
    readOnly?: boolean;
    readOnlyReason?: string | null;
    onUnsavedDocumentsChange?: (hasUnsaved: boolean) => void;
    onSaved?: () => void;
}

export function BrsrSectionCSgTab({
    reportingPeriodId,
    financialYearLabel,
    initialData,
    initialPrinciple = "sg-p1",
    readOnly = false,
    readOnlyReason = null,
    onUnsavedDocumentsChange,
    onSaved,
}: BrsrSectionCSgTabProps) {
    const [selectedPrinciple, setSelectedPrinciple] = useState<SgPrincipleKey>(initialPrinciple);

    useEffect(() => {
        if (initialPrinciple) {
            setSelectedPrinciple(initialPrinciple);
        }
    }, [initialPrinciple]);

    const normalizedInitial = useMemo(
        () => normalizeSectionCData(initialData, reportingPeriodId, financialYearLabel),
        [initialData, reportingPeriodId, financialYearLabel],
    );

    const [formData, setFormData] = useState<BRSRSectionCData>(normalizedInitial);

    useEffect(() => {
        setFormData(normalizedInitial);
    }, [normalizedInitial]);

    const saveMutation = useSaveBrsrSectionC();
    const [saveSuccessNotice, setSaveSuccessNotice] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const unsavedByField = useMemo(() => {
        const result = {} as Record<BrsrSectionCPrincipleField, boolean>;
        for (const meta of Object.values(SG_PRINCIPLE_DOC_META)) {
            const currentDocs = formData[meta.field].documents;
            const savedDocs = normalizedInitial[meta.field].documents;
            result[meta.field] = !areBrsrDocumentListsEqual(currentDocs, savedDocs);
        }
        return result;
    }, [formData, normalizedInitial]);

    const hasAnyUnsavedDocs = useMemo(
        () => Object.values(unsavedByField).some(Boolean),
        [unsavedByField],
    );

    useEffect(() => {
        onUnsavedDocumentsChange?.(hasAnyUnsavedDocs);
    }, [hasAnyUnsavedDocs, onUnsavedDocumentsChange]);

    const handleSave = async () => {
        if (readOnly) return;
        setSaveError(null);
        try {
            const fullPayload = normalizeSectionCData(
                {
                    ...formData,
                    reporting_period_id: reportingPeriodId,
                    financial_year_label: financialYearLabel,
                },
                reportingPeriodId,
                financialYearLabel,
            );
            const saved = await saveMutation.mutateAsync(fullPayload);
            setFormData(normalizeSectionCData(saved, reportingPeriodId, financialYearLabel));
            setSaveSuccessNotice(true);
            setTimeout(() => setSaveSuccessNotice(false), 3000);
            onSaved?.();
        } catch (err) {
            console.error("Failed to save Section C", err);
            setSaveError(formatBrsrApiError(err, "Failed to save Section C disclosures."));
        }
    };

    const activeDocMeta = SG_PRINCIPLE_DOC_META[selectedPrinciple];
    const activeDocuments = formData[activeDocMeta.field].documents;

    const handlePrincipleDocumentsChange = (items: BRSRDocumentItem[]) => {
        const normalized = normalizeBrsrDocuments(items);
        setFormData((prev) => ({
            ...prev,
            [activeDocMeta.field]: {
                ...prev[activeDocMeta.field],
                documents: normalized,
            },
        }));
    };

    const principlesList: { key: SgPrincipleKey; title: string; desc: string; icon: string }[] = [
        { key: "sg-p1", title: "P1: Ethics & Anti-Bribery", desc: "Fines, penalties & integrity training", icon: "gavel" },
        { key: "sg-p2", title: "P2: Sustainable Products", desc: "LCA, recycled inputs & EPR plans", icon: "precision_manufacturing" },
        { key: "sg-p3", title: "P3: Workforce Well-being", desc: "Safety LTIFR & minimum wage compliance", icon: "health_and_safety" },
        { key: "sg-p4", title: "P4: Stakeholder Engagement", desc: "Consultation & vulnerable groups", icon: "record_voice_over" },
        { key: "sg-p5", title: "P5: Human Rights", desc: "POSH, non-discrimination & training", icon: "diversity_3" },
        { key: "sg-p7", title: "P7: Public Policy", desc: "Trade associations & advocacy", icon: "campaign" },
        { key: "sg-p8", title: "P8: Inclusive Growth", desc: "MSME sourcing & social impact", icon: "handshake" },
        { key: "sg-p9", title: "P9: Consumer Value", desc: "Data privacy & cybersecurity", icon: "security" },
    ];

    return (
        <div className="space-y-6">
            {/* Header Strip & Sub-navigation */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-outline-variant pb-4">
                <div>
                    <div className="flex items-center gap-2">
                        <Badge variant="active" size="sm">
                            SEBI Annexure II • Section C
                        </Badge>
                        <span className="font-mono text-xs text-on-surface-variant">Social &amp; Governance (pp. 31–41)</span>
                    </div>
                    <h2 className="text-xl font-bold text-primary font-display mt-1">
                        Social, Ethical &amp; Governance Statutory Disclosures
                    </h2>
                </div>

                <div className="flex items-center gap-2">
                    {saveSuccessNotice && (
                        <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 animate-fade-in">
                            <MaterialIcon name="check" size="xs" />
                            Saved successfully!
                        </span>
                    )}
                    <Button
                        variant="primary"
                        size="sm"
                        onClick={handleSave}
                        disabled={readOnly || saveMutation.isPending}
                        title={readOnly ? readOnlyReason || "Read-only mode" : "Save all Section C principles and supporting documents"}
                        className="gap-1.5 shadow-2xs">
                        <MaterialIcon name={saveMutation.isPending ? "sync" : "save"} size="sm" className={saveMutation.isPending ? "animate-spin" : ""} />
                        <span>{saveMutation.isPending ? "Saving..." : "Save Disclosures"}</span>
                    </Button>
                </div>
            </div>

            <BrsrStatusBanners
                readOnly={readOnly}
                readOnlyReason={readOnlyReason}
                errorMessage={saveError}
                onDismissError={() => setSaveError(null)}
            />

            {/* Principles Switcher Chips */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low p-1.5">
                {principlesList.map((p) => {
                    const isSelected = selectedPrinciple === p.key;
                    const docMeta = SG_PRINCIPLE_DOC_META[p.key];
                    const docCount = formData[docMeta.field].documents.length;
                    const isDirty = unsavedByField[docMeta.field];
                    return (
                        <button
                            key={p.key}
                            type="button"
                            onClick={() => setSelectedPrinciple(p.key)}
                            className={`relative flex flex-col items-center justify-center p-2 rounded-md text-center transition-all cursor-pointer ${
                                isSelected
                                    ? "bg-white text-primary shadow-2xs font-bold"
                                    : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
                            }`}>
                            <MaterialIcon name={p.icon} size="sm" className={isSelected ? "text-primary" : "text-on-surface-variant"} />
                            <span className="font-sans text-[11px] font-semibold mt-1 truncate w-full">
                                {p.title.split(":")[0]}
                            </span>
                            {docCount > 0 && (
                                <span
                                    className={`mt-0.5 inline-flex items-center gap-0.5 rounded px-1.5 py-0 font-mono text-[9px] font-semibold ${
                                        isDirty
                                            ? "bg-amber-100 text-amber-800"
                                            : "bg-secondary-container/40 text-on-secondary-container"
                                    }`}>
                                    {docCount} {docCount === 1 ? "doc" : "docs"}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            <fieldset disabled={readOnly} className="space-y-6 border-0 p-0 m-0 min-w-0">

            {/* PRINCIPLE 1: Ethics, Bribery & Fines */}
            {selectedPrinciple === "sg-p1" && (
                <Card className="bg-white shadow-2xs">
                    <CardHeader className="flex items-center justify-between border-b border-outline-variant px-card-padding py-3 bg-surface-container-lowest">
                        <div className="flex items-center gap-2">
                            <MaterialIcon name="gavel" size="sm" className="text-primary" />
                            <h3 className="font-sans text-sm font-bold text-primary">
                                Principle 1: Ethics, Transparency &amp; Anti-Corruption
                            </h3>
                        </div>
                        <span className="font-mono text-[10px] text-on-surface-variant uppercase">Essential Indicators</span>
                    </CardHeader>
                    <CardBody className="p-card-padding grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Total Fines &amp; Penalties Paid (INR)</label>
                            <Input
                                type="number"
                                value={formData.principle_1_ethics.fines_penalties_inr}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_1_ethics: {
                                            ...prev.principle_1_ethics,
                                            fines_penalties_inr: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Anti-Corruption / Bribery Cases Count</label>
                            <Input
                                type="number"
                                value={formData.principle_1_ethics.anti_corruption_cases_count}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_1_ethics: {
                                            ...prev.principle_1_ethics,
                                            anti_corruption_cases_count: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Conflict of Interest Complaints</label>
                            <Input
                                type="number"
                                value={formData.principle_1_ethics.conflict_of_interest_complaints_count}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_1_ethics: {
                                            ...prev.principle_1_ethics,
                                            conflict_of_interest_complaints_count: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Disciplinary Action Cases</label>
                            <Input
                                type="number"
                                value={formData.principle_1_ethics.disciplinary_action_cases_count}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_1_ethics: {
                                            ...prev.principle_1_ethics,
                                            disciplinary_action_cases_count: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1 sm:col-span-2">
                            <label className="text-xs font-semibold text-on-surface">Anti-Bribery Training Coverage (%)</label>
                            <Input
                                type="number"
                                value={formData.principle_1_ethics.anti_bribery_training_coverage_percent}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_1_ethics: {
                                            ...prev.principle_1_ethics,
                                            anti_bribery_training_coverage_percent: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>
                    </CardBody>
                </Card>
            )}

            {/* PRINCIPLE 2: Sustainable Products & LCA */}
            {selectedPrinciple === "sg-p2" && (
                <Card className="bg-white shadow-2xs">
                    <CardHeader className="flex items-center justify-between border-b border-outline-variant px-card-padding py-3 bg-surface-container-lowest">
                        <div className="flex items-center gap-2">
                            <MaterialIcon name="precision_manufacturing" size="sm" className="text-primary" />
                            <h3 className="font-sans text-sm font-bold text-primary">
                                Principle 2: Sustainable Product Lifecycles &amp; Sourcing
                            </h3>
                        </div>
                        <span className="font-mono text-[10px] text-on-surface-variant uppercase">EPR &amp; LCA Metrics</span>
                    </CardHeader>
                    <CardBody className="p-card-padding grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">R&amp;D / Capex in ESG (%)</label>
                            <Input
                                type="number"
                                value={formData.principle_2_products.rd_capex_esg_percent}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_2_products: {
                                            ...prev.principle_2_products,
                                            rd_capex_esg_percent: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">LCA Conducted Projects Count</label>
                            <Input
                                type="number"
                                value={formData.principle_2_products.lca_conducted_projects_count}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_2_products: {
                                            ...prev.principle_2_products,
                                            lca_conducted_projects_count: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Recycled Input Materials (%)</label>
                            <Input
                                type="number"
                                value={formData.principle_2_products.recycled_input_materials_percent}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_2_products: {
                                            ...prev.principle_2_products,
                                            recycled_input_materials_percent: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Sustainable Sourcing (%)</label>
                            <Input
                                type="number"
                                value={formData.principle_2_products.sustainable_sourcing_percent}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_2_products: {
                                            ...prev.principle_2_products,
                                            sustainable_sourcing_percent: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1 flex items-center justify-between rounded-lg border border-outline-variant p-3 mt-4 sm:col-span-2">
                            <div>
                                <p className="text-xs font-semibold text-primary">Extended Producer Responsibility (EPR) Plan</p>
                                <p className="text-[11px] text-on-surface-variant">Whether EPR collection &amp; recycling is implemented</p>
                            </div>
                            <input
                                type="checkbox"
                                checked={formData.principle_2_products.epr_plan_implemented}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_2_products: {
                                            ...prev.principle_2_products,
                                            epr_plan_implemented: e.target.checked,
                                        },
                                    }))
                                }
                                className="h-4 w-4 rounded text-primary focus:ring-primary cursor-pointer"
                            />
                        </div>
                    </CardBody>
                </Card>
            )}

            {/* PRINCIPLE 3: Employee Well-being & Safety */}
            {selectedPrinciple === "sg-p3" && (
                <Card className="bg-white shadow-2xs">
                    <CardHeader className="flex items-center justify-between border-b border-outline-variant px-card-padding py-3 bg-surface-container-lowest">
                        <div className="flex items-center gap-2">
                            <MaterialIcon name="health_and_safety" size="sm" className="text-primary" />
                            <h3 className="font-sans text-sm font-bold text-primary">
                                Principle 3: Employee Well-being, Safety &amp; Benefits
                            </h3>
                        </div>
                        <span className="font-mono text-[10px] text-on-surface-variant uppercase">LTIFR &amp; Training</span>
                    </CardHeader>
                    <CardBody className="p-card-padding grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Health &amp; Safety Coverage (%)</label>
                            <Input
                                type="number"
                                value={formData.principle_3_employees.health_and_safety_coverage_percent}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_3_employees: {
                                            ...prev.principle_3_employees,
                                            health_and_safety_coverage_percent: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Lost Time Injury Frequency (LTIFR)</label>
                            <Input
                                type="number"
                                value={formData.principle_3_employees.lost_time_injury_frequency_rate}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_3_employees: {
                                            ...prev.principle_3_employees,
                                            lost_time_injury_frequency_rate: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Median Safety Training Hours</label>
                            <Input
                                type="number"
                                value={formData.principle_3_employees.median_safety_training_hours}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_3_employees: {
                                            ...prev.principle_3_employees,
                                            median_safety_training_hours: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Maternity Benefits Availed</label>
                            <Input
                                type="number"
                                value={formData.principle_3_employees.maternity_benefits_availed_count}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_3_employees: {
                                            ...prev.principle_3_employees,
                                            maternity_benefits_availed_count: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Paternity Benefits Availed</label>
                            <Input
                                type="number"
                                value={formData.principle_3_employees.paternity_benefits_availed_count}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_3_employees: {
                                            ...prev.principle_3_employees,
                                            paternity_benefits_availed_count: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Unionized Workforce (%)</label>
                            <Input
                                type="number"
                                value={formData.principle_3_employees.unionized_workforce_percent}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_3_employees: {
                                            ...prev.principle_3_employees,
                                            unionized_workforce_percent: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>
                    </CardBody>
                </Card>
            )}

            {/* PRINCIPLE 4: Stakeholder Engagement */}
            {selectedPrinciple === "sg-p4" && (
                <Card className="bg-white shadow-2xs">
                    <CardHeader className="flex items-center justify-between border-b border-outline-variant px-card-padding py-3 bg-surface-container-lowest">
                        <div className="flex items-center gap-2">
                            <MaterialIcon name="record_voice_over" size="sm" className="text-primary" />
                            <h3 className="font-sans text-sm font-bold text-primary">
                                Principle 4: Stakeholder Engagement &amp; Vulnerable Groups
                            </h3>
                        </div>
                    </CardHeader>
                    <CardBody className="p-card-padding space-y-4">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">
                                Consultation Channels Used (comma-separated)
                            </label>
                            <Input
                                value={formData.principle_4_stakeholders.consultation_channels.join(", ")}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_4_stakeholders: {
                                            ...prev.principle_4_stakeholders,
                                            consultation_channels: e.target.value
                                                .split(",")
                                                .map((s) => s.trim())
                                                .filter(Boolean),
                                        },
                                    }))
                                }
                                placeholder="Townhalls, CSR Boards, Vendor Meets"
                                className="text-xs"
                            />
                        </div>
                        <div className="flex items-center justify-between rounded-lg border border-outline-variant p-3">
                            <div>
                                <p className="text-xs font-semibold text-primary">Vulnerable &amp; Marginalized Groups Identified</p>
                                <p className="text-[11px] text-on-surface-variant">
                                    Whether vulnerable/marginalized stakeholder groups have been identified for targeted engagement
                                </p>
                            </div>
                            <input
                                type="checkbox"
                                checked={formData.principle_4_stakeholders.vulnerable_groups_identified}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_4_stakeholders: {
                                            ...prev.principle_4_stakeholders,
                                            vulnerable_groups_identified: e.target.checked,
                                        },
                                    }))
                                }
                                className="h-4 w-4 rounded text-primary focus:ring-primary cursor-pointer"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Engagement Summary</label>
                            <textarea
                                rows={3}
                                value={formData.principle_4_stakeholders.vulnerable_groups_engagement_summary ?? ""}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_4_stakeholders: {
                                            ...prev.principle_4_stakeholders,
                                            vulnerable_groups_engagement_summary: e.target.value || null,
                                        },
                                    }))
                                }
                                placeholder="Details of support and engagement provided"
                                className="w-full rounded-lg border border-outline-variant bg-white p-3 font-sans text-xs text-on-surface focus:ring-1 focus:ring-primary outline-none"
                            />
                        </div>
                    </CardBody>
                </Card>
            )}

            {/* PRINCIPLE 5: Human Rights */}
            {selectedPrinciple === "sg-p5" && (
                <Card className="bg-white shadow-2xs">
                    <CardHeader className="flex items-center justify-between border-b border-outline-variant px-card-padding py-3 bg-surface-container-lowest">
                        <div className="flex items-center gap-2">
                            <MaterialIcon name="diversity_3" size="sm" className="text-primary" />
                            <h3 className="font-sans text-sm font-bold text-primary">
                                Principle 5: Human Rights Compliance &amp; Due Diligence
                            </h3>
                        </div>
                        <span className="font-mono text-[10px] text-on-surface-variant uppercase">Zero Tolerance</span>
                    </CardHeader>
                    <CardBody className="p-card-padding grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Trained on Human Rights (%)</label>
                            <Input
                                type="number"
                                value={formData.principle_5_human_rights.employees_trained_on_human_rights_percent}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_5_human_rights: {
                                            ...prev.principle_5_human_rights,
                                            employees_trained_on_human_rights_percent: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Discrimination Cases</label>
                            <Input
                                type="number"
                                value={formData.principle_5_human_rights.discrimination_cases_count}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_5_human_rights: {
                                            ...prev.principle_5_human_rights,
                                            discrimination_cases_count: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Sexual Harassment Cases (POSH)</label>
                            <Input
                                type="number"
                                value={formData.principle_5_human_rights.sexual_harassment_cases_count}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_5_human_rights: {
                                            ...prev.principle_5_human_rights,
                                            sexual_harassment_cases_count: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Child Labor Cases</label>
                            <Input
                                type="number"
                                value={formData.principle_5_human_rights.child_labor_cases_count}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_5_human_rights: {
                                            ...prev.principle_5_human_rights,
                                            child_labor_cases_count: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Forced / Involuntary Labor Cases</label>
                            <Input
                                type="number"
                                value={formData.principle_5_human_rights.forced_labor_cases_count}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_5_human_rights: {
                                            ...prev.principle_5_human_rights,
                                            forced_labor_cases_count: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>
                    </CardBody>
                </Card>
            )}

            {/* PRINCIPLE 7: Public Policy & Advocacy */}
            {selectedPrinciple === "sg-p7" && (
                <Card className="bg-white shadow-2xs">
                    <CardHeader className="flex items-center justify-between border-b border-outline-variant px-card-padding py-3 bg-surface-container-lowest">
                        <div className="flex items-center gap-2">
                            <MaterialIcon name="campaign" size="sm" className="text-primary" />
                            <h3 className="font-sans text-sm font-bold text-primary">
                                Principle 7: Public and Regulatory Policy Advocacy
                            </h3>
                        </div>
                    </CardHeader>
                    <CardBody className="p-card-padding space-y-4">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Trade Association Memberships</label>
                            <Input
                                value={formData.principle_7_policy.trade_association_memberships.join(", ")}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_7_policy: {
                                            ...prev.principle_7_policy,
                                            trade_association_memberships: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                                        },
                                    }))
                                }
                                placeholder="CII, FICCI, ASSOCHAM"
                                className="text-xs"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Public Policy Advocacy Summary</label>
                            <textarea
                                rows={3}
                                value={formData.principle_7_policy.public_policy_advocacy_summary ?? ""}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_7_policy: {
                                            ...prev.principle_7_policy,
                                            public_policy_advocacy_summary: e.target.value || null,
                                        },
                                    }))
                                }
                                placeholder="Advocacy positions on clean energy transition, carbon markets..."
                                className="w-full rounded-lg border border-outline-variant bg-white p-3 font-sans text-xs text-on-surface focus:ring-1 focus:ring-primary outline-none"
                            />
                        </div>
                    </CardBody>
                </Card>
            )}

            {/* PRINCIPLE 8: Inclusive Growth & Social Impact */}
            {selectedPrinciple === "sg-p8" && (
                <Card className="bg-white shadow-2xs">
                    <CardHeader className="flex items-center justify-between border-b border-outline-variant px-card-padding py-3 bg-surface-container-lowest">
                        <div className="flex items-center gap-2">
                            <MaterialIcon name="handshake" size="sm" className="text-primary" />
                            <h3 className="font-sans text-sm font-bold text-primary">
                                Principle 8: Inclusive Growth, Social Impact &amp; Local Procurement
                            </h3>
                        </div>
                        <span className="font-mono text-[10px] text-on-surface-variant uppercase">MSME &amp; Community</span>
                    </CardHeader>
                    <CardBody className="p-card-padding grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Preferential MSME Procurement (%)</label>
                            <Input
                                type="number"
                                value={formData.principle_8_inclusive_growth.preferential_procurement_msme_percent}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_8_inclusive_growth: {
                                            ...prev.principle_8_inclusive_growth,
                                            preferential_procurement_msme_percent: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Local Sourcing (%)</label>
                            <Input
                                type="number"
                                value={formData.principle_8_inclusive_growth.local_sourcing_percent}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_8_inclusive_growth: {
                                            ...prev.principle_8_inclusive_growth,
                                            local_sourcing_percent: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Direct CSR Beneficiaries Count</label>
                            <Input
                                type="number"
                                value={formData.principle_8_inclusive_growth.direct_csr_beneficiaries_count}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_8_inclusive_growth: {
                                            ...prev.principle_8_inclusive_growth,
                                            direct_csr_beneficiaries_count: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>
                    </CardBody>
                </Card>
            )}

            {/* PRINCIPLE 9: Consumer Value & Privacy */}
            {selectedPrinciple === "sg-p9" && (
                <Card className="bg-white shadow-2xs">
                    <CardHeader className="flex items-center justify-between border-b border-outline-variant px-card-padding py-3 bg-surface-container-lowest">
                        <div className="flex items-center gap-2">
                            <MaterialIcon name="security" size="sm" className="text-primary" />
                            <h3 className="font-sans text-sm font-bold text-primary">
                                Principle 9: Consumer Value, Data Privacy &amp; Cybersecurity
                            </h3>
                        </div>
                        <span className="font-mono text-[10px] text-on-surface-variant uppercase">Customer Protection</span>
                    </CardHeader>
                    <CardBody className="p-card-padding grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Data Privacy Complaints</label>
                            <Input
                                type="number"
                                value={formData.principle_9_consumer_value.data_privacy_complaints_count}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_9_consumer_value: {
                                            ...prev.principle_9_consumer_value,
                                            data_privacy_complaints_count: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Cyber Security Incidents</label>
                            <Input
                                type="number"
                                value={formData.principle_9_consumer_value.cyber_security_incidents_count}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_9_consumer_value: {
                                            ...prev.principle_9_consumer_value,
                                            cyber_security_incidents_count: Number(e.target.value) || 0,
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-on-surface">Customer Satisfaction Score (0–100)</label>
                            <Input
                                type="number"
                                value={formData.principle_9_consumer_value.customer_satisfaction_survey_score ?? ""}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_9_consumer_value: {
                                            ...prev.principle_9_consumer_value,
                                            customer_satisfaction_survey_score:
                                                e.target.value === "" ? null : Number(e.target.value),
                                        },
                                    }))
                                }
                                className="text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1 flex items-center justify-between rounded-lg border border-outline-variant p-3 mt-2 sm:col-span-3">
                            <div>
                                <p className="text-xs font-semibold text-primary">Cybersecurity &amp; Data Privacy Policy</p>
                                <p className="text-[11px] text-on-surface-variant">Formal ISO 27001 / DPDP Act compliant cybersecurity policy documented</p>
                            </div>
                            <input
                                type="checkbox"
                                checked={formData.principle_9_consumer_value.cyber_security_policy_in_place}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        principle_9_consumer_value: {
                                            ...prev.principle_9_consumer_value,
                                            cyber_security_policy_in_place: e.target.checked,
                                        },
                                    }))
                                }
                                className="h-4 w-4 rounded text-primary focus:ring-primary cursor-pointer"
                            />
                        </div>
                    </CardBody>
                </Card>
            )}
            </fieldset>

            {/* Supporting Documents Uploader for the Active Principle (P1-P5, P7-P9) */}
            <BrsrPrincipleDocumentsUploader
                value={activeDocuments}
                onChange={handlePrincipleDocumentsChange}
                folder={activeDocMeta.folder}
                readOnly={readOnly}
                readOnlyReason={readOnlyReason}
                title={activeDocMeta.title}
                hasUnsavedChanges={unsavedByField[activeDocMeta.field]}
            />
        </div>
    );
}

