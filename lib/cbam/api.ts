import axios from "axios";
import { privateApi } from "@/lib/http/client";
import {
    ApiRequestError,
    type APIResponseEnvelope,
    toApiRequestError,
    unwrapApiResponse,
} from "@/lib/utils/error";
import type {
    CBAMCalculatePreviewPayload,
    CBAMCalculatePreviewResponse,
    CBAMCarbonPricePreviewRequest,
    CBAMCarbonPricePreviewResponse,
    CBAMCategoryDetailResponse,
    CBAMCategorySummary,
    CBAMCEMSSourceInput,
    CBAMCEMSSourcePreviewResponse,
    CBAMCEMSSourceResponse,
    CBAMCEMSSourceUpdate,
    CBAMCHPUnitInput,
    CBAMCHPUnitResponse,
    CBAMCHPToolsResponse,
    CBAMCNCodeDetail,
    CBAMConstantsResponse,
    CBAMCountriesResponse,
    CBAMCountryOption,
    CBAMCurrenciesResponse,
    CBAMCurrencyOption,
    CBAMEmissionsEnergyPrefillResponse,
    CBAMEmissionsEnergyResponse,
    CBAMEmissionsEnergyUpdate,
    CBAMInstallationCreate,
    CBAMInstallationEmissionsSummary,
    CBAMInstallationResponse,
    CBAMInstallationUpdate,
    CBAMIPCCFuelOption,
    CBAMProcessEmissionBulkUpdate,
    CBAMProcessEmissionDataInput,
    CBAMProcessEmissionDataResponse,
    CBAMProductDeclarationInput,
    CBAMProductDeclarationResponse,
    CBAMProductionRoutesResponse,
    CBAMProductNamesResponse,
    CBAMPurchasedPrecursorBulkUpdate,
    CBAMPurchasedPrecursorDataInput,
    CBAMPurchasedPrecursorDataResponse,
    CBAMSector,
    CBAMSourceStreamCreate,
    CBAMSourceStreamResponse,
    CBAMSourceStreamUpdate,
    CBAMSpecificationOption,
    CBAMSpecificationsResponse,
    CBAMSummaryCommunicationResponse,
    CBAMSummaryProcessesResponse,
} from "./types";

// ==========================================
// ENVELOPE & BLOB ERROR HELPERS
// ==========================================

async function unwrapNullableCbamResponse<T>(
    request: Promise<{ data: APIResponseEnvelope<T | null> }>,
    fallbackMessage: string,
): Promise<T | null> {
    try {
        const response = await request;
        const envelope = response?.data;
        if (!envelope?.success || envelope.error != null) {
            throw new ApiRequestError(
                envelope?.message || envelope?.error?.detail || fallbackMessage,
                {
                    statusCode: envelope?.status_code ?? null,
                    errorCode: envelope?.error?.error_code ?? null,
                    detail: envelope?.error?.detail ?? null,
                    validation: envelope?.error?.validation ?? null,
                },
            );
        }
        return envelope.data ?? null;
    } catch (err) {
        throw toApiRequestError(err, fallbackMessage);
    }
}

async function parseErrorFromBlob(
    blob: Blob,
    statusCode: number | null,
    fallbackMessage: string,
): Promise<ApiRequestError> {
    try {
        const text = await blob.text();
        const parsed = JSON.parse(text) as Partial<APIResponseEnvelope<null>>;
        const message =
            parsed?.message ||
            parsed?.error?.detail ||
            fallbackMessage;
        return new ApiRequestError(message, {
            statusCode: parsed?.status_code ?? statusCode,
            errorCode: parsed?.error?.error_code ?? null,
            detail: parsed?.error?.detail ?? null,
            validation: parsed?.error?.validation ?? null,
        });
    } catch {
        return new ApiRequestError(fallbackMessage, { statusCode });
    }
}

