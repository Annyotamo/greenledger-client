"use client";

import { useMemo, useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
    useCbamCategories,
    useCbamCnCodes,
    useCbamConstants,
    useCbamCurrencies,
} from "@/lib/cbam/hooks";
import type {
    CBAMInstallationResponse,
    CBAMProductDeclarationInput,
    CBAMProductDeclarationResponse,
    CBAMQualifyingParamField,
} from "@/lib/cbam/types";
import {
    CBAM_MAX_PRODUCTS,
    emptyToNull,
    getAvailableProductSlots,
    parseCbamApiError,
} from "@/lib/cbam/validation";

interface CBAMProductModalProps {
    isOpen: boolean;
    installation: CBAMInstallationResponse;
    products: CBAMProductDeclarationResponse[];
    productToEdit: CBAMProductDeclarationResponse | null;
    readOnly?: boolean;
    onClose: () => void;
    onSubmit: (payload: CBAMProductDeclarationInput) => Promise<void>;
    isSubmitting?: boolean;
}

export function CBAMProductModal({
    isOpen,
    installation,
    products,
    productToEdit,
    readOnly = false,
    onClose,
    onSubmit,
    isSubmitting = false,
}: CBAMProductModalProps) {
    return (
        <Modal
            isOpen={isOpen}
            onClose={isSubmitting ? () => {} : onClose}
            maxWidthClass="max-w-3xl"
            closeOnEscape={!isSubmitting}
            closeOnBackdrop={!isSubmitting}
            className="p-0 overflow-hidden">
            {isOpen && (
                <ProductModalContent
                    key={productToEdit?.id ?? "create"}
                    installation={installation}
                    products={products}
                    productToEdit={productToEdit}
                    readOnly={readOnly}
                    onClose={onClose}
                    onSubmit={onSubmit}
                    isSubmitting={isSubmitting}
                />
            )}
        </Modal>
    );
}

