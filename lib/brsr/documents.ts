import { ApiRequestError, getApiErrorCode, toApiRequestError } from "@/lib/utils/error";
import {
    BRSR_EVIDENCE_TYPES,
    type BRSRDocumentItem,
    type BRSRDocumentsInput,
    type BRSRDocumentsOutput,
    type BRSREvidenceType,
    type BRSRSectionCData,
    type BRSRStatutoryDisclosureData,
} from "./types";

export const BRSR_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const BRSR_MAX_DOCUMENTS_PER_SECTION = 50;
export const BRSR_MAX_URL_LENGTH = 2048;

export const BRSR_ALLOWED_FILE_ACCEPT = ".pdf,.png,.jpg,.jpeg,.xlsx,.xls";

export const BRSR_ALLOWED_EXTENSIONS = new Set([".pdf", ".png", ".jpg", ".jpeg", ".xlsx", ".xls"]);

export const BRSR_ALLOWED_MIME_TYPES = new Set([
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/jpg",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
]);

export type BrsrSectionCPrincipleField =
    | "principle_1_ethics"
    | "principle_2_products"
    | "principle_3_employees"
    | "principle_4_stakeholders"
    | "principle_5_human_rights"
    | "principle_7_policy"
    | "principle_8_inclusive_growth"
    | "principle_9_consumer_value";

export const BRSR_SECTION_C_DOCUMENT_FOLDERS: Record<BrsrSectionCPrincipleField, string> = {
    principle_1_ethics: "brsr/section-c/p1",
    principle_2_products: "brsr/section-c/p2",
    principle_3_employees: "brsr/section-c/p3",
    principle_4_stakeholders: "brsr/section-c/p4",
    principle_5_human_rights: "brsr/section-c/p5",
    principle_7_policy: "brsr/section-c/p7",
    principle_8_inclusive_growth: "brsr/section-c/p8",
    principle_9_consumer_value: "brsr/section-c/p9",
};

export const BRSR_STATUTORY_P6_FOLDER = "brsr/statutory-p6";