function extractFilenameFromContentDisposition(
    disposition: unknown,
    fallbackFilename: string,
): string {
    if (typeof disposition !== "string" || !disposition) {
        return fallbackFilename;
    }
    const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8Match?.[1]) {
        try {
            return decodeURIComponent(utf8Match[1].trim());
        } catch {
            return utf8Match[1].trim();
        }
    }
    const asciiMatch = disposition.match(/filename="?([^";]+)"?/i);
    if (asciiMatch?.[1]) {
        return asciiMatch[1].trim();
    }
    return fallbackFilename;
}

// ==========================================
// SECTION 1: MASTER CATALOG & DROPDOWNS (9 ENDPOINTS)
// ==========================================

export async function getCbamCategories(
    sector?: CBAMSector | string,
): Promise<CBAMCategorySummary[]> {
    const params = sector ? { sector } : undefined;
    return unwrapApiResponse<CBAMCategorySummary[]>(
        privateApi.get<APIResponseEnvelope<CBAMCategorySummary[]>>(
            "/tenant/cbam/catalog/categories",
            { params },
        ),
        "Failed to load CBAM goods categories.",
    );
}

export async function getCbamCategoryDetail(
    categoryId: string,
): Promise<CBAMCategoryDetailResponse | null> {
    if (!categoryId) return null;
    return unwrapApiResponse<CBAMCategoryDetailResponse>(
        privateApi.get<APIResponseEnvelope<CBAMCategoryDetailResponse>>(
            `/tenant/cbam/catalog/categories/${categoryId}`,
        ),
        "Failed to load CBAM category details.",
    );
}

export async function getCbamProductionRoutes(categoryId: string): Promise<string[]> {
    if (!categoryId) return [];
    const data = await unwrapApiResponse<CBAMProductionRoutesResponse>(
        privateApi.get<APIResponseEnvelope<CBAMProductionRoutesResponse>>(
            `/tenant/cbam/catalog/categories/${categoryId}/routes`,
        ),
        "Failed to load CBAM production routes.",
    );
    return data.production_routes ?? [];
}

export async function getCbamProductNames(categoryId: string): Promise<string[]> {
    if (!categoryId) return [];
    const data = await unwrapApiResponse<CBAMProductNamesResponse>(
        privateApi.get<APIResponseEnvelope<CBAMProductNamesResponse>>(
            `/tenant/cbam/catalog/categories/${categoryId}/product-names`,
        ),
        "Failed to load CBAM product names.",
    );
    return data.product_names ?? [];
}

export async function getCbamSpecifications(
    categoryId: string,
    productName: string,
): Promise<CBAMSpecificationOption[]> {
    if (!categoryId || !productName) return [];
    const data = await unwrapApiResponse<CBAMSpecificationsResponse>(
        privateApi.get<APIResponseEnvelope<CBAMSpecificationsResponse>>(
            `/tenant/cbam/catalog/categories/${categoryId}/specifications`,
            { params: { product_name: productName } },
        ),
        "Failed to load CBAM CN specifications.",
    );
    return data.specifications ?? [];
}

export async function getCbamCnCodes(params?: {
    category_id?: string;
    search?: string;
    only_customs_declarable?: boolean;
    limit?: number;
    offset?: number;
}): Promise<CBAMCNCodeDetail[]> {
    return unwrapApiResponse<CBAMCNCodeDetail[]>(
        privateApi.get<APIResponseEnvelope<CBAMCNCodeDetail[]>>(
            "/tenant/cbam/catalog/cn-codes",
            { params },
        ),
        "Failed to search CBAM CN codes.",
    );
}

export async function getCbamCurrencies(search?: string): Promise<CBAMCurrencyOption[]> {
    const params = search ? { search } : undefined;
    const data = await unwrapApiResponse<CBAMCurrenciesResponse>(
        privateApi.get<APIResponseEnvelope<CBAMCurrenciesResponse>>(
            "/tenant/cbam/catalog/currencies",
            { params },
        ),
        "Failed to load CBAM ISO 4217 currencies.",
    );
    return data.currencies ?? [];
}

