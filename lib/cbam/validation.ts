import { ApiRequestError, getErrorMessage } from "@/lib/utils/error";
import type {
    CBAMActivityUnit,
    CBAMBoundaryMode,
    CBAMCategorySummary,
    CBAMEmissionFactorUnit,
    CBAMInstallationGood,
    CBAMProductionProcess,
    CBAMPurchasedPrecursor,
    CBAMSourceStreamCreate,
    CBAMSourceStreamResponse,
    CBAMSourceStreamUpdate,
    CBAMStreamMethod,
} from "./types";

// ==========================================
// CONSTRAINTS & PATTERNS
// ==========================================

export const CBAM_UNLOCODE_REGEX = /^[A-Z]{2}\s?[A-Z0-9]{3}$/;
export const CBAM_EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const CBAM_PROCESS_ID_REGEX = /^P([1-9]|10)$/;
export const CBAM_PRECURSOR_ID_REGEX = /^PP([1-9]|1[0-9]|20)$/;

export const CBAM_MAX_GOODS = 10;
export const CBAM_MAX_GOOD_ROUTES = 6;
export const CBAM_MAX_PROCESSES = 10;
export const CBAM_MAX_BUBBLE_PRECURSORS = 6;
export const CBAM_MAX_PURCHASED_PRECURSORS = 20;
export const CBAM_MAX_PRECURSOR_ROUTES = 5;
export const CBAM_MAX_SOURCE_STREAMS = 75;
export const CBAM_MAX_CEMS_SOURCES = 10;
export const CBAM_MAX_PRODUCTS = 100;

const SECTOR_DISPLAY_MAP: Record<string, string> = {
    iron_and_steel: "Iron & Steel",
    cement: "Cement",
    aluminium: "Aluminium",
    fertilisers: "Fertilisers",
    electricity: "Electricity",
    chemicals: "Chemicals",
    hydrogen: "Hydrogen",
};

// ==========================================
// DISPLAY & NORMALIZATION HELPERS
// ==========================================