const RELATIVE_TENANT_FILE_REGEX = /^\/api\/v1\/tenant\/files\/(?:download|view)\/([^\s/?#]+)(?:\?[^\s#]*)?$/;

/**
 * Validates a file against backend S3 limits (<= 10 MB and allowed document/image/spreadsheet types).
 */
export function validateBrsrDocumentFile(file: File): { valid: boolean; error?: string } {
    if (!file) {
        return { valid: false, error: "No file selected." };
    }

    if (file.size > BRSR_MAX_FILE_SIZE_BYTES) {
        return {
            valid: false,
            error: `"${file.name}" exceeds the 10 MB upload limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
        };
    }

    const lowerName = file.name.toLowerCase();
    const dotIndex = lowerName.lastIndexOf(".");
    const ext = dotIndex >= 0 ? lowerName.slice(dotIndex) : "";
    const hasAllowedExtension = BRSR_ALLOWED_EXTENSIONS.has(ext);
    const hasAllowedMime = Boolean(file.type && BRSR_ALLOWED_MIME_TYPES.has(file.type));

    if (!hasAllowedExtension && !hasAllowedMime) {
        return {
            valid: false,
            error: `"${file.name}" is not a supported format. Allowed: PDF, PNG, JPG, JPEG, XLSX, XLS.`,
        };
    }

    return { valid: true };
}

/**
 * Validates a supporting document URL according to backend `BRSRDocumentUrlList` rules.
 */
export function validateBrsrDocumentUrl(rawUrl: string): {
    valid: boolean;
    normalized?: string;
    error?: string;
} {
    if (typeof rawUrl !== "string") {
        return { valid: false, error: "Document URL must be a string." };
    }

    const trimmed = rawUrl.trim();
    if (!trimmed) {
        return { valid: false, error: "Document URL cannot be blank." };
    }

    if (/\s/.test(trimmed)) {
        return {
            valid: false,
            error: "Document URL cannot contain spaces or whitespace characters.",
        };
    }

    if (trimmed.length > BRSR_MAX_URL_LENGTH) {
        return {
            valid: false,
            error: `Document URL exceeds maximum length of ${BRSR_MAX_URL_LENGTH} characters.`,
        };
    }

    if (RELATIVE_TENANT_FILE_REGEX.test(trimmed)) {
        return { valid: true, normalized: trimmed };
    }

    try {
        const parsed = new URL(trimmed);
        if ((parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.host) {
            return { valid: true, normalized: trimmed };
        }
    } catch {
        // Fall through to unified validation error
    }

    return {
        valid: false,
        error: "Invalid document URL. Provide a valid http(s) URL or a tenant file URL from S3 upload.",
    };
}

export const BRSR_DEFAULT_EVIDENCE_TYPE: BRSREvidenceType = "Other";

const BRSR_EVIDENCE_TYPE_LOOKUP = new Map<string, BRSREvidenceType>(
    BRSR_EVIDENCE_TYPES.map((label) => [label.toLowerCase(), label]),
);

/**
 * Resolves an evidence_type value into a canonical BRSREvidenceType, defaulting omitted/unknown
 * values to `"Other"`.
 */
export function normalizeBrsrEvidenceType(input?: string | null): BRSREvidenceType {
    if (typeof input !== "string") return BRSR_DEFAULT_EVIDENCE_TYPE;
    const trimmed = input.trim();
    if (!trimmed) return BRSR_DEFAULT_EVIDENCE_TYPE;
    return BRSR_EVIDENCE_TYPE_LOOKUP.get(trimmed.toLowerCase()) ?? BRSR_DEFAULT_EVIDENCE_TYPE;
}

/**
 * Checks whether an arbitrary string matches one of the canonical BRSR evidence types.
 */
export function isValidBrsrEvidenceType(input: unknown): input is BRSREvidenceType {
    return typeof input === "string" && BRSR_EVIDENCE_TYPE_LOOKUP.has(input.trim().toLowerCase());
}

/**
 * Normalizes single/array bare URLs or `{ url, evidence_type }` items into a deduplicated,
 * order-preserving `BRSRDocumentItem[]` capped at 50 entries and deduplicated by `(url, evidence_type)`.
 */
export function normalizeBrsrDocuments(input?: BRSRDocumentsInput): BRSRDocumentsOutput {
    if (!input) return [];

    const rawList: unknown[] = Array.isArray(input) ? input : [input];
    const seen = new Set<string>();
    const result: BRSRDocumentItem[] = [];

    for (const item of rawList) {
        let rawUrl: unknown;
        let rawType: string | null | undefined;

        if (typeof item === "string") {
            rawUrl = item;
            rawType = BRSR_DEFAULT_EVIDENCE_TYPE;
        } else if (item && typeof item === "object" && "url" in item) {
            rawUrl = (item as { url?: unknown }).url;
            const candidateType = (item as { evidence_type?: unknown }).evidence_type;
            rawType = typeof candidateType === "string" ? candidateType : null;
        } else {
            continue;
        }

        if (typeof rawUrl !== "string") continue;
        const url = rawUrl.trim();
        if (!url) continue;

        const evidenceType = normalizeBrsrEvidenceType(rawType);
        const dedupKey = `${url}\u0000${evidenceType}`;
        if (seen.has(dedupKey)) continue;

        seen.add(dedupKey);
        result.push({ url, evidence_type: evidenceType });
        if (result.length >= BRSR_MAX_DOCUMENTS_PER_SECTION) break;
    }

    return result;
}

/**
 * Compares two normalized BRSR document lists for equality across both `url` and `evidence_type`.
 */
export function areBrsrDocumentListsEqual(a: BRSRDocumentItem[], b: BRSRDocumentItem[]): boolean {
    if (a.length !== b.length) return false;
    return a.every(
        (item, idx) => item.url === b[idx]?.url && item.evidence_type === b[idx]?.evidence_type,
    );
}

/**
 * Derives an inline preview URL by swapping `/files/download/` -> `/files/view/` for tenant S3 URLs.
 */
export function getBrsrPreviewUrl(url: string): string {
    return url.replace("/api/v1/tenant/files/download/", "/api/v1/tenant/files/view/");
}

/**
 * Derives a download URL by swapping `/files/view/` -> `/files/download/` for tenant S3 URLs.
 */
export function getBrsrDownloadUrl(url: string): string {
    return url.replace("/api/v1/tenant/files/view/", "/api/v1/tenant/files/download/");
}

/**
 * Checks whether a URL points to the tenant S3 streaming endpoint.
 */
export function isTenantVaultUrl(url: string): boolean {
    return url.includes("/api/v1/tenant/files/download/") || url.includes("/api/v1/tenant/files/view/");
}

/**
 * Produces a concise human-readable label for an attached document URL.
 */
export function extractBrsrDocumentLabel(url: string, index: number): string {
    try {
        const fakeOrigin = url.startsWith("/") ? `https://placeholder.local${url}` : url;
        const parsed = new URL(fakeOrigin);
        const queryName = parsed.searchParams.get("filename");
        if (queryName) return queryName;

        const segments = parsed.pathname.split("/").filter(Boolean);
        const lastSegment = segments[segments.length - 1] || "";

        if (isTenantVaultUrl(url)) {
            const shortToken = lastSegment.length > 10 ? `${lastSegment.slice(0, 6)}…${lastSegment.slice(-4)}` : lastSegment;
            return `Uploaded Evidence #${index + 1} (${shortToken})`;
        }

        if (lastSegment && lastSegment.length <= 48) {
            return decodeURIComponent(lastSegment);
        }

        return parsed.hostname ? `${parsed.hostname} (Doc #${index + 1})` : `Supporting Document #${index + 1}`;
    } catch {
        return `Supporting Document #${index + 1}`;
    }
}

/**
 * Maps BRSR & S3 backend error codes into clear, actionable UI messages.
 */
export function formatBrsrApiError(err: unknown, fallback = "Failed to save BRSR disclosures."): string {
    const code = getApiErrorCode(err);
    const parsed = err instanceof ApiRequestError ? err : toApiRequestError(err, fallback);

    switch (code) {
        case "BRSR_PERIOD_LOCKED":
            return "This reporting period is locked or archived. Disclosures and documents cannot be modified.";
        case "AUTH_PERMISSION_DENIED":
            return "You do not have write permission for BRSR reporting. Ask an administrator to grant 'brsr: write'.";
        case "BRSR_REPORTING_PERIOD_NOT_FOUND":
            return "The selected reporting period could not be found for this organization.";
        case "FILE_TOO_LARGE":
            return "File size exceeds the 10 MB limit.";
        case "STORAGE_UPLOAD_FAILED":
            return "Storage service failed to upload the file. Please try again.";
        case "BAD_REQUEST":
            return parsed.detail || parsed.message || "Invalid file download/view request.";
        default:
            return parsed.message || fallback;
    }
}

function normalizeStringArray(value: unknown, fallback: string[]): string[] {
    if (Array.isArray(value)) {
        return value.map((v) => String(v).trim()).filter(Boolean);
    }
    if (typeof value === "string") {
        return value
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean);
    }
    return fallback;
}

/**
 * Creates a complete, defaults-merged Section C payload/state so full-record PUT upserts
 * never drop sibling principles, legacy missing fields, or `documents` arrays.
 */
export function normalizeSectionCData(
    raw: Partial<BRSRSectionCData> | null | undefined,
    reportingPeriodId: string,
    financialYearLabel: string,
): BRSRSectionCData {
    const p1 = raw?.principle_1_ethics;
    const p2 = raw?.principle_2_products;
    const p3 = raw?.principle_3_employees;
    const p4 = raw?.principle_4_stakeholders;
    const p5 = raw?.principle_5_human_rights;
    const p7 = raw?.principle_7_policy;
    const p8 = raw?.principle_8_inclusive_growth;
    const p9 = raw?.principle_9_consumer_value;

    const rawP4Vulnerable = p4?.vulnerable_groups_identified as unknown;
    const vulnerableIdentified =
        typeof rawP4Vulnerable === "boolean"
            ? rawP4Vulnerable
            : typeof rawP4Vulnerable === "string"
            ? rawP4Vulnerable.trim().length > 0
            : true;

    return {
        ...(raw?.id ? { id: raw.id } : {}),
        ...(raw?.tenant_id ? { tenant_id: raw.tenant_id } : {}),
        reporting_period_id: raw?.reporting_period_id || reportingPeriodId,
        financial_year_label: raw?.financial_year_label || financialYearLabel,
        principle_1_ethics: {
            fines_penalties_inr: p1?.fines_penalties_inr ?? 0,
            anti_corruption_cases_count: p1?.anti_corruption_cases_count ?? 0,
            conflict_of_interest_complaints_count: p1?.conflict_of_interest_complaints_count ?? 0,
            disciplinary_action_cases_count: p1?.disciplinary_action_cases_count ?? 0,
            anti_bribery_training_coverage_percent: p1?.anti_bribery_training_coverage_percent ?? 100,
            documents: normalizeBrsrDocuments(p1?.documents),
        },
        principle_2_products: {
            rd_capex_esg_percent: p2?.rd_capex_esg_percent ?? 0,
            lca_conducted_projects_count: p2?.lca_conducted_projects_count ?? 0,
            recycled_input_materials_percent: p2?.recycled_input_materials_percent ?? 0,
            epr_plan_implemented: p2?.epr_plan_implemented ?? true,
            sustainable_sourcing_percent: p2?.sustainable_sourcing_percent ?? 0,
            documents: normalizeBrsrDocuments(p2?.documents),
        },
        principle_3_employees: {
            health_and_safety_coverage_percent: p3?.health_and_safety_coverage_percent ?? 100,
            minimum_wages_compliant: p3?.minimum_wages_compliant ?? true,
            maternity_benefits_availed_count: p3?.maternity_benefits_availed_count ?? 0,
            paternity_benefits_availed_count: p3?.paternity_benefits_availed_count ?? 0,
            unionized_workforce_percent: p3?.unionized_workforce_percent ?? 0,
            median_safety_training_hours: p3?.median_safety_training_hours ?? 0,
            lost_time_injury_frequency_rate: p3?.lost_time_injury_frequency_rate ?? 0,
            documents: normalizeBrsrDocuments(p3?.documents),
        },
        principle_4_stakeholders: {
            consultation_channels: normalizeStringArray(p4?.consultation_channels, []),
            vulnerable_groups_identified: vulnerableIdentified,
            vulnerable_groups_engagement_summary: p4?.vulnerable_groups_engagement_summary ?? null,
            documents: normalizeBrsrDocuments(p4?.documents),
        },
        principle_5_human_rights: {
            employees_trained_on_human_rights_percent: p5?.employees_trained_on_human_rights_percent ?? 0,
            minimum_wages_paid_percent: p5?.minimum_wages_paid_percent ?? 100,
            discrimination_cases_count: p5?.discrimination_cases_count ?? 0,
            sexual_harassment_cases_count: p5?.sexual_harassment_cases_count ?? 0,
            child_labor_cases_count: p5?.child_labor_cases_count ?? 0,
            forced_labor_cases_count: p5?.forced_labor_cases_count ?? 0,
            documents: normalizeBrsrDocuments(p5?.documents),
        },
        principle_7_policy: {
            trade_association_memberships: normalizeStringArray(p7?.trade_association_memberships, []),
            anti_competitive_conduct_cases_count: p7?.anti_competitive_conduct_cases_count ?? 0,
            public_policy_advocacy_summary: p7?.public_policy_advocacy_summary ?? null,
            documents: normalizeBrsrDocuments(p7?.documents),
        },
        principle_8_inclusive_growth: {
            social_impact_assessments_count: p8?.social_impact_assessments_count ?? 0,
            resettlement_and_rehabilitation_cases_count: p8?.resettlement_and_rehabilitation_cases_count ?? 0,
            direct_csr_beneficiaries_count: p8?.direct_csr_beneficiaries_count ?? 0,
            preferential_procurement_msme_percent: p8?.preferential_procurement_msme_percent ?? 0,
            local_sourcing_percent: p8?.local_sourcing_percent ?? 0,
            documents: normalizeBrsrDocuments(p8?.documents),
        },
        principle_9_consumer_value: {
            data_privacy_complaints_count: p9?.data_privacy_complaints_count ?? 0,
            cyber_security_incidents_count: p9?.cyber_security_incidents_count ?? 0,
            product_recalls_count: p9?.product_recalls_count ?? 0,
            delivery_and_quality_complaints_count: p9?.delivery_and_quality_complaints_count ?? 0,
            customer_satisfaction_survey_score: p9?.customer_satisfaction_survey_score ?? null,
            cyber_security_policy_in_place: p9?.cyber_security_policy_in_place ?? true,
            documents: normalizeBrsrDocuments(p9?.documents),
        },
        status: raw?.status || "draft",
        verified_by: raw?.verified_by ?? null,
        verified_at: raw?.verified_at ?? null,
        ...(raw?.created_at ? { created_at: raw.created_at } : {}),
        ...(raw?.updated_at ? { updated_at: raw.updated_at } : {}),
    };
}

/**
 * Creates a complete, defaults-merged Principle 6 Statutory Disclosure payload/state
 * ensuring `documents` is always normalized to `string[]` and period switches reset cleanly.
 */
export function normalizeStatutoryDisclosureData(
    raw: Partial<BRSRStatutoryDisclosureData> | null | undefined,
    reportingPeriodId: string,
    financialYearLabel: string,
): BRSRStatutoryDisclosureData {
    return {
        ...(raw?.id ? { id: raw.id } : {}),
        ...(raw?.tenant_id ? { tenant_id: raw.tenant_id } : {}),
        reporting_period_id: raw?.reporting_period_id || reportingPeriodId,
        financial_year_label: raw?.financial_year_label || financialYearLabel,
        is_pat_designated_consumer: raw?.is_pat_designated_consumer ?? false,
        pat_targets_achieved: Boolean(raw?.pat_targets_achieved),
        pat_remedial_action: raw?.pat_remedial_action ?? "",
        has_zld_mechanism: raw?.has_zld_mechanism ?? false,
        zld_treatment_details: raw?.zld_treatment_details ?? "",
        has_ghg_reduction_projects: raw?.has_ghg_reduction_projects ?? false,
        ghg_reduction_details: Array.isArray(raw?.ghg_reduction_details) ? raw.ghg_reduction_details : [],
        waste_management_practices: raw?.waste_management_practices ?? "",
        has_operations_in_sensitive_areas: raw?.has_operations_in_sensitive_areas ?? false,
        sensitive_areas_details: Array.isArray(raw?.sensitive_areas_details) ? raw.sensitive_areas_details : [],
        eia_projects: Array.isArray(raw?.eia_projects) ? raw.eia_projects : [],
        is_compliant_environmental_laws: raw?.is_compliant_environmental_laws ?? true,
        non_compliance_details: Array.isArray(raw?.non_compliance_details) ? raw.non_compliance_details : [],
        has_water_stress_operations: raw?.has_water_stress_operations ?? false,
        water_stress_details: Array.isArray(raw?.water_stress_details) ? raw.water_stress_details : [],
        documents: normalizeBrsrDocuments(raw?.documents),
        status: raw?.status || "draft",
        verified_by: raw?.verified_by ?? null,
        verified_at: raw?.verified_at ?? null,
        ...(raw?.created_at ? { created_at: raw.created_at } : {}),
        ...(raw?.updated_at ? { updated_at: raw.updated_at } : {}),
    };
}