export async function getCbamConstants(): Promise<CBAMConstantsResponse> {
    return unwrapApiResponse<CBAMConstantsResponse>(
        privateApi.get<APIResponseEnvelope<CBAMConstantsResponse>>(
            "/tenant/cbam/catalog/constants",
        ),
        "Failed to load CBAM reference constants.",
    );
}

export async function getCbamCnCodeDetail(cnCode: string): Promise<CBAMCNCodeDetail | null> {
    if (!cnCode) return null;
    return unwrapApiResponse<CBAMCNCodeDetail>(
        privateApi.get<APIResponseEnvelope<CBAMCNCodeDetail>>(
            `/tenant/cbam/catalog/cn-codes/${encodeURIComponent(cnCode)}`,
        ),
        "Failed to load CBAM CN code details.",
    );
}

export async function getCbamCountries(search?: string): Promise<CBAMCountryOption[]> {
    const params = search ? { search } : undefined;
    const data = await unwrapApiResponse<CBAMCountriesResponse>(
        privateApi.get<APIResponseEnvelope<CBAMCountriesResponse>>(
            "/tenant/cbam/catalog/countries",
            { params },
        ),
        "Failed to load official CBAM countries.",
    );
    return data.countries ?? [];
}

export async function getCbamIpccFuels(search?: string): Promise<CBAMIPCCFuelOption[]> {
    const params = search ? { search } : undefined;
    return unwrapApiResponse<CBAMIPCCFuelOption[]>(
        privateApi.get<APIResponseEnvelope<CBAMIPCCFuelOption[]>>(
            "/tenant/cbam/catalog/ipcc-fuels",
            { params },
        ),
        "Failed to load IPCC fuel emission factors.",
    );
}

// ==========================================
// SECTION 2: INSTALLATION SETUP, LIFECYCLE & EXPORT (8 ENDPOINTS)
// ==========================================

export async function getActiveCbamInstallation(): Promise<CBAMInstallationResponse | null> {
    return unwrapNullableCbamResponse<CBAMInstallationResponse>(
        privateApi.get<APIResponseEnvelope<CBAMInstallationResponse | null>>(
            "/tenant/cbam/installation",
        ),
        "Failed to load active CBAM installation.",
    );
}

export async function getCbamInstallationsList(): Promise<CBAMInstallationResponse[]> {
    return unwrapApiResponse<CBAMInstallationResponse[]>(
        privateApi.get<APIResponseEnvelope<CBAMInstallationResponse[]>>(
            "/tenant/cbam/installation/list",
        ),
        "Failed to load CBAM installations.",
    );
}

export async function getCbamInstallationById(
    id: string,
): Promise<CBAMInstallationResponse | null> {
    if (!id) return null;
    return unwrapApiResponse<CBAMInstallationResponse>(
        privateApi.get<APIResponseEnvelope<CBAMInstallationResponse>>(
            `/tenant/cbam/installation/${id}`,
        ),
        "Failed to load CBAM installation profile.",
    );
}

export async function createCbamInstallation(
    payload: CBAMInstallationCreate,
): Promise<CBAMInstallationResponse> {
    return unwrapApiResponse<CBAMInstallationResponse>(
        privateApi.post<APIResponseEnvelope<CBAMInstallationResponse>>(
            "/tenant/cbam/installation",
            payload,
        ),
        "Failed to create CBAM installation.",
    );
}

export async function updateCbamInstallation(
    id: string,
    payload: CBAMInstallationUpdate,
): Promise<CBAMInstallationResponse> {
    return unwrapApiResponse<CBAMInstallationResponse>(
        privateApi.put<APIResponseEnvelope<CBAMInstallationResponse>>(
            `/tenant/cbam/installation/${id}`,
            payload,
        ),
        "Failed to update CBAM installation.",
    );
}

