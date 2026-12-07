"use client";

import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { useCbamProductionRoutes } from "@/lib/cbam/hooks";
import type {
    CBAMBoundaryMode,
    CBAMCategorySummary,
    CBAMCountryOption,
    CBAMInstallationGood,
    CBAMProductionProcess,
    CBAMPurchasedPrecursor,
} from "@/lib/cbam/types";
import {
    CBAM_MAX_BUBBLE_PRECURSORS,
    CBAM_MAX_GOOD_ROUTES,
    CBAM_MAX_PRECURSOR_ROUTES,
    formatCbamSectorLabel,
    getEligibleBubblePrecursors,
} from "@/lib/cbam/validation";

interface RouteMultiSelectProps {
    categoryId: string;
    selectedRoutes: string[];
    maxRoutes: number;
    readOnly?: boolean;
    onChange: (routes: string[]) => void;
}

function RouteMultiSelect({
    categoryId,
    selectedRoutes,
    maxRoutes,
    readOnly = false,
    onChange,
}: RouteMultiSelectProps) {
    const { data: routes = [], isLoading } = useCbamProductionRoutes(categoryId);

    function toggleRoute(route: string) {
        if (readOnly) return;
        const exists = selectedRoutes.includes(route);
        if (exists) {
            onChange(selectedRoutes.filter((r) => r !== route));
            return;
        }
        if (selectedRoutes.length >= maxRoutes) return;
        onChange([...selectedRoutes, route]);
    }

    if (!categoryId) {
        return (
            <span className="text-[11px] text-slate-400 italic block pt-1.5">
                Select a category to view production routes
            </span>
        );
    }

    if (isLoading) {
        return (
            <span className="text-[11px] text-slate-400 italic block pt-1.5">
                Loading production routes...
            </span>
        );
    }

    if (routes.length === 0) {
        return (
            <span className="text-[11px] text-slate-400 italic block pt-1.5">
                No production routes defined for this category
            </span>
        );
    }

    return (
        <div className="space-y-1.5">
            <div className="flex flex-wrap gap-1.5 pt-0.5">
                {routes.map((route) => {
                    const selected = selectedRoutes.includes(route);
                    const limitReached = !selected && selectedRoutes.length >= maxRoutes;
                    return (
                        <button
                            type="button"
                            key={route}
                            disabled={readOnly || limitReached}
                            onClick={() => toggleRoute(route)}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                                selected
                                    ? "bg-emerald-100 text-emerald-900 border-emerald-300 font-semibold"
                                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                            }`}>
                            {selected && "✓ "}
                            {route}
                        </button>
                    );
                })}
            </div>
            <p className="text-[10px] text-slate-400 tabular-nums">
                {selectedRoutes.length} / {maxRoutes} routes selected
            </p>
        </div>
    );
}

// ==========================================
// GOOD SLOT ROW (G1..G10)
// ==========================================

export function GoodSlotRow({
    index,
    good,
    categories,
    readOnly = false,
    error,
    onUpdate,
    onRemove,
}: {
    index: number;
    good: CBAMInstallationGood;
    categories: CBAMCategorySummary[];
    readOnly?: boolean;
    error?: string;
    onUpdate: (updates: Partial<CBAMInstallationGood>) => void;
    onRemove: () => void;
}) {
    const selectedCategory = categories.find((c) => c.id === good.category_id);

    return (
        <div id={`form-field-good_${index}`} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3 font-sans text-xs">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-bold tabular-nums">
                        G{index + 1}
                    </span>
                    <span className="font-bold text-slate-900">Good Slot #{index + 1}</span>
                    {selectedCategory && (
                        <span className="rounded bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                            {selectedCategory.direct_emissions_applicable &&
                            selectedCategory.indirect_emissions_applicable
                                ? "Direct + Indirect Applicable"
                                : selectedCategory.direct_emissions_applicable
                                  ? "Direct Applicable"
                                  : "Indirect Applicable"}
                        </span>
                    )}
                </div>

                {!readOnly && (
                    <button
                        type="button"
                        onClick={onRemove}
                        className="text-rose-600 hover:text-rose-800 text-xs font-semibold cursor-pointer">
                        Remove
                    </button>
                )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500">
                        Aggregated Category <span className="text-rose-500">*</span>
                    </label>
                    <select
                        value={good.category_id}
                        disabled={readOnly}
                        onChange={(e) =>
                            onUpdate({ category_id: e.target.value, production_routes: [] })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100">
                        <option value="">Select Category</option>
                        {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name} ({formatCbamSectorLabel(c.sector)})
                            </option>
                        ))}
                    </select>
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500">
                        Production Routes (up to {CBAM_MAX_GOOD_ROUTES})
                    </label>
                    <RouteMultiSelect
                        categoryId={good.category_id}
                        selectedRoutes={good.production_routes || []}
                        maxRoutes={CBAM_MAX_GOOD_ROUTES}
                        readOnly={readOnly}
                        onChange={(routes) => onUpdate({ production_routes: routes })}
                    />
                </div>
            </div>

            {error && <p className="text-[11px] text-rose-600 font-medium">{error}</p>}
        </div>
    );
}

// ==========================================
// PRODUCTION PROCESS ROW (P1..P10)
// ==========================================

export function ProcessRow({
    index,
    process,
    goods,
    categories,
    readOnly = false,
    error,
    onUpdate,
    onRemove,
}: {
    index: number;
    process: CBAMProductionProcess;
    goods: CBAMInstallationGood[];
    categories: CBAMCategorySummary[];
    readOnly?: boolean;
    error?: string;
    onUpdate: (updates: Partial<CBAMProductionProcess>) => void;
    onRemove: () => void;
}) {
    const goodCategoryIds = new Set(goods.map((g) => g.category_id).filter(Boolean));
    const targetCategories =
        goodCategoryIds.size > 0
            ? categories.filter((c) => goodCategoryIds.has(c.id))
            : [];

    const selectedTarget = categories.find((c) => c.id === process.target_category_id);
    const eligiblePrecursors = getEligibleBubblePrecursors(selectedTarget, goods, categories);
    const currentBoundary: CBAMBoundaryMode = process.boundary_mode || "DIRECT";

    function togglePrecursor(catId: string) {
        if (readOnly || currentBoundary !== "BUBBLE") return;
        const current = process.included_precursor_ids || [];
        if (current.includes(catId)) {
            onUpdate({ included_precursor_ids: current.filter((id) => id !== catId) });
            return;
        }
        if (current.length >= CBAM_MAX_BUBBLE_PRECURSORS) return;
        onUpdate({ included_precursor_ids: [...current, catId] });
    }

    function handleTargetChange(newCategoryId: string) {
        const nextTarget = categories.find((c) => c.id === newCategoryId);
        const nextEligibleIds = new Set(
            getEligibleBubblePrecursors(nextTarget, goods, categories).map((c) => c.id),
        );
        const pruned = (process.included_precursor_ids || []).filter((id) =>
            nextEligibleIds.has(id),
        );
        onUpdate({
            target_category_id: newCategoryId,
            included_precursor_ids: currentBoundary === "DIRECT" ? [] : pruned,
        });
    }

    function handleBoundaryChange(nextMode: CBAMBoundaryMode) {
        onUpdate({
            boundary_mode: nextMode,
            included_precursor_ids: nextMode === "DIRECT" ? [] : process.included_precursor_ids || [],
        });
    }

    return (
        <div id={`form-field-process_${index}`} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3 font-sans text-xs">
            <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-100 text-blue-800 text-[11px] font-bold tabular-nums">
                        {process.process_id || `P${index + 1}`}
                    </span>
                    Process #{index + 1}
                </span>

                {!readOnly && (
                    <button
                        type="button"
                        onClick={onRemove}
                        className="text-rose-600 hover:text-rose-800 text-xs font-semibold cursor-pointer">
                        Remove
                    </button>
                )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-start">
                <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                        Process ID <span className="text-rose-500">*</span>
                    </label>
                    <select
                        value={process.process_id}
                        disabled={readOnly}
                        onChange={(e) => onUpdate({ process_id: e.target.value })}
                        className="w-full h-[34px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-mono text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100">
                        {Array.from({ length: 10 }, (_, idx) => `P${idx + 1}`).map((pid) => (
                            <option key={pid} value={pid}>
                                {pid}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500">
                        Process Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                        type="text"
                        value={process.name}
                        disabled={readOnly}
                        onChange={(e) => onUpdate({ name: e.target.value })}
                        placeholder="e.g. EAF Steelmaking"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                    />
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500">
                        Target Category (from Goods) <span className="text-rose-500">*</span>
                    </label>
                    <select
                        value={process.target_category_id}
                        disabled={readOnly || targetCategories.length === 0}
                        onChange={(e) => handleTargetChange(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100">
                        <option value="">
                            {targetCategories.length === 0
                                ? "Add a Good in Section 3 first"
                                : "Select Target Category"}
                        </option>
                        {targetCategories.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name} ({formatCbamSectorLabel(c.sector)})
                            </option>
                        ))}
                    </select>
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500">
                        Boundary Mode <span className="text-rose-500">*</span>
                    </label>
                    <select
                        value={currentBoundary}
                        disabled={readOnly}
                        onChange={(e) => handleBoundaryChange(e.target.value as CBAMBoundaryMode)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100">
                        <option value="DIRECT">DIRECT (Direct production only)</option>
                        <option value="BUBBLE">BUBBLE (Includes in-house precursors)</option>
                    </select>
                </div>
            </div>

            {currentBoundary === "BUBBLE" && (
                <div className="rounded-lg border border-purple-200/80 bg-purple-50/40 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-purple-900 flex items-center gap-1.5">
                            <MaterialIcon name="account_tree" size="xs" />
                            <span>
                                Included In-House Precursors (1..{CBAM_MAX_BUBBLE_PRECURSORS} from Goods)
                            </span>
                        </span>
                        <span className="text-[10px] font-semibold text-purple-800 tabular-nums">
                            {process.included_precursor_ids?.length ?? 0} / {CBAM_MAX_BUBBLE_PRECURSORS} selected
                        </span>
                    </div>

                    {eligiblePrecursors.length === 0 ? (
                        <p className="text-[11px] text-amber-800">
                            {!process.target_category_id
                                ? "Select a Target Category first to view compatible in-house precursor goods."
                                : "No compatible precursor categories found in Section 3 Declared Goods (precursors cannot duplicate target category and must match EU CBAM precursor rules)."}
                        </p>
                    ) : (
                        <div className="flex flex-wrap gap-1.5">
                            {eligiblePrecursors.map((cat) => {
                                const checked = (process.included_precursor_ids || []).includes(
                                    cat.id,
                                );
                                const limitReached =
                                    !checked &&
                                    (process.included_precursor_ids?.length ?? 0) >=
                                        CBAM_MAX_BUBBLE_PRECURSORS;
                                return (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        disabled={readOnly || limitReached}
                                        onClick={() => togglePrecursor(cat.id)}
                                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                                            checked
                                                ? "bg-purple-700 text-white border-purple-700 font-semibold"
                                                : "bg-white text-slate-700 border-purple-200 hover:bg-purple-50"
                                        }`}>
                                        {checked && "✓ "}
                                        {cat.name}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {error && <p className="text-[11px] text-rose-600 font-medium">{error}</p>}
        </div>
    );
}

// ==========================================
// PURCHASED PRECURSOR ROW (PP1..PP20)
// ==========================================

export function PurchasedPrecursorRow({
    index,
    precursor,
    categories,
    countries,
    readOnly = false,
    error,
    onUpdate,
    onRemove,
}: {
    index: number;
    precursor: CBAMPurchasedPrecursor;
    categories: CBAMCategorySummary[];
    countries: CBAMCountryOption[];
    readOnly?: boolean;
    error?: string;
    onUpdate: (updates: Partial<CBAMPurchasedPrecursor>) => void;
    onRemove: () => void;
}) {
    return (
        <div id={`form-field-precursor_${index}`} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3 font-sans text-xs">
            <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                    <span className="flex h-6 px-2 items-center justify-center rounded-md bg-amber-100 text-amber-900 text-[11px] font-bold tabular-nums">
                        {precursor.precursor_id || `PP${index + 1}`}
                    </span>
                    Purchased Precursor #{index + 1}
                </span>

                {!readOnly && (
                    <button
                        type="button"
                        onClick={onRemove}
                        className="text-rose-600 hover:text-rose-800 text-xs font-semibold cursor-pointer">
                        Remove
                    </button>
                )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-start">
                <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                        Precursor ID <span className="text-rose-500">*</span>
                    </label>
                    <select
                        value={precursor.precursor_id}
                        disabled={readOnly}
                        onChange={(e) => onUpdate({ precursor_id: e.target.value })}
                        className="w-full h-[34px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-mono text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100">
                        {Array.from({ length: 20 }, (_, idx) => `PP${idx + 1}`).map((ppid) => (
                            <option key={ppid} value={ppid}>
                                {ppid}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500">
                        Precursor Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                        type="text"
                        value={precursor.name}
                        disabled={readOnly}
                        onChange={(e) => onUpdate({ name: e.target.value })}
                        placeholder="e.g. Imported Pig Iron"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                    />
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500">
                        Precursor Category <span className="text-rose-500">*</span>
                    </label>
                    <select
                        value={precursor.category_id}
                        disabled={readOnly}
                        onChange={(e) =>
                            onUpdate({ category_id: e.target.value, production_routes: [] })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100">
                        <option value="">Select Category</option>
                        {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name} ({formatCbamSectorLabel(c.sector)})
                            </option>
                        ))}
                    </select>
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500">
                        Country of Origin (ISO) <span className="text-rose-500">*</span>
                    </label>
                    <select
                        value={precursor.country_code}
                        disabled={readOnly}
                        onChange={(e) => onUpdate({ country_code: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100">
                        <option value="">Select Country</option>
                        {countries.map((c) => (
                            <option key={c.code} value={c.code}>
                                {c.name} ({c.code})
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-500">
                    Production Routes (up to {CBAM_MAX_PRECURSOR_ROUTES})
                </label>
                <RouteMultiSelect
                    categoryId={precursor.category_id}
                    selectedRoutes={precursor.production_routes || []}
                    maxRoutes={CBAM_MAX_PRECURSOR_ROUTES}
                    readOnly={readOnly}
                    onChange={(routes) => onUpdate({ production_routes: routes })}
                />
            </div>

            {error && <p className="text-[11px] text-rose-600 font-medium">{error}</p>}
        </div>
    );
}
