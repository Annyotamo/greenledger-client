import axios from "axios";
import { privateApi } from "@/lib/http/client";
import { uploadS3FileWithMetadata } from "@/lib/activity/api";
import {
    ApiRequestError,
    toApiRequestError,
    unwrapApiResponse,
    type APIResponseEnvelope,
} from "@/lib/utils/error";
import { normalizeSectionCData, normalizeStatutoryDisclosureData } from "./documents";
import {
    BRSR_EVIDENCE_TYPES,
    type BRSRConsolidatedDashboardData,
    type BRSRConsolidatedDashboardResponse,
    type BRSREvidenceType,
    type BRSREvidenceTypesData,
    type BRSREvidenceTypesResponse,
    type BRSRSectionAData,
    type BRSRSectionAResponse,
    type BRSRSectionBData,
    type BRSRSectionBResponse,
    type BRSRSectionCData,
    type BRSRSectionCResponse,
    type BRSRSectionCSaveInput,
    type BRSRStatutoryDisclosureData,
    type BRSRStatutoryDisclosureResponse,
    type BRSRStatutoryDisclosureSaveInput,
    type BRSRWaterDisclosureSaveInput,
    type BRSRWaterDisclosureData,
    type BRSRWaterDisclosureResponse,
    type BRSRWasteDisclosureSaveInput,
    type BRSRWasteDisclosureData,
    type BRSRWasteDisclosureResponse,
    type BRSRAirDisclosureSaveInput,
    type BRSRAirDisclosureData,
    type BRSRAirDisclosureResponse,
    type BrsrAirStackPresetsData,
    type BrsrAirStackPresetsResponse,
    type BrsrEnergyConsumptionData,
    type BrsrEnergyConsumptionResponse,
    type TenantS3UploadResponseData,
} from "./types";

/**
 * Unwraps GET endpoints where `data: null` is a valid 200 response (draft does not exist yet).
 */
async function unwrapNullableBrsrResponse<T>(
    request: Promise<{ data: APIResponseEnvelope<T | null> }>,
    fallbackMessage: string,
): Promise<T | null> {
    try {
        const response = await request;
        const envelope = response?.data;
        if (!envelope?.success) {
            throw new ApiRequestError(envelope?.message || envelope?.error?.detail || fallbackMessage, {
                statusCode: envelope?.status_code ?? null,
                errorCode: envelope?.error?.error_code ?? null,
                detail: envelope?.error?.detail ?? null,
                validation: envelope?.error?.validation ?? null,
            });
        }
        return envelope.data ?? null;
    } catch (err) {
        throw toApiRequestError(err, fallbackMessage);
    }
}

/**
 * Parses error JSON from failed Axios `responseType: "blob"` responses.
 */
async function handleBlobError(err: unknown, fallbackMessage: string): Promise<never> {
    if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
        try {
            const text = await err.response.data.text();
            const parsed = JSON.parse(text) as { message?: string; error?: { error_code?: string; detail?: string } };
            throw new ApiRequestError(parsed?.message || parsed?.error?.detail || fallbackMessage, {
                statusCode: err.response.status,
                errorCode: parsed?.error?.error_code ?? null,
                detail: parsed?.error?.detail ?? null,
            });
        } catch (parseErr) {
            if (parseErr instanceof ApiRequestError) throw parseErr;
        }
    }
    throw toApiRequestError(err, fallbackMessage);
}

// ==========================================
// SUPPORTING DOCUMENT EVIDENCE TYPES & S3 UPLOAD
// ==========================================

export async function getBrsrEvidenceTypes(): Promise<BRSREvidenceType[]> {
    const data = await unwrapApiResponse<BRSREvidenceTypesData>(
        privateApi.get<BRSREvidenceTypesResponse>("/tenant/brsr/evidence-types"),
        "Failed to load BRSR evidence types.",
    );
    return Array.isArray(data?.evidence_types) && data.evidence_types.length > 0
        ? data.evidence_types
        : [...BRSR_EVIDENCE_TYPES];
}

export async function uploadBrsrDocument(
    file: File,
    folder: string,
): Promise<TenantS3UploadResponseData> {
    return uploadS3FileWithMetadata(file, folder);
}

// ==========================================
// CONSOLIDATED DASHBOARD
// ==========================================

export async function getBrsrConsolidatedDashboard(
    reportingPeriodId: string,
): Promise<BRSRConsolidatedDashboardData | null> {
    if (!reportingPeriodId) return null;
    try {
        const response = await privateApi.get<BRSRConsolidatedDashboardResponse>(
            `/tenant/brsr/consolidated/dashboard?reporting_period_id=${encodeURIComponent(reportingPeriodId)}`,
        );
        return response.data?.data ?? null;
    } catch {
        return null;
    }
}