export async function activateCbamInstallation(id: string): Promise<CBAMInstallationResponse> {
    return unwrapApiResponse<CBAMInstallationResponse>(
        privateApi.post<APIResponseEnvelope<CBAMInstallationResponse>>(
            `/tenant/cbam/installation/${id}/activate`,
        ),
        "Failed to activate CBAM installation.",
    );
}

export async function deleteCbamInstallation(id: string): Promise<void> {
    await unwrapNullableCbamResponse<null>(
        privateApi.delete<APIResponseEnvelope<null>>(`/tenant/cbam/installation/${id}`),
        "Failed to delete CBAM installation.",
    );
}

export async function downloadCbamExcelExport(
    installationId: string,
    fallbackFilename?: string,
): Promise<{ filename: string }> {
    const defaultName =
        fallbackFilename || `CBAM_SEE_Communication_${installationId}.xlsx`;
    try {
        const res = await privateApi.get<Blob>(
            `/tenant/cbam/installation/${installationId}/export-excel`,
            { responseType: "blob" },
        );

        const contentType = String(res.headers["content-type"] || "").toLowerCase();
        if (contentType.includes("application/json") && res.data instanceof Blob) {
            throw await parseErrorFromBlob(
                res.data,
                res.status ?? null,
                "Failed to export CBAM Excel workbook.",
            );
        }

        const resolvedName = extractFilenameFromContentDisposition(
            res.headers["content-disposition"],
            defaultName,
        );

        const blob = new Blob([res.data], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", resolvedName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);

        return { filename: resolvedName };
    } catch (err) {
        if (err instanceof ApiRequestError) {
            throw err;
        }
        if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
            throw await parseErrorFromBlob(
                err.response.data,
                err.response.status ?? null,
                "Failed to export CBAM Excel workbook.",
            );
        }
        throw toApiRequestError(err, "Failed to export CBAM Excel workbook.");
    }
}

// ==========================================
// SECTION 3: SOURCE STREAMS & CALCULATION ENGINE (8 ENDPOINTS)
// ==========================================

export async function getCbamSourceStreams(
    installationId: string,
): Promise<CBAMSourceStreamResponse[]> {
    if (!installationId) return [];
    return unwrapApiResponse<CBAMSourceStreamResponse[]>(
        privateApi.get<APIResponseEnvelope<CBAMSourceStreamResponse[]>>(
            `/tenant/cbam/installation/${installationId}/source-streams`,
        ),
        "Failed to load CBAM source streams.",
    );
}

export async function createCbamSourceStream(
    installationId: string,
    payload: CBAMSourceStreamCreate,
): Promise<CBAMSourceStreamResponse> {
    return unwrapApiResponse<CBAMSourceStreamResponse>(
        privateApi.post<APIResponseEnvelope<CBAMSourceStreamResponse>>(
            `/tenant/cbam/installation/${installationId}/source-streams`,
            payload,
        ),
        "Failed to create CBAM source stream.",
    );
}

export async function bulkSaveCbamSourceStreams(
    installationId: string,
    streams: CBAMSourceStreamCreate[],
): Promise<CBAMSourceStreamResponse[]> {
    return unwrapApiResponse<CBAMSourceStreamResponse[]>(
        privateApi.post<APIResponseEnvelope<CBAMSourceStreamResponse[]>>(
            `/tenant/cbam/installation/${installationId}/source-streams/bulk`,
            { streams },
        ),
        "Failed to bulk save CBAM source streams.",
    );
}

export async function calculateCbamPreview(
    installationId: string,
    payload: CBAMCalculatePreviewPayload,
    options?: { signal?: AbortSignal },
): Promise<CBAMCalculatePreviewResponse> {
    return unwrapApiResponse<CBAMCalculatePreviewResponse>(
        privateApi.post<APIResponseEnvelope<CBAMCalculatePreviewResponse>>(
            `/tenant/cbam/installation/${installationId}/source-streams/calculate-preview`,
            payload,
            { signal: options?.signal },
        ),
        "Failed to calculate live source stream preview.",
    );
}