export function formatCbamSectorLabel(sector?: string | null): string {
    if (!sector) return "CBAM Goods";
    const key = sector.trim().toLowerCase();
    if (SECTOR_DISPLAY_MAP[key]) return SECTOR_DISPLAY_MAP[key];
    return key
        .split(/[_\s-]+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
}

export function formatCbamBoundaryLabel(mode: CBAMBoundaryMode | string): string {
    return mode.toUpperCase() === "BUBBLE" ? "With Precursors (Bubble)" : "Direct Boundary";
}

export function normalizeActivityUnit(unit?: string | null): CBAMActivityUnit {
    if (!unit) return "t";
    const compact = unit.replace(/\s+/g, "");
    if (compact === "1000Nm3") return "1000Nm3";
    return "t";
}

export function formatActivityUnitLabel(unit?: string | null): string {
    return normalizeActivityUnit(unit) === "1000Nm3" ? "1000 Nm3" : "t";
}

export function emptyToNull(value?: string | null): string | null {
    if (value == null) return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
}

// ==========================================
// UNIT COMPATIBILITY MATRIX
// ==========================================

export function getAllowedEmissionFactorUnits(activityUnit: CBAMActivityUnit): CBAMEmissionFactorUnit[] {
    if (activityUnit === "1000Nm3") {
        return ["tCO2/TJ", "tCO2/1000Nm3"];
    }
    return ["tCO2/TJ", "tCO2/t"];
}

export function isCompatibleUnitPair(
    activityUnit: CBAMActivityUnit,
    efUnit: CBAMEmissionFactorUnit,
): boolean {
    return getAllowedEmissionFactorUnits(activityUnit).includes(efUnit);
}

export function getDefaultCompatibleEfUnit(
    activityUnit: CBAMActivityUnit,
    current?: CBAMEmissionFactorUnit | null,
): CBAMEmissionFactorUnit {
    if (current && isCompatibleUnitPair(activityUnit, current)) {
        return current;
    }
    return "tCO2/TJ";
}

// ==========================================
// SLOT & GRAPH HELPERS
// ==========================================

export function getUsedSlotMap(
    streams: CBAMSourceStreamResponse[],
    ignoreStreamId?: string | null,
): Map<number, CBAMSourceStreamResponse> {
    const map = new Map<number, CBAMSourceStreamResponse>();
    for (const stream of streams) {
        if (ignoreStreamId && stream.id === ignoreStreamId) continue;
        map.set(stream.slot_number, stream);
    }
    return map;
}

export function getAvailableSlots(
    streams: CBAMSourceStreamResponse[],
    ignoreStreamId?: string | null,
): number[] {
    const used = getUsedSlotMap(streams, ignoreStreamId);
    const available: number[] = [];
    for (let slot = 1; slot <= CBAM_MAX_SOURCE_STREAMS; slot += 1) {
        if (!used.has(slot)) {
            available.push(slot);
        }
    }
    return available;
}

export function getAvailableCemsSlots(
    sources: Array<{ id: string; slot_number: number }>,
    ignoreId?: string | null,
): number[] {
    const used = new Set<number>();
    for (const src of sources) {
        if (ignoreId && src.id === ignoreId) continue;
        used.add(src.slot_number);
    }
    const available: number[] = [];
    for (let slot = 1; slot <= CBAM_MAX_CEMS_SOURCES; slot += 1) {
        if (!used.has(slot)) available.push(slot);
    }
    return available;
}

export function getAvailableProductSlots(
    products: Array<{ id: string; slot_index: number }>,
    ignoreId?: string | null,
): number[] {
    const used = new Set<number>();
    for (const prod of products) {
        if (ignoreId && prod.id === ignoreId) continue;
        used.add(prod.slot_index);
    }
    const available: number[] = [];
    for (let slot = 1; slot <= CBAM_MAX_PRODUCTS; slot += 1) {
        if (!used.has(slot)) available.push(slot);
    }
    return available;
}

export function getNextProcessId(processes: CBAMProductionProcess[]): string | null {
    const used = new Set(processes.map((p) => p.process_id.toUpperCase()));
    for (let idx = 1; idx <= CBAM_MAX_PROCESSES; idx += 1) {
        const candidate = `P${idx}`;
        if (!used.has(candidate)) return candidate;
    }
    return null;
}

export function getNextPurchasedPrecursorId(precursors: CBAMPurchasedPrecursor[]): string | null {
    const used = new Set(precursors.map((p) => p.precursor_id.toUpperCase()));
    for (let idx = 1; idx <= CBAM_MAX_PURCHASED_PRECURSORS; idx += 1) {
        const candidate = `PP${idx}`;
        if (!used.has(candidate)) return candidate;
    }
    return null;
}

/**
 * Returns candidate in-house precursor categories eligible for a BUBBLE process:
 * MUST be present in installation.goods (excluding target_category_id)
 * AND listed in targetCategory.possible_precursor_ids when non-empty.
 */
export function getEligibleBubblePrecursors(
    targetCategory: CBAMCategorySummary | undefined,
    goods: CBAMInstallationGood[],
    allCategories: CBAMCategorySummary[],
): CBAMCategorySummary[] {
    if (!targetCategory) return [];
    const goodCategoryIds = new Set(goods.map((g) => g.category_id).filter(Boolean));
    goodCategoryIds.delete(targetCategory.id);

    const allowedByTarget =
        targetCategory.possible_precursor_ids && targetCategory.possible_precursor_ids.length > 0
            ? new Set(targetCategory.possible_precursor_ids)
            : null;

    return allCategories.filter((cat) => {
        if (!goodCategoryIds.has(cat.id)) return false;
        if (allowedByTarget && !allowedByTarget.has(cat.id)) return false;
        return true;
    });
}

// ==========================================
// ERROR NORMALIZATION & FIELD MAPPING
// ==========================================

export interface ParsedCbamError {
    message: string;
    errorCode: string | null;
    statusCode: number | null;
    fieldErrors: Record<string, string>;
}

const VALIDATION_FIELD_ALIASES: Record<string, string> = {
    start_date: "start_date",
    end_date: "end_date",
    reporting_period_id: "reporting_period_id",
    installation_name_english: "installation_name_english",
    street_number: "street_number",
    post_code: "post_code",
    city: "city",
    country: "country",
    unlocode: "unlocode",
    latitude: "latitude",
    longitude: "longitude",
    authorized_rep_email: "authorized_rep_email",
    verifier_country: "verifier_country",
    verifier_rep_email: "verifier_rep_email",
    goods: "goods",
    processes: "processes",
    purchased_precursors: "purchased_precursors",
    slot_number: "slot_number",
    name: "name",
    method: "method",
    activity_data: "activity_data",
    activity_unit: "activity_unit",
    biomass_fraction: "biomass_fraction",
    ipcc_fuel_id: "ipcc_fuel_id",
    ncv: "ncv",
    emission_factor: "emission_factor",
    emission_factor_unit: "emission_factor_unit",
    oxidation_factor: "oxidation_factor",
    carbon_content: "carbon_content",
};

function stripPydanticPrefix(msg: string): string {
    return msg.replace(/^Value error,\s*/i, "").trim();
}

export function parseCbamApiError(
    err: unknown,
    fallbackMessage = "CBAM request failed. Please verify inputs and try again.",
): ParsedCbamError {
    if (err instanceof ApiRequestError) {
        const fieldErrors: Record<string, string> = {};
        if (err.validation && err.validation.length > 0) {
            for (const item of err.validation) {
                const parts = item.location_parts?.map((p) => String(p)) ?? [];
                const cleanParts = parts[0] === "body" ? parts.slice(1) : parts;
                const matchedField = cleanParts.find((part) => VALIDATION_FIELD_ALIASES[part]);
                const rawKey = matchedField || cleanParts[cleanParts.length - 1] || item.location;
                const cleanMsg = stripPydanticPrefix(item.message);
                if (rawKey && !fieldErrors[rawKey]) {
                    fieldErrors[rawKey] = cleanMsg;
                }
            }
        }

        const firstFieldMsg = Object.values(fieldErrors)[0];
        const baseMsg =
            err.detail && err.detail !== "Invalid request payload"
                ? stripPydanticPrefix(err.detail)
                : stripPydanticPrefix(err.message || fallbackMessage);

        return {
            message: firstFieldMsg && err.errorCode === "VALIDATION_ERROR" ? firstFieldMsg : baseMsg,
            errorCode: err.errorCode,
            statusCode: err.statusCode,
            fieldErrors,
        };
    }

    return {
        message: getErrorMessage(err, fallbackMessage),
        errorCode: null,
        statusCode: null,
        fieldErrors: {},
    };
}

// ==========================================
// SOURCE STREAM PAYLOAD BUILDERS (EDIT NULL RULE)
// ==========================================

export interface SourceStreamDraftValues {
    slot_number: number | null;
    method: CBAMStreamMethod;
    name: string;
    activity_data: number;
    activity_unit: CBAMActivityUnit;
    biomass_fraction: number;
    emission_input_mode: "ipcc" | "custom";
    ipcc_fuel_id: string | null;
    ncv: number | null;
    emission_factor: number | null;
    emission_factor_unit: CBAMEmissionFactorUnit | null;
    oxidation_factor: number;
    conversion_factor?: number | null;
    carbon_content: number | null;
}

export function buildSourceStreamCreatePayload(
    draft: SourceStreamDraftValues,
): CBAMSourceStreamCreate {
    const base: CBAMSourceStreamCreate = {
        slot_number: draft.slot_number ?? undefined,
        method: draft.method,
        name: draft.name.trim(),
        activity_data: draft.activity_data,
        activity_unit: draft.activity_unit,
        biomass_fraction: draft.biomass_fraction,
    };

    if (draft.method === "Combustion" || draft.method === "Process emissions") {
        base.oxidation_factor = draft.oxidation_factor;
        base.ncv = draft.ncv;
        if (draft.method === "Process emissions") {
            base.conversion_factor = draft.conversion_factor ?? 100;
        }
        if (draft.emission_input_mode === "ipcc") {
            base.ipcc_fuel_id = draft.ipcc_fuel_id;
            if (draft.emission_factor !== null) {
                base.emission_factor = draft.emission_factor;
                base.emission_factor_unit = draft.emission_factor_unit;
            }
        } else {
            base.ipcc_fuel_id = null;
            base.emission_factor = draft.emission_factor;
            base.emission_factor_unit = draft.emission_factor_unit;
        }
        return base;
    }

    // Mass Balance
    base.carbon_content = draft.carbon_content;
    base.ncv = draft.ncv;
    return base;
}

/**
 * Builds PUT /source-streams/{id} payload enforcing explicit null clearing so stale
 * IPCC-resolved NCV/EF/unit values stored on the DB row are never accidentally retained.
 */
export function buildSourceStreamUpdatePayload(
    initial: CBAMSourceStreamResponse,
    draft: SourceStreamDraftValues,
): CBAMSourceStreamUpdate {
    const payload: CBAMSourceStreamUpdate = {
        method: draft.method,
        name: draft.name.trim(),
        activity_data: draft.activity_data,
        activity_unit: draft.activity_unit,
        biomass_fraction: draft.biomass_fraction,
    };

    if (draft.slot_number !== null && draft.slot_number !== initial.slot_number) {
        payload.slot_number = draft.slot_number;
    }

    if (draft.method === "Combustion" || draft.method === "Process emissions") {
        payload.oxidation_factor = draft.oxidation_factor;
        payload.carbon_content = null;
        if (draft.method === "Process emissions") {
            payload.conversion_factor = draft.conversion_factor ?? 100;
        } else {
            payload.conversion_factor = null;
        }

        if (draft.emission_input_mode === "ipcc") {
            payload.ipcc_fuel_id = draft.ipcc_fuel_id;
            const changedFuel = draft.ipcc_fuel_id !== (initial.ipcc_fuel_id ?? null);
            const switchedFromCustom = initial.ipcc_fuel_id === null && Boolean(draft.ipcc_fuel_id);

            if (changedFuel || switchedFromCustom || draft.emission_factor === null) {
                payload.emission_factor = draft.emission_factor;
                payload.emission_factor_unit =
                    draft.emission_factor === null ? null : draft.emission_factor_unit;
            } else {
                payload.emission_factor = draft.emission_factor;
                payload.emission_factor_unit = draft.emission_factor_unit;
            }

            payload.ncv = draft.ncv;
        } else {
            // Custom EF mode: clear any prior IPCC fuel link
            payload.ipcc_fuel_id = null;
            payload.ncv = draft.ncv;
            payload.emission_factor = draft.emission_factor;
            payload.emission_factor_unit = draft.emission_factor_unit;
        }
        return payload;
    }

    // Mass Balance mode: clear combustion/process-only fields and pass optional ncv
    payload.ipcc_fuel_id = null;
    payload.emission_factor = null;
    payload.emission_factor_unit = null;
    payload.conversion_factor = null;
    payload.carbon_content = draft.carbon_content;
    payload.ncv = draft.ncv;
    return payload;
}