// ==========================================
// SECTION A: GENERAL DISCLOSURES
// ==========================================

export async function getBrsrSectionA(
    reportingPeriodId: string,
): Promise<BRSRSectionAData | null> {
    if (!reportingPeriodId) return null;
    return unwrapNullableBrsrResponse<BRSRSectionAData>(
        privateApi.get<BRSRSectionAResponse>(
            `/tenant/brsr/section-a?reporting_period_id=${encodeURIComponent(reportingPeriodId)}`,
        ),
        "Failed to load Section A disclosure.",
    );
}

export async function saveBrsrSectionA(
    payload: BRSRSectionAData,
): Promise<BRSRSectionAData> {
    return unwrapApiResponse<BRSRSectionAData>(
        privateApi.put<APIResponseEnvelope<BRSRSectionAData>>("/tenant/brsr/section-a", payload),
        "Failed to save Section A disclosure.",
    );
}

// ==========================================
// SECTION B: MANAGEMENT & PROCESS
// ==========================================

export async function getBrsrSectionB(
    reportingPeriodId: string,
): Promise<BRSRSectionBData | null> {
    if (!reportingPeriodId) return null;
    return unwrapNullableBrsrResponse<BRSRSectionBData>(
        privateApi.get<BRSRSectionBResponse>(
            `/tenant/brsr/section-b?reporting_period_id=${encodeURIComponent(reportingPeriodId)}`,
        ),
        "Failed to load Section B disclosure.",
    );
}

export async function saveBrsrSectionB(
    payload: BRSRSectionBData,
): Promise<BRSRSectionBData> {
    return unwrapApiResponse<BRSRSectionBData>(
        privateApi.put<APIResponseEnvelope<BRSRSectionBData>>("/tenant/brsr/section-b", payload),
        "Failed to save Section B disclosure.",
    );
}

// ==========================================
// SECTION C: SOCIAL & GOVERNANCE PRINCIPLES
// ==========================================

export async function getBrsrSectionC(
    reportingPeriodId: string,
): Promise<BRSRSectionCData | null> {
    if (!reportingPeriodId) return null;
    const data = await unwrapNullableBrsrResponse<BRSRSectionCData>(
        privateApi.get<BRSRSectionCResponse>(
            `/tenant/brsr/section-c?reporting_period_id=${encodeURIComponent(reportingPeriodId)}`,
        ),
        "Failed to load Section C disclosure.",
    );
    return data
        ? normalizeSectionCData(data, reportingPeriodId, data.financial_year_label || "FY 2024-25")
        : null;
}

export async function saveBrsrSectionC(
    payload: BRSRSectionCData | BRSRSectionCSaveInput,
): Promise<BRSRSectionCData> {
    const saved = await unwrapApiResponse<BRSRSectionCData>(
        privateApi.put<APIResponseEnvelope<BRSRSectionCData>>("/tenant/brsr/section-c", payload),
        "Failed to save Section C disclosures.",
    );
    return normalizeSectionCData(
        saved,
        payload.reporting_period_id,
        saved.financial_year_label || payload.financial_year_label || "FY 2024-25",
    );
}

// ==========================================
// PRINCIPLE 6: STATUTORY DISCLOSURES (PAT, ZLD, Sensitive Areas, EIA)
// ==========================================

export async function getBrsrStatutoryDisclosure(
    reportingPeriodId: string,
): Promise<BRSRStatutoryDisclosureData | null> {
    if (!reportingPeriodId) return null;
    const data = await unwrapNullableBrsrResponse<BRSRStatutoryDisclosureData>(
        privateApi.get<BRSRStatutoryDisclosureResponse>(
            `/tenant/brsr/statutory-disclosure?reporting_period_id=${encodeURIComponent(reportingPeriodId)}`,
        ),
        "Failed to load statutory disclosure.",
    );
    return data
        ? normalizeStatutoryDisclosureData(data, reportingPeriodId, data.financial_year_label || "FY 2024-25")
        : null;
}