export async function getCbamSourceStreamsSummary(
    installationId: string,
): Promise<CBAMInstallationEmissionsSummary | null> {
    if (!installationId) return null;
    return unwrapApiResponse<CBAMInstallationEmissionsSummary>(
        privateApi.get<APIResponseEnvelope<CBAMInstallationEmissionsSummary>>(
            `/tenant/cbam/installation/${installationId}/source-streams/summary`,
        ),
        "Failed to load CBAM emissions summary.",
    );
}

export async function getCbamSourceStreamDetail(
    installationId: string,
    streamId: string,
): Promise<CBAMSourceStreamResponse | null> {
    if (!installationId || !streamId) return null;
    return unwrapApiResponse<CBAMSourceStreamResponse>(
        privateApi.get<APIResponseEnvelope<CBAMSourceStreamResponse>>(
            `/tenant/cbam/installation/${installationId}/source-streams/${streamId}`,
        ),
        "Failed to load CBAM source stream details.",
    );
}

export async function updateCbamSourceStream(
    installationId: string,
    streamId: string,
    payload: CBAMSourceStreamUpdate,
): Promise<CBAMSourceStreamResponse> {
    return unwrapApiResponse<CBAMSourceStreamResponse>(
        privateApi.put<APIResponseEnvelope<CBAMSourceStreamResponse>>(
            `/tenant/cbam/installation/${installationId}/source-streams/${streamId}`,
            payload,
        ),
        "Failed to update CBAM source stream.",
    );
}

export async function deleteCbamSourceStream(
    installationId: string,
    streamId: string,
): Promise<void> {
    await unwrapNullableCbamResponse<null>(
        privateApi.delete<APIResponseEnvelope<null>>(
            `/tenant/cbam/installation/${installationId}/source-streams/${streamId}`,
        ),
        "Failed to delete CBAM source stream.",
    );
}

// ==========================================
// SECTION 4: CEMS SOURCES (Sheet B Section c, Slots 1..10)
// ==========================================

export async function getCbamCemsSources(
    installationId: string,
): Promise<CBAMCEMSSourceResponse[]> {
    if (!installationId) return [];
    return unwrapApiResponse<CBAMCEMSSourceResponse[]>(
        privateApi.get<APIResponseEnvelope<CBAMCEMSSourceResponse[]>>(
            `/tenant/cbam/installation/${installationId}/cems-sources`,
        ),
        "Failed to load CEMS emission sources.",
    );
}

export async function calculateCbamCemsPreview(
    installationId: string,
    payload: CBAMCEMSSourceInput,
    options?: { signal?: AbortSignal },
): Promise<CBAMCEMSSourcePreviewResponse> {
    return unwrapApiResponse<CBAMCEMSSourcePreviewResponse>(
        privateApi.post<APIResponseEnvelope<CBAMCEMSSourcePreviewResponse>>(
            `/tenant/cbam/installation/${installationId}/cems-sources/calculate-preview`,
            payload,
            { signal: options?.signal },
        ),
        "Failed to preview CEMS emissions.",
    );
}

export async function createCbamCemsSource(
    installationId: string,
    payload: CBAMCEMSSourceInput,
): Promise<CBAMCEMSSourceResponse> {
    return unwrapApiResponse<CBAMCEMSSourceResponse>(
        privateApi.post<APIResponseEnvelope<CBAMCEMSSourceResponse>>(
            `/tenant/cbam/installation/${installationId}/cems-sources`,
            payload,
        ),
        "Failed to create CEMS emission source.",
    );
}

export async function getCbamCemsSourceDetail(
    installationId: string,
    cemsId: string,
): Promise<CBAMCEMSSourceResponse | null> {
    if (!installationId || !cemsId) return null;
    return unwrapApiResponse<CBAMCEMSSourceResponse>(
        privateApi.get<APIResponseEnvelope<CBAMCEMSSourceResponse>>(
            `/tenant/cbam/installation/${installationId}/cems-sources/${cemsId}`,
        ),
        "Failed to load CEMS emission source details.",
    );
}