function ProductModalContent({
    installation,
    products,
    productToEdit,
    readOnly,
    onClose,
    onSubmit,
    isSubmitting,
}: Omit<CBAMProductModalProps, "isOpen">) {
    const isEdit = Boolean(productToEdit);
    const { data: categories = [] } = useCbamCategories();
    const { data: currencies = [] } = useCbamCurrencies();
    const { data: constants } = useCbamConstants();

    const configuredProcesses = installation.processes ?? [];
    const defaultProcessId =
        productToEdit?.process_id ?? configuredProcesses[0]?.process_id ?? "";

    const [slotSelection, setSlotSelection] = useState(
        productToEdit ? String(productToEdit.slot_index) : "auto",
    );
    const [processId, setProcessId] = useState(defaultProcessId);
    const [cnCodeId, setCnCodeId] = useState(productToEdit?.cn_code_id ?? "");
    const [cnSearch, setCnSearch] = useState("");
    const [productName, setProductName] = useState(productToEdit?.product_name ?? "");
    const [qualifyingParams, setQualifyingParams] = useState<Record<string, string>>(() => {
        const init: Record<string, string> = {};
        if (productToEdit?.qualifying_parameters) {
            for (const [k, v] of Object.entries(productToEdit.qualifying_parameters)) {
                if (v !== null && v !== undefined) init[k] = String(v);
            }
        }
        return init;
    });

    const [cpCurrency, setCpCurrency] = useState(productToEdit?.carbon_price_currency ?? "");
    const [cpCoveredShare, setCpCoveredShare] = useState(
        String(productToEdit?.carbon_price_covered_share_pct ?? 100),
    );
    const [cpPerTco2e, setCpPerTco2e] = useState(
        productToEdit?.carbon_price_per_tco2e !== null &&
            productToEdit?.carbon_price_per_tco2e !== undefined
            ? String(productToEdit.carbon_price_per_tco2e)
            : "",
    );
    const [cpRebate, setCpRebate] = useState(
        productToEdit?.carbon_price_rebate_per_tco2e !== null &&
            productToEdit?.carbon_price_rebate_per_tco2e !== undefined
            ? String(productToEdit.carbon_price_rebate_per_tco2e)
            : "",
    );
    const [cpDesc, setCpDesc] = useState(
        productToEdit?.carbon_price_instrument_description ?? "",
    );

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [submitError, setSubmitError] = useState<string | null>(null);

    const selectedProcess = configuredProcesses.find((p) => p.process_id === processId);
    const targetCategoryId = selectedProcess?.target_category_id ?? "";
    const targetCategory = categories.find((c) => c.id === targetCategoryId);
    const qualifyingSchema: CBAMQualifyingParamField[] =
        targetCategory?.qualifying_parameters_schema ?? [];

    // Fetch ONLY 8-digit customs-declarable CN codes for the selected process's target category
    const { data: cnCodes = [], isLoading: loadingCn } = useCbamCnCodes({
        category_id: targetCategoryId || undefined,
        search: cnSearch || undefined,
        only_customs_declarable: true,
        limit: 500,
    });

    const availableSlots = useMemo(
        () => getAvailableProductSlots(products, productToEdit?.id),
        [products, productToEdit?.id],
    );
    const nextAutoSlot = availableSlots[0] ?? null;

    function handleProcessChange(nextProcessId: string) {
        setProcessId(nextProcessId);
        setCnCodeId("");
        setQualifyingParams({});
    }

    function handleCnSelect(nextCnId: string) {
        setCnCodeId(nextCnId);
        const match = cnCodes.find((c) => c.id === nextCnId);
        if (match && !productName.trim()) {
            setProductName(match.product_name);
        }
    }

    function buildCleanQualifyingParams(): {
        values: Record<string, unknown>;
        paramErrors: Record<string, string>;
    } {
        const values: Record<string, unknown> = {};
        const paramErrors: Record<string, string> = {};

        for (const field of qualifyingSchema) {
            const raw = (qualifyingParams[field.key] ?? "").trim();
            if (!raw) continue;

            if (field.type === "enum" || field.type === "string") {
                if (field.max_length && raw.length > field.max_length) {
                    paramErrors[field.key] = `Must be at most ${field.max_length} characters.`;
                } else {
                    values[field.key] = raw;
                }
            } else {
                const num = Number(raw);
                if (!Number.isFinite(num)) {
                    paramErrors[field.key] = `${field.label} must be a valid number.`;
                } else if (field.min !== null && field.min !== undefined && num < field.min) {
                    paramErrors[field.key] = `${field.label} must be >= ${field.min}.`;
                } else if (field.max !== null && field.max !== undefined && num > field.max) {
                    paramErrors[field.key] = `${field.label} must be <= ${field.max}.`;
                } else {
                    values[field.key] = num;
                }
            }
        }
        return { values, paramErrors };
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (readOnly) return;
        setSubmitError(null);
        const nextErrors: Record<string, string> = {};

        if (!processId) nextErrors.process_id = "Select a configured production process.";
        if (!cnCodeId) nextErrors.cn_code_id = "Select an 8-digit customs-declarable CN code.";
        if (!productName.trim()) nextErrors.product_name = "Product name is required.";
        if (!isEdit && slotSelection === "auto" && nextAutoSlot === null) {
            nextErrors.slot_index = `All ${CBAM_MAX_PRODUCTS} product slots are occupied.`;
        }

        const { values, paramErrors } = buildCleanQualifyingParams();
        Object.assign(nextErrors, paramErrors);

        const shareNum = Number(cpCoveredShare || "100");
        if (!Number.isFinite(shareNum) || shareNum < 0 || shareNum > 100) {
            nextErrors.carbon_price_covered_share_pct = "Covered share must be 0..100%.";
        }

        setErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return;

        const payload: CBAMProductDeclarationInput = {
            slot_index: slotSelection === "auto" ? undefined : Number(slotSelection),
            process_id: processId,
            cn_code_id: cnCodeId,
            product_name: productName.trim(),
            qualifying_parameters: values,
            carbon_price_currency: cpCurrency || null,
            carbon_price_covered_share_pct: shareNum,
            carbon_price_per_tco2e: cpPerTco2e.trim() ? Number(cpPerTco2e) : null,
            carbon_price_rebate_per_tco2e: cpRebate.trim() ? Number(cpRebate) : null,
            carbon_price_instrument_description: emptyToNull(cpDesc),
        };

        try {
            await onSubmit(payload);
        } catch (err) {
            const parsed = parseCbamApiError(err, "Failed to save CBAM product declaration.");
            setSubmitError(parsed.message);
            if (Object.keys(parsed.fieldErrors).length > 0) {
                setErrors((prev) => ({ ...prev, ...parsed.fieldErrors }));
            }
        }
    }

    return (
        <div className="flex max-h-[90vh] flex-col font-sans">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/70">
                <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                        <MaterialIcon name="inventory_2" size="sm" />
                    </div>
                    <div>
                        <h3 className="font-display text-base font-bold text-slate-900">
                            {readOnly
                                ? `Inspect Declared Product (Slot #${productToEdit?.slot_index})`
                                : isEdit
                                  ? `Edit Declared Product (Slot #${productToEdit?.slot_index})`
                                  : "Declare Customs Product (Summary_Products)"}
                        </h3>
                        <p className="text-xs text-slate-500">
                            Map production process to 8-digit customs CN code &amp; Iron &amp; Steel qualifying parameters.
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close product modal"
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer">
                    <MaterialIcon name="close" size="sm" />
                </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
                {submitError && (
                    <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-error/40 bg-error-container/80 px-4 py-3 text-xs text-on-error-container">
                        <MaterialIcon name="error" size="sm" className="shrink-0 mt-0.5" />
                        <span>{submitError}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2 space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                            Production Process <span className="text-rose-500">*</span>
                        </label>
                        <select
                            disabled={readOnly}
                            value={processId}
                            onChange={(e) => handleProcessChange(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100">
                            <option value="">Select configured process...</option>
                            {configuredProcesses.map((p) => (
                                <option key={p.process_id} value={p.process_id}>
                                    {p.process_id} — {p.name} ({p.target_category_name || "Category"})
                                </option>
                            ))}
                        </select>
                        {errors.process_id && (
                            <p className="text-[11px] text-rose-600">{errors.process_id}</p>
                        )}
                    </div>

                    <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                            Slot (1..{CBAM_MAX_PRODUCTS})
                        </label>
                        <select
                            disabled={readOnly}
                            value={slotSelection}
                            onChange={(e) => setSlotSelection(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono disabled:bg-slate-100">
                            {!isEdit && (
                                <option value="auto">
                                    {nextAutoSlot !== null
                                        ? `Auto (Next: #${nextAutoSlot})`
                                        : "Full (100/100)"}
                                </option>
                            )}
                            {productToEdit && (
                                <option value={String(productToEdit.slot_index)}>
                                    Slot #{productToEdit.slot_index} (Current)
                                </option>
                            )}
                            {availableSlots
                                .filter((s) => s !== productToEdit?.slot_index)
                                .map((s) => (
                                    <option key={s} value={String(s)}>
                                        Slot #{s}
                                    </option>
                                ))}
                        </select>
                    </div>
                </div>

                {/* 8-Digit Customs Declarable CN Picker */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-[11px] font-bold text-slate-700 uppercase">
                            8-Digit Customs CN Code ({targetCategory?.name ?? "Category"}) <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            disabled={readOnly || !targetCategoryId}
                            value={cnSearch}
                            onChange={(e) => setCnSearch(e.target.value)}
                            placeholder="Filter CN code or product..."
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs w-56 disabled:bg-slate-100"
                        />
                    </div>
                    <select
                        disabled={readOnly || !targetCategoryId || loadingCn}
                        value={cnCodeId}
                        onChange={(e) => handleCnSelect(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100">
                        <option value="">
                            {loadingCn
                                ? "Loading 8-digit customs CN codes..."
                                : `Select 8-digit CN code (${cnCodes.length} available)...`}
                        </option>
                        {cnCodes.map((cn) => (
                            <option key={cn.id} value={cn.id}>
                                {cn.cn_code} — {cn.product_name} ({cn.specification})
                            </option>
                        ))}
                    </select>
                    {errors.cn_code_id && (
                        <p className="text-[11px] text-rose-600">{errors.cn_code_id}</p>
                    )}

                    <div className="space-y-1 pt-1">
                        <label className="block text-[11px] font-semibold text-slate-500 uppercase">
                            Declared Product Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            disabled={readOnly}
                            value={productName}
                            onChange={(e) => setProductName(e.target.value)}
                            placeholder="e.g. Hot-rolled non-alloy steel coils"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100"
                        />
                        {errors.product_name && (
                            <p className="text-[11px] text-rose-600">{errors.product_name}</p>
                        )}
                    </div>
                </div>

                {/* Metadata-Driven Qualifying Parameters */}
                {qualifyingSchema.length > 0 && (
                    <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                        <span className="block text-[11px] font-bold text-emerald-950 uppercase">
                            Iron &amp; Steel Qualifying Parameters ({targetCategory?.name})
                        </span>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 items-start">
                            {qualifyingSchema.map((field) => {
                                const val = qualifyingParams[field.key] ?? "";
                                const options =
                                    field.options ??
                                    (field.key === "reducing_agent"
                                        ? constants?.reducing_agent_options ?? []
                                        : []);
                                return (
                                    <div key={field.key} className="space-y-1.5">
                                        <label className="min-h-[2rem] flex items-end text-[11px] font-semibold text-slate-600 leading-tight">
                                            <span>
                                                {field.label} {field.unit ? `(${field.unit})` : ""}
                                            </span>
                                        </label>
                                        {field.type === "enum" ? (
                                            <select
                                                disabled={readOnly}
                                                value={val}
                                                onChange={(e) =>
                                                    setQualifyingParams((prev) => ({
                                                        ...prev,
                                                        [field.key]: e.target.value,
                                                    }))
                                                }
                                                className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs disabled:bg-slate-100">
                                                <option value="">Optional...</option>
                                                {options.map((opt) => (
                                                    <option key={opt} value={opt}>
                                                        {opt}
                                                    </option>
                                                ))}
                                            </select>
                                        ) : (
                                            <input
                                                type={field.type === "string" ? "text" : "number"}
                                                step="any"
                                                min={field.min ?? undefined}
                                                max={field.max ?? undefined}
                                                maxLength={field.max_length ?? undefined}
                                                disabled={readOnly}
                                                value={val}
                                                onChange={(e) =>
                                                    setQualifyingParams((prev) => ({
                                                        ...prev,
                                                        [field.key]: e.target.value,
                                                    }))
                                                }
                                                className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs tabular-nums disabled:bg-slate-100"
                                            />
                                        )}
                                        {errors[field.key] && (
                                            <p className="text-[10px] text-rose-600">
                                                {errors[field.key]}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Carbon Price & Rebate */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                    <span className="block text-[11px] font-bold text-slate-700 uppercase">
                        Carbon Price Due (Optional)
                    </span>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-start">
                        <div className="space-y-1">
                            <label className="block text-[10px] font-semibold text-slate-500 whitespace-nowrap">Currency (ISO 4217)</label>
                            <select
                                disabled={readOnly}
                                value={cpCurrency}
                                onChange={(e) => setCpCurrency(e.target.value)}
                                className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs disabled:bg-slate-100">
                                <option value="">None</option>
                                {currencies.map((c) => (
                                    <option key={c.code} value={c.code}>
                                        {c.code} — {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="block text-[10px] font-semibold text-slate-500 whitespace-nowrap">Covered Share (%)</label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                max="100"
                                disabled={readOnly}
                                value={cpCoveredShare}
                                onChange={(e) => setCpCoveredShare(e.target.value)}
                                className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs tabular-nums disabled:bg-slate-100"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="block text-[10px] font-semibold text-slate-500 whitespace-nowrap">Price / tCO₂e</label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                disabled={readOnly}
                                value={cpPerTco2e}
                                onChange={(e) => setCpPerTco2e(e.target.value)}
                                className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs tabular-nums disabled:bg-slate-100"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="block text-[10px] font-semibold text-slate-500 whitespace-nowrap">Rebate / tCO₂e</label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                disabled={readOnly}
                                value={cpRebate}
                                onChange={(e) => setCpRebate(e.target.value)}
                                className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs tabular-nums disabled:bg-slate-100"
                            />
                        </div>
                    </div>
                    <input
                        type="text"
                        maxLength={1000}
                        disabled={readOnly}
                        value={cpDesc}
                        onChange={(e) => setCpDesc(e.target.value)}
                        placeholder="Carbon price instrument description (optional, max 1000 chars)"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs disabled:bg-slate-100"
                    />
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
                                      ? "Update Product"
                                      : "Save Product"}
                            </span>
                        </Button>
                    )}
                </div>
            </form>
        </div>
    );
}