export async function saveBrsrStatutoryDisclosure(
    payload: BRSRStatutoryDisclosureData | BRSRStatutoryDisclosureSaveInput,
): Promise<BRSRStatutoryDisclosureData> {
    const saved = await unwrapApiResponse<BRSRStatutoryDisclosureData>(
        privateApi.put<APIResponseEnvelope<BRSRStatutoryDisclosureData>>(
            "/tenant/brsr/statutory-disclosure",
            payload,
        ),
        "Failed to save statutory disclosures.",
    );
    return normalizeStatutoryDisclosureData(
        saved,
        payload.reporting_period_id,
        saved.financial_year_label || payload.financial_year_label || "FY 2024-25",
    );
}

// ==========================================
// PRINCIPLE 6: WATER DISCLOSURES & ZLD
// ==========================================

export async function getBrsrWaterDisclosure(
    reportingPeriodId: string,
): Promise<BRSRWaterDisclosureData | null> {
    if (!reportingPeriodId) return null;
    return unwrapNullableBrsrResponse<BRSRWaterDisclosureData>(
        privateApi.get<BRSRWaterDisclosureResponse>(
            `/tenant/brsr/water-disclosure?reporting_period_id=${encodeURIComponent(reportingPeriodId)}`,
        ),
        "Failed to load water disclosure data.",
    );
}

export async function saveBrsrWaterDisclosure(
    payload: BRSRWaterDisclosureSaveInput,
): Promise<BRSRWaterDisclosureData> {
    return unwrapApiResponse<BRSRWaterDisclosureData>(
        privateApi.put<APIResponseEnvelope<BRSRWaterDisclosureData>>(
            "/tenant/brsr/water-disclosure",
            payload,
        ),
        "Failed to save water disclosure data.",
    );
}

export async function postBrsrWaterDisclosure(
    payload: BRSRWaterDisclosureSaveInput,
): Promise<BRSRWaterDisclosureData> {
    return saveBrsrWaterDisclosure(payload);
}

export async function postBrsrWaterReport(
    payload: BRSRWaterDisclosureSaveInput,
): Promise<Blob> {
    const response = await privateApi.post(
        "/tenant/brsr/water-disclosure/report",
        payload,
        { responseType: "blob" },
    );
    return response.data as Blob;
}

// ==========================================
// PRINCIPLE 6: WASTE MANAGEMENT
// ==========================================

export async function getBrsrWasteDisclosure(
    reportingPeriodId: string,
): Promise<BRSRWasteDisclosureData | null> {
    if (!reportingPeriodId) return null;
    return unwrapNullableBrsrResponse<BRSRWasteDisclosureData>(
        privateApi.get<BRSRWasteDisclosureResponse>(
            `/tenant/brsr/waste-disclosure?reporting_period_id=${encodeURIComponent(reportingPeriodId)}`,
        ),
        "Failed to load waste disclosure data.",
    );
}

export async function saveBrsrWasteDisclosure(
    payload: BRSRWasteDisclosureSaveInput,
): Promise<BRSRWasteDisclosureData> {
    return unwrapApiResponse<BRSRWasteDisclosureData>(
        privateApi.put<APIResponseEnvelope<BRSRWasteDisclosureData>>(
            "/tenant/brsr/waste-disclosure",
            payload,
        ),
        "Failed to save waste disclosure data.",
    );
}

export async function postBrsrWasteDisclosure(
    payload: BRSRWasteDisclosureSaveInput,
): Promise<BRSRWasteDisclosureData> {
    return saveBrsrWasteDisclosure(payload);
}

export async function postBrsrWasteReport(
    payload: BRSRWasteDisclosureSaveInput,
): Promise<Blob> {
    try {
        const response = await privateApi.post(
            "/tenant/brsr/waste-disclosure-report/export",
            payload,
            { responseType: "blob" },
        );
        return response.data as Blob;
    } catch (err) {
        return handleBlobError(err, "Failed to export waste disclosure report.");
    }
}

// ==========================================
// PRINCIPLE 6: AIR STACK EMISSIONS
// ==========================================

export async function getBrsrAirDisclosure(
    reportingPeriodId: string,
): Promise<BRSRAirDisclosureData | null> {
    if (!reportingPeriodId) return null;
    return unwrapNullableBrsrResponse<BRSRAirDisclosureData>(
        privateApi.get<BRSRAirDisclosureResponse>(
            `/tenant/brsr/air-disclosure?reporting_period_id=${encodeURIComponent(reportingPeriodId)}`,
        ),
        "Failed to load air disclosure data.",
    );
}

export async function saveBrsrAirDisclosure(
    payload: BRSRAirDisclosureSaveInput,
): Promise<BRSRAirDisclosureData> {
    return unwrapApiResponse<BRSRAirDisclosureData>(
        privateApi.put<APIResponseEnvelope<BRSRAirDisclosureData>>(
            "/tenant/brsr/air-disclosure",
            payload,
        ),
        "Failed to save air disclosure data.",
    );
}