export async function updateCbamCemsSource(
    installationId: string,
    cemsId: string,
    payload: CBAMCEMSSourceUpdate,
): Promise<CBAMCEMSSourceResponse> {
    return unwrapApiResponse<CBAMCEMSSourceResponse>(
        privateApi.put<APIResponseEnvelope<CBAMCEMSSourceResponse>>(
            `/tenant/cbam/installation/${installationId}/cems-sources/${cemsId}`,
            payload,
        ),
        "Failed to update CEMS emission source.",
    );
}

export async function deleteCbamCemsSource(
    installationId: string,
    cemsId: string,
): Promise<void> {
    await unwrapNullableCbamResponse<null>(
        privateApi.delete<APIResponseEnvelope<null>>(
            `/tenant/cbam/installation/${installationId}/cems-sources/${cemsId}`,
        ),
        "Failed to delete CEMS emission source.",
    );
}

// ==========================================
// SECTION 5: SHEET C — EMISSIONS & ENERGY BALANCE
// ==========================================

export async function getCbamEmissionsEnergy(
    installationId: string,
): Promise<CBAMEmissionsEnergyResponse | null> {
    if (!installationId) return null;
    return unwrapApiResponse<CBAMEmissionsEnergyResponse>(
        privateApi.get<APIResponseEnvelope<CBAMEmissionsEnergyResponse>>(
            `/tenant/cbam/installation/${installationId}/emissions-energy`,
        ),
        "Failed to load Sheet C Emissions & Energy balance.",
    );
}

export async function updateCbamEmissionsEnergy(
    installationId: string,
    payload: CBAMEmissionsEnergyUpdate,
): Promise<CBAMEmissionsEnergyResponse> {
    return unwrapApiResponse<CBAMEmissionsEnergyResponse>(
        privateApi.put<APIResponseEnvelope<CBAMEmissionsEnergyResponse>>(
            `/tenant/cbam/installation/${installationId}/emissions-energy`,
            payload,
        ),
        "Failed to save Sheet C Emissions & Energy balance.",
    );
}

export async function getCbamEmissionsEnergyPrefill(
    installationId: string,
): Promise<CBAMEmissionsEnergyPrefillResponse | null> {
    if (!installationId) return null;
    return unwrapApiResponse<CBAMEmissionsEnergyPrefillResponse>(
        privateApi.get<APIResponseEnvelope<CBAMEmissionsEnergyPrefillResponse>>(
            `/tenant/cbam/installation/${installationId}/emissions-energy/prefill-from-activities`,
        ),
        "Failed to load suggested Scope 1 & 2 prefill data.",
    );
}

// ==========================================
// SECTION 6: SHEET D (PROCESSES) & SHEET E (PURCHASED PRECURSORS)
// ==========================================

export async function getCbamProcessesData(
    installationId: string,
): Promise<CBAMProcessEmissionDataResponse[]> {
    if (!installationId) return [];
    return unwrapApiResponse<CBAMProcessEmissionDataResponse[]>(
        privateApi.get<APIResponseEnvelope<CBAMProcessEmissionDataResponse[]>>(
            `/tenant/cbam/installation/${installationId}/processes-data`,
        ),
        "Failed to load Sheet D process emission allocations.",
    );
}

export async function updateCbamProcessData(
    installationId: string,
    processId: string,
    payload: CBAMProcessEmissionDataInput,
): Promise<CBAMProcessEmissionDataResponse> {
    return unwrapApiResponse<CBAMProcessEmissionDataResponse>(
        privateApi.put<APIResponseEnvelope<CBAMProcessEmissionDataResponse>>(
            `/tenant/cbam/installation/${installationId}/processes-data/${encodeURIComponent(processId)}`,
            payload,
        ),
        `Failed to update process ${processId} allocations.`,
    );
}

export async function bulkUpdateCbamProcessesData(
    installationId: string,
    payload: CBAMProcessEmissionBulkUpdate,
): Promise<CBAMProcessEmissionDataResponse[]> {
    return unwrapApiResponse<CBAMProcessEmissionDataResponse[]>(
        privateApi.put<APIResponseEnvelope<CBAMProcessEmissionDataResponse[]>>(
            `/tenant/cbam/installation/${installationId}/processes-data`,
            payload,
        ),
        "Failed to bulk save Sheet D process allocations.",
    );
}

export async function getCbamPrecursorsData(
    installationId: string,
): Promise<CBAMPurchasedPrecursorDataResponse[]> {
    if (!installationId) return [];
    return unwrapApiResponse<CBAMPurchasedPrecursorDataResponse[]>(
        privateApi.get<APIResponseEnvelope<CBAMPurchasedPrecursorDataResponse[]>>(
            `/tenant/cbam/installation/${installationId}/precursors-data`,
        ),
        "Failed to load Sheet E purchased precursors data.",
    );
}

export async function updateCbamPrecursorData(
    installationId: string,
    precursorId: string,
    payload: CBAMPurchasedPrecursorDataInput,
): Promise<CBAMPurchasedPrecursorDataResponse> {
    return unwrapApiResponse<CBAMPurchasedPrecursorDataResponse>(
        privateApi.put<APIResponseEnvelope<CBAMPurchasedPrecursorDataResponse>>(
            `/tenant/cbam/installation/${installationId}/precursors-data/${encodeURIComponent(precursorId)}`,
            payload,
        ),
        `Failed to update purchased precursor ${precursorId}.`,
    );
}

export async function bulkUpdateCbamPrecursorsData(
    installationId: string,
    payload: CBAMPurchasedPrecursorBulkUpdate,
): Promise<CBAMPurchasedPrecursorDataResponse[]> {
    return unwrapApiResponse<CBAMPurchasedPrecursorDataResponse[]>(
        privateApi.put<APIResponseEnvelope<CBAMPurchasedPrecursorDataResponse[]>>(
            `/tenant/cbam/installation/${installationId}/precursors-data`,
            payload,
        ),
        "Failed to bulk save Sheet E purchased precursors.",
    );
}

// ==========================================
// SECTION 7: SHEET F — CHP TOOLS & CARBON PRICE PREVIEW
// ==========================================

export async function getCbamTools(installationId: string): Promise<CBAMCHPUnitResponse[]> {
    if (!installationId) return [];
    const data = await unwrapApiResponse<CBAMCHPToolsResponse>(
        privateApi.get<APIResponseEnvelope<CBAMCHPToolsResponse>>(
            `/tenant/cbam/installation/${installationId}/tools`,
        ),
        "Failed to load Sheet F CHP units.",
    );
    return data.chp_units ?? [];
}

export async function updateCbamChpUnit(
    installationId: string,
    unitIndex: 1 | 2,
    payload: CBAMCHPUnitInput,
): Promise<CBAMCHPUnitResponse> {
    return unwrapApiResponse<CBAMCHPUnitResponse>(
        privateApi.put<APIResponseEnvelope<CBAMCHPUnitResponse>>(
            `/tenant/cbam/installation/${installationId}/tools/chp/${unitIndex}`,
            payload,
        ),
        `Failed to save CHP Unit ${unitIndex}.`,
    );
}

export async function previewCbamChpUnit(
    installationId: string,
    payload: CBAMCHPUnitInput,
    options?: { signal?: AbortSignal },
): Promise<CBAMCHPUnitResponse> {
    return unwrapApiResponse<CBAMCHPUnitResponse>(
        privateApi.post<APIResponseEnvelope<CBAMCHPUnitResponse>>(
            `/tenant/cbam/installation/${installationId}/tools/chp/preview`,
            payload,
            { signal: options?.signal },
        ),
        "Failed to preview CHP unit allocation.",
    );
}