export async function postBrsrAirDisclosure(
    payload: BRSRAirDisclosureSaveInput,
): Promise<BRSRAirDisclosureData> {
    return saveBrsrAirDisclosure(payload);
}

export async function postBrsrAirReport(
    payload: BRSRAirDisclosureSaveInput,
): Promise<Blob> {
    const response = await privateApi.post(
        "/tenant/brsr/air/report",
        payload,
        { responseType: "blob" },
    );
    return response.data as Blob;
}

export async function getBrsrAirStackPresets(): Promise<BrsrAirStackPresetsData> {
    const response = await privateApi.get<BrsrAirStackPresetsResponse>(
        "/tenant/brsr/air/stack-presets",
    );
    if (!response.data?.success || !response.data?.data) {
        throw new Error(response.data?.message ?? "Failed to fetch stack presets.");
    }
    return response.data.data;
}

// ==========================================
// PRINCIPLE 6: ENERGY CONSUMPTION
// ==========================================

export type BrsrEnergyConsumptionPayload = {
    start_date: string;
    end_date: string;
    turnover_inr: number;
    ppp_conversion_factor?: number;
    physical_output?: number | null;
    physical_output_tonnes?: number | null;
    physical_output_unit?: string | null;
};

export async function getBrsrEnergyConsumption(
    payload: BrsrEnergyConsumptionPayload,
): Promise<BrsrEnergyConsumptionData> {
    const body = {
        ...payload,
        physical_output: payload.physical_output ?? payload.physical_output_tonnes ?? null,
        physical_output_tonnes: payload.physical_output_tonnes ?? payload.physical_output ?? null,
    };
    const response = await privateApi.post<BrsrEnergyConsumptionResponse>(
        "/tenant/brsr/energy-consumption",
        body,
    );
    if (!response.data?.success || !response.data?.data) {
        throw new Error(response.data?.message ?? "Failed to fetch energy consumption data.");
    }
    return response.data.data;
}

export async function getBrsrEnergyReport(
    payload: BrsrEnergyConsumptionPayload,
): Promise<Blob> {
    const body = {
        ...payload,
        physical_output: payload.physical_output ?? payload.physical_output_tonnes ?? null,
        physical_output_tonnes: payload.physical_output_tonnes ?? payload.physical_output ?? null,
    };
    const response = await privateApi.post(
        "/tenant/brsr/energy-consumption/report",
        body,
        { responseType: "blob" },
    );
    return response.data as Blob;
}

// ==========================================
// PDF GENERATION & EXPORTS
// ==========================================

export async function getBrsrFullReportPdf(
    reportingPeriodId: string,
    optionalParams?: {
        turnover_inr?: number | string | null;
        ppp_conversion_factor?: number;
        physical_output?: number;
        physical_output_unit?: string;
    },
): Promise<Blob> {
    try {
        if (optionalParams && Object.keys(optionalParams).length > 0) {
            const response = await privateApi.post(
                "/tenant/brsr/full-report/pdf",
                {
                    reporting_period_id: reportingPeriodId,
                    ...optionalParams,
                },
                { responseType: "blob" },
            );
            return response.data as Blob;
        }

        const response = await privateApi.get(
            `/tenant/brsr/full-report/pdf?reporting_period_id=${encodeURIComponent(reportingPeriodId)}`,
            { responseType: "blob" },
        );
        return response.data as Blob;
    } catch (err) {
        return handleBlobError(err, "Failed to generate Master BRSR PDF report.");
    }
}

export async function getBrsrPrinciple6Pdf(
    reportingPeriodId: string,
    optionalParams?: {
        turnover_inr?: number | string | null;
    },
): Promise<Blob> {
    try {
        if (optionalParams && Object.keys(optionalParams).length > 0) {
            const response = await privateApi.post(
                "/tenant/brsr/principle-6/pdf",
                {
                    reporting_period_id: reportingPeriodId,
                    ...optionalParams,
                },
                { responseType: "blob" },
            );
            return response.data as Blob;
        }

        const response = await privateApi.get(
            `/tenant/brsr/principle-6/pdf?reporting_period_id=${encodeURIComponent(reportingPeriodId)}`,
            { responseType: "blob" },
        );
        return response.data as Blob;
    } catch (err) {
        return handleBlobError(err, "Failed to generate Principle 6 PDF report.");
    }
}