export async function previewCbamCarbonPrice(
    installationId: string,
    payload: CBAMCarbonPricePreviewRequest,
): Promise<CBAMCarbonPricePreviewResponse> {
    return unwrapApiResponse<CBAMCarbonPricePreviewResponse>(
        privateApi.post<APIResponseEnvelope<CBAMCarbonPricePreviewResponse>>(
            `/tenant/cbam/installation/${installationId}/tools/carbon-price/preview`,
            payload,
        ),
        "Failed to preview carbon price due.",
    );
}

// ==========================================
// SECTION 8: SUMMARY_PROCESSES, SUMMARY_PRODUCTS & COMMUNICATION
// ==========================================

export async function getCbamSummaryProcesses(
    installationId: string,
): Promise<CBAMSummaryProcessesResponse | null> {
    if (!installationId) return null;
    return unwrapApiResponse<CBAMSummaryProcessesResponse>(
        privateApi.get<APIResponseEnvelope<CBAMSummaryProcessesResponse>>(
            `/tenant/cbam/installation/${installationId}/summary-processes`,
        ),
        "Failed to compute Leontief SEE summary for processes.",
    );
}

export async function getCbamProducts(
    installationId: string,
): Promise<CBAMProductDeclarationResponse[]> {
    if (!installationId) return [];
    return unwrapApiResponse<CBAMProductDeclarationResponse[]>(
        privateApi.get<APIResponseEnvelope<CBAMProductDeclarationResponse[]>>(
            `/tenant/cbam/installation/${installationId}/products`,
        ),
        "Failed to load declared CBAM products.",
    );
}

export async function createCbamProduct(
    installationId: string,
    payload: CBAMProductDeclarationInput,
): Promise<CBAMProductDeclarationResponse> {
    return unwrapApiResponse<CBAMProductDeclarationResponse>(
        privateApi.post<APIResponseEnvelope<CBAMProductDeclarationResponse>>(
            `/tenant/cbam/installation/${installationId}/products`,
            payload,
        ),
        "Failed to create CBAM product declaration.",
    );
}

export async function bulkSaveCbamProducts(
    installationId: string,
    products: CBAMProductDeclarationInput[],
): Promise<CBAMProductDeclarationResponse[]> {
    return unwrapApiResponse<CBAMProductDeclarationResponse[]>(
        privateApi.post<APIResponseEnvelope<CBAMProductDeclarationResponse[]>>(
            `/tenant/cbam/installation/${installationId}/products/bulk`,
            { products },
        ),
        "Failed to bulk save CBAM product declarations.",
    );
}

export async function updateCbamProduct(
    installationId: string,
    productId: string,
    payload: CBAMProductDeclarationInput,
): Promise<CBAMProductDeclarationResponse> {
    return unwrapApiResponse<CBAMProductDeclarationResponse>(
        privateApi.put<APIResponseEnvelope<CBAMProductDeclarationResponse>>(
            `/tenant/cbam/installation/${installationId}/products/${productId}`,
            payload,
        ),
        "Failed to update CBAM product declaration.",
    );
}

export async function deleteCbamProduct(
    installationId: string,
    productId: string,
): Promise<void> {
    await unwrapNullableCbamResponse<null>(
        privateApi.delete<APIResponseEnvelope<null>>(
            `/tenant/cbam/installation/${installationId}/products/${productId}`,
        ),
        "Failed to delete CBAM product declaration.",
    );
}

export async function getCbamSummaryCommunication(
    installationId: string,
): Promise<CBAMSummaryCommunicationResponse | null> {
    if (!installationId) return null;
    return unwrapApiResponse<CBAMSummaryCommunicationResponse>(
        privateApi.get<APIResponseEnvelope<CBAMSummaryCommunicationResponse>>(
            `/tenant/cbam/installation/${installationId}/summary-communication`,
        ),
        "Failed to load CBAM Summary Communication report.",
    );
}
