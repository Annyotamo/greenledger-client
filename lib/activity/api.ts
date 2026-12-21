import { privateApi } from "@/lib/http/client";
import { ApiRequestError, toApiRequestError, unwrapApiResponse, type APIResponseEnvelope } from "@/lib/utils/error";
import type {
    ActivityDocumentListFilterParams,
    ActivityDocumentListResponse,
    ActivityDocumentPresignRequest,
    ActivityDocumentPresignResponse,
    FuelActivity,
    FuelActivityApiResponse,
    FuelActivityBulkExcelResponse,
    FuelActivityFilterParams,
    FuelBulkCreateFailureItem,
    FuelBulkCreateResponse,
    FuelBulkCreateResult,
    PaginatedFuelActivitiesResult,
} from "./types";
import type {
    ElectricityActivity,
    ElectricityActivityApiResponse,
    ElectricityActivityDocumentItem,
    ElectricityActivityItemDto,
    MarketAllocation,
    MarketCertificate,
    MarketInstrumentType,
    PurchasedEnergy,
} from "./electricityTypes";

function mapFuelActivityItem(dto: any): FuelActivity {
    const ctx = dto.context || {};
    const act = dto.activity || {};
    const wf = dto.workflow || {};
    const calc = dto.calculated || {};
    const fac = dto.factor || {};
    const docs = dto.documents || {};

    const fuelObj = act.fuel || fac.fuel || {};
    const unitObj = dto.quantity_unit || act.quantity_unit || fac.unit || {};

    const fuelProfileRaw = dto.fuel_profile || act.fuel?.profile || fac.fuel?.profile;
    const fuelProfile = fuelProfileRaw
        ? {
              id: fuelProfileRaw.id,
              netCvGjPerTonne: fuelProfileRaw.net_cv_gj_per_tonne != null ? Number(fuelProfileRaw.net_cv_gj_per_tonne) : null,
              netCvKwhPerTonne: fuelProfileRaw.net_cv_kwh_per_tonne != null ? Number(fuelProfileRaw.net_cv_kwh_per_tonne) : null,
              netCvKwhPerLitre: fuelProfileRaw.net_cv_kwh_per_litre != null ? Number(fuelProfileRaw.net_cv_kwh_per_litre) : null,
              grossCvGjPerTonne: fuelProfileRaw.gross_cv_gj_per_tonne != null ? Number(fuelProfileRaw.gross_cv_gj_per_tonne) : null,
              grossCvKwhPerTonne: fuelProfileRaw.gross_cv_kwh_per_tonne != null ? Number(fuelProfileRaw.gross_cv_kwh_per_tonne) : null,
              grossCvKwhPerLitre: fuelProfileRaw.gross_cv_kwh_per_litre != null ? Number(fuelProfileRaw.gross_cv_kwh_per_litre) : null,
              densityKgPerMetreCube: fuelProfileRaw.density_kg_per_metre_cube != null ? Number(fuelProfileRaw.density_kg_per_metre_cube) : null,
              densityLitresPerTonne: fuelProfileRaw.density_litres_per_tonne != null ? Number(fuelProfileRaw.density_litres_per_tonne) : null,
              densityKgPerLitre: fuelProfileRaw.density_kg_per_litre != null ? Number(fuelProfileRaw.density_kg_per_litre) : null,
              densityTonnePerLitre: fuelProfileRaw.density_tonne_per_litre != null ? Number(fuelProfileRaw.density_tonne_per_litre) : null,
          }
        : null;

    const sourceRaw = dto.source || act.source || fac.source;
    const source = sourceRaw
        ? {
              id: sourceRaw.id || "",
              standard: sourceRaw.standard || "",
              version: sourceRaw.version || "",
              region: sourceRaw.region || "GLOBAL",
              dataYear: sourceRaw.data_year != null ? Number(sourceRaw.data_year) : null,
              publishedAt: sourceRaw.published_at || null,
              effectiveFrom: sourceRaw.effective_from || null,
              effectiveTo: sourceRaw.effective_to || null,
              isActive: sourceRaw.is_active ?? true,
              emissionUnit: sourceRaw.emission_unit || "kg",
              tableName: sourceRaw.tablename || null,
              gwpBasis: sourceRaw.gwp_basis || null,
              description: sourceRaw.description || null,
              sourceUrl: sourceRaw.source_url || null,
              type: sourceRaw.type || "fuel",
          }
        : null;

    const attachedDocs = Array.isArray(docs.items)
        ? docs.items.map((d: any) => ({
              id: d.id || "",
              documentName: d.document_name || d.file_name || "Document",
              documentType: d.document_type || "other",
              sourceUrl: d.source_url || d.download_url || "",
              downloadUrl: d.download_url || null,
              viewUrl: d.view_url || null,
              s3PresignedUrl: d.s3_presigned_url || null,
              fileName: d.file_name || null,
              fileExtension: d.file_extension || null,
              mimeType: d.mime_type || null,
              documentDate: d.document_date || null,
              notes: d.notes || null,
              issuedBy: d.issued_by || null,
              uploadedBy: d.uploaded_by || null,
              createdAt: d.created_at || null,
              updatedAt: d.updated_at || null,
              document_name: d.document_name || d.file_name || "Document",
              document_type: d.document_type || "other",
              document_date: d.document_date || null,
              source_url: d.source_url || d.download_url || "",
          }))
        : undefined;

    const units = dto.units
        ? {
              quantityUnit: dto.units.quantity_unit
                  ? {
                        id: dto.units.quantity_unit.id || "",
                        name: dto.units.quantity_unit.name || "",
                        symbol: dto.units.quantity_unit.symbol || "",
                        unitType: dto.units.quantity_unit.unit_type || "mass",
                        conversionToBase: dto.units.quantity_unit.conversion_to_base != null ? Number(dto.units.quantity_unit.conversion_to_base) : null,
                        baseUnitSymbol: dto.units.quantity_unit.base_unit_symbol || null,
                    }
                  : null,
              energyContentUnit: dto.units.energy_content_unit || "GJ",
              generatedElectricityUnits: Array.isArray(dto.units.generated_electricity_units) ? dto.units.generated_electricity_units : ["kWh", "MWh"],
              generatedSteamUnit: dto.units.generated_steam_unit || "GJ",
              emissionFactorUnit: dto.units.emission_factor_unit || "tonnes",
              sourceEmissionUnit: dto.units.source_emission_unit || "kg",
              emissionsMassUnits: dto.units.emissions_mass_units || {},
          }
        : null;

    const subUnitObj = ctx.sub_unit || dto.sub_unit_info || dto.sub_unit || null;
    const subUnitId = ctx.sub_unit_id || dto.sub_unit_id || subUnitObj?.id || null;
    const customSubUnitType = subUnitObj?.custom_sub_unit_type ?? null;

    return {
        id: dto.id,
        createdAt: dto.created_at || "",
        updatedAt: dto.updated_at || "",
        facilityId: ctx.facility_id || ctx.facility?.id || "",
        facilityName: ctx.facility?.name,
        facilityCode: ctx.facility?.facility_code,
        facilityCity: ctx.facility?.city,
        facilityCountry: ctx.facility?.country,
        subUnitId,
        subUnitName: subUnitObj?.name,
        subUnitCode: subUnitObj?.sub_unit_code,
        subUnitType: subUnitObj?.sub_unit_type,
        customSubUnitType,
        subUnitStatus: subUnitObj?.status,
        subUnit: subUnitObj
            ? {
                  id: subUnitObj.id,
                  name: subUnitObj.name,
                  subUnitCode: subUnitObj.sub_unit_code,
                  subUnitType: subUnitObj.sub_unit_type,
                  customSubUnitType,
                  status: subUnitObj.status,
              }
            : null,
        reportingPeriodId: ctx.reporting_period_id || ctx.reporting_period?.id || "",
        reportingPeriodName: ctx.reporting_period?.name,
        periodStatus: ctx.reporting_period?.period_status,
        periodStartDate: ctx.reporting_period?.period_start || ctx.reporting_period?.start_date,
        periodEndDate: ctx.reporting_period?.period_end || ctx.reporting_period?.end_date,
        meterId: ctx.meter_id || null,
        activityStartDate: ctx.activity_start_date || "",
        activityEndDate: ctx.activity_end_date || "",
        scopeType: act.scope_type || "SCOPE_1",
        fuelId: act.fuel_id || act.custom_fuel_id || fuelObj.id || "",
        customFuelId: act.custom_fuel_id || null,
        fuelName: fuelObj.name || fac.fuel?.name || "Custom Fuel",
        fuelSlug: fuelObj.slug || fac.fuel?.slug || "",
        fuelIsRenewable: fuelObj.renewable ?? fac.fuel?.renewable ?? false,
        fuelFactorType: fuelObj.factor_type ?? fac.fuel?.factor_type ?? "COMBUSTION",
        quantity: Number(act.quantity || 0),
        quantityUnitId: act.quantity_unit_id || unitObj.id || "",
        unitName: unitObj.name || "",
        unitSymbol: unitObj.symbol || "",
        unitType: unitObj.unit_type || "mass",
        usageType: act.usage_type || undefined,
        emissionType: act.emission_type || "stationary",
        cost: act.cost ? Number(act.cost) : null,
        energyContentGJ: act.energy_content_gj ? Number(act.energy_content_gj) : 0,
        generatorEfficiencyPercentage: act.generator_efficiency_percentage ? Number(act.generator_efficiency_percentage) : 0,
        generatedElectricityKwh: act.generated_electricity_kwh ? Number(act.generated_electricity_kwh) : 0,
        generatedElectricityMwh: act.generated_electricity_mwh ? Number(act.generated_electricity_mwh) : 0,
        generatedSteamGJ: act.generated_steam_gj ? Number(act.generated_steam_gj) : null,
        electricityActivityId: act.electricity_activity_id || null,
        dataQualityTier: act.data_quality_tier || "measured",
        estimationBasis: act.estimation_basis || null,
        notes: act.notes || null,
        workflowStatus: wf.status || "draft",
        rejectedReason: wf.rejected_reason || null,
        approvedBy: wf.approved_by || wf.verified_by || null,
        approvedAt: wf.approved_at || wf.verified_at || null,
        verifiedBy: wf.verified_by || wf.approved_by || null,
        verifiedAt: wf.verified_at || wf.approved_at || null,
        enteredBy: wf.entered_by || null,
        isAmendment: wf.is_amendment || false,
        amendedFromId: wf.amended_from_id || null,
        sourceReferenceCode: fac.source_reference_code || fac.source?.reference_code || null,
        calculatedTCo2e: Number(calc.calculated_t_co2e || 0),
        calculatedKgCo2e: Number(calc.calculated_kg_co2e || 0),
        documentsCount: docs.count || (Array.isArray(docs.items) ? docs.items.length : 0),
        attachedDocuments: attachedDocs,
        fuelFactorStandard: fac.source?.standard || source?.standard || fac.source_reference_code || "",
        fuelFactorVersion: fac.source?.version || source?.version || "",
        fuelFactorRegion: fac.source?.region || source?.region || "",
        fuelFactorGwpBasis: fac.source?.gwp_basis || source?.gwpBasis || (fac as any).gwp_basis || (dto as any).gwp_basis || null,
        gwpBasis: fac.source?.gwp_basis || source?.gwpBasis || (fac as any).gwp_basis || (dto as any).gwp_basis || null,
        factorDataYear: fac.source?.data_year || source?.dataYear || null,
        factorEmissionUnit: fac.source?.emission_unit || source?.emissionUnit || "kg",
        calculatedKgCo2: Number(calc.calculated_kg_co2 || 0),
        calculatedTCo2: Number(calc.calculated_t_co2 || 0),
        calculatedKgCh4: Number(calc.calculated_kg_ch4 || 0),
        calculatedTCh4: Number(calc.calculated_t_ch4 || 0),
        calculatedKgN2o: Number(calc.calculated_kg_n2o || 0),
        calculatedTN2o: Number(calc.calculated_t_n2o || 0),
        biogenicKgCo2: calc.biogenic_kg_co2 ? Number(calc.biogenic_kg_co2) : null,
        biogenicTCo2: calc.biogenic_t_co2 ? Number(calc.biogenic_t_co2) : null,
        calculationMethod: calc.calculation_method || null,
        calculationDetails: calc.calculation_details || null,
        factorKgCo2e: fac.factors?.kg ? Number(fac.factors.kg.kg_co2e) : 0,
        factorKgCo2eOfCo2: fac.factors?.kg ? Number(fac.factors.kg.kg_co2e_of_co2) : 0,
        factorKgCo2eOfCh4: fac.factors?.kg ? Number(fac.factors.kg.kg_co2e_of_ch4) : 0,
        factorKgCo2eOfN2o: fac.factors?.kg ? Number(fac.factors.kg.kg_co2e_of_n2o) : 0,
        factorOtherGhgKgCo2e: fac.factors?.kg?.other_ghg_kg_co2e ? Number(fac.factors.kg.other_ghg_kg_co2e) : null,
        factorTCo2e: fac.factors?.tonnes ? Number(fac.factors.tonnes.t_co2e) : 0,
        factorTCo2eOfCo2: fac.factors?.tonnes ? Number(fac.factors.tonnes.t_co2e_of_co2) : 0,
        factorTCo2eOfCh4: fac.factors?.tonnes ? Number(fac.factors.tonnes.t_co2e_of_ch4) : 0,
        factorTCo2eOfN2o: fac.factors?.tonnes ? Number(fac.factors.tonnes.t_co2e_of_n2o) : 0,
        factorOtherGhgTCo2e: fac.factors?.tonnes?.other_ghg_t_co2e ? Number(fac.factors.tonnes.other_ghg_t_co2e) : null,
        biogenicFactorId: fac.biogenic_factor_id || null,
        fuelProfile,
        source,
        units,
    };
}

function buildFuelActivityQueryString(filters?: FuelActivityFilterParams): string {
    const params = new URLSearchParams();
    if (filters?.status) params.append("status", filters.status.toLowerCase());
    if (filters?.emission_type) params.append("emission_type", filters.emission_type.toLowerCase());
    if (filters?.facility_id) params.append("facility_id", filters.facility_id);
    if (filters?.sub_unit_id) params.append("sub_unit_id", filters.sub_unit_id);
    if (filters?.reporting_period_id) params.append("reporting_period_id", filters.reporting_period_id);
    if (filters?.meter_id) params.append("meter_id", filters.meter_id);
    if (filters?.fuel_id) params.append("fuel_id", filters.fuel_id);
    if (filters?.data_quality_tier) params.append("data_quality_tier", filters.data_quality_tier.toLowerCase());
    if (filters?.activity_start_date) params.append("activity_start_date", filters.activity_start_date);
    if (filters?.activity_end_date) params.append("activity_end_date", filters.activity_end_date);
    if (filters?.page) params.append("page", String(filters.page));
    if (filters?.page_size) params.append("page_size", String(filters.page_size));
    if (filters?.sort_by) params.append("sort_by", filters.sort_by);
    if (filters?.sort_order) params.append("sort_order", filters.sort_order);
    const qs = params.toString();
    return qs ? `?${qs}` : "";
}

export async function getFuelActivitiesPaginated(
    filters?: FuelActivityFilterParams,
): Promise<PaginatedFuelActivitiesResult> {
    const url = `/tenant/activity/fuel${buildFuelActivityQueryString(filters)}`;
    const response = await privateApi.get<FuelActivityApiResponse>(url);
    const rawItems = response.data.data?.items ?? [];
    const items = Array.isArray(rawItems) ? rawItems.map(mapFuelActivityItem) : [];
    const rawPagination = response.data.data?.pagination;
    const page = rawPagination?.page ?? filters?.page ?? 1;
    const pageSize = rawPagination?.page_size ?? filters?.page_size ?? 15;
    const total = rawPagination?.total ?? items.length;
    const totalPages = rawPagination?.total_pages ?? Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

    return {
        items,
        pagination: {
            total,
            page,
            page_size: pageSize,
            total_pages: totalPages,
        },
    };
}

export async function getFuelActivities(filters?: FuelActivityFilterParams): Promise<FuelActivity[]> {
    const { items } = await getFuelActivitiesPaginated(filters);
    return items;
}

export async function getFuelActivityById(activityId: string): Promise<FuelActivity> {
    const response = await privateApi.get(`/tenant/activity/fuel/${activityId}`);
    const data = response.data?.data ?? response.data;
    return mapFuelActivityItem(data);
}

export async function createFuelActivity(payload: Record<string, unknown>) {
    const response = await privateApi.post("/tenant/activity/fuel", payload);
    return response.data;
}

export async function updateFuelActivity(activityId: string, payload: Record<string, unknown>) {
    const response = await privateApi.patch(`/tenant/activity/fuel/${activityId}`, payload);
    return response.data;
}

export async function deleteFuelActivity(activityId: string) {
    const response = await privateApi.delete(`/tenant/activity/fuel/${activityId}`);
    return response.data;
}

export async function submitFuelActivity(activityId: string) {
    const response = await privateApi.post(`/tenant/activity/fuel/${activityId}/submit`);
    return response.data;
}

export async function approveFuelActivity(activityId: string) {
    const response = await privateApi.post(`/tenant/activity/fuel/${activityId}/approve`);
    return response.data;
}

/**
 * Backward-compatible alias for approveFuelActivity
 * @deprecated Use approveFuelActivity instead
 */
export async function verifyFuelActivity(activityId: string) {
    return approveFuelActivity(activityId);
}

export async function rejectFuelActivity(activityId: string, rejected_reason: string) {
    const response = await privateApi.post(`/tenant/activity/fuel/${activityId}/reject`, {
        rejected_reason,
    });
    return response.data;
}

export async function amendFuelActivity(activityId: string, payload: Record<string, unknown>) {
    const response = await privateApi.post(`/tenant/activity/fuel/${activityId}/amend`, payload);
    return response.data;
}

const FUEL_BULK_MAX_ITEMS = 100;
const ALLOWED_FUEL_EXCEL_EXTENSIONS = [".xlsx", ".xlsm"] as const;

export function isValidFuelExcelFile(fileName: string): boolean {
    const lower = fileName.trim().toLowerCase();
    return ALLOWED_FUEL_EXCEL_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * Bulk create Scope 1 fuel activities via JSON (POST /tenant/activity/fuel/bulk).
 * Automatically chunks requests into batches of 100 items so the backend's 100-row cap
 * is never exceeded (exceeding 100 triggers a 500 server error).
 */
export async function bulkCreateFuelActivities(
    items: Array<Record<string, unknown>>,
): Promise<FuelBulkCreateResult> {
    if (items.length === 0) {
        return { created: [], failed: [] };
    }

    const created: FuelActivity[] = [];
    const failed: FuelBulkCreateFailureItem[] = [];

    for (let offset = 0; offset < items.length; offset += FUEL_BULK_MAX_ITEMS) {
        const chunk = items.slice(offset, offset + FUEL_BULK_MAX_ITEMS);
        const batch = await unwrapApiResponse<FuelBulkCreateResponse>(
            privateApi.post<APIResponseEnvelope<FuelBulkCreateResponse>>("/tenant/activity/fuel/bulk", chunk),
            "Failed to bulk create fuel activities.",
        );

        if (Array.isArray(batch.created)) {
            created.push(...batch.created.map(mapFuelActivityItem));
        }
        if (Array.isArray(batch.failed)) {
            for (const entry of batch.failed) {
                failed.push({
                    index: offset + entry.index,
                    error: entry.error,
                });
            }
        }
    }

    return { created, failed };
}

/**
 * Download formatted Excel bulk upload template (GET /tenant/activity/fuel/excel/template).
 */
export async function downloadFuelExcelTemplate(): Promise<Blob> {
    const response = await privateApi.get("/tenant/activity/fuel/excel/template", {
        responseType: "blob",
    });
    return response.data as Blob;
}

/**
 * Upload .xlsx/.xlsm workbook to bulk create fuel activities (POST /tenant/activity/fuel/bulk/excel).
 * Validates extension client-side because the backend throws a 500 error for unsupported formats.
 */
export async function bulkUploadFuelExcel(params: {
    reportingPeriodId: string;
    file: File;
    sourceId?: string;
}): Promise<FuelActivityBulkExcelResponse> {
    if (!isValidFuelExcelFile(params.file.name)) {
        throw new ApiRequestError("Invalid file type. Only .xlsx and .xlsm Excel files are supported.", {
            statusCode: 422,
            errorCode: "VALIDATION_ERROR",
        });
    }

    const formData = new FormData();
    formData.append("reporting_period_id", params.reportingPeriodId);
    if (params.sourceId) {
        formData.append("source_id", params.sourceId);
    }
    formData.append("file", params.file);

    return unwrapApiResponse<FuelActivityBulkExcelResponse>(
        privateApi.post<APIResponseEnvelope<FuelActivityBulkExcelResponse>>(
            "/tenant/activity/fuel/bulk/excel",
            formData,
            {
                headers: {
                    "Content-Type": "multipart/form-data",
                },
            },
        ),
        "Failed to process the uploaded Excel file.",
    );
}

function resolveAbsoluteUrl(candidate: string | null | undefined): string | null {
    if (!candidate) return null;
    const trimmed = candidate.trim();
    if (!trimmed) return null;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith("/")) {
        const apiBase = process.env.NEXT_PUBLIC_BASE_URL || "https://dev.greenledgeresg.com/api/v1";
        try {
            const origin = new URL(apiBase).origin;
            return `${origin}${trimmed}`;
        } catch {
            return null;
        }
    }
    return null;
}

/**
 * Resolves the best full, browser-openable URL for an activity document.
 * Always prefers the full 1-hour S3 presigned URL over short/relative paths or bare S3 keys.
 */
export function resolveActivityDocumentUrl(
    doc: {
        s3PresignedUrl?: string | null;
        viewUrl?: string | null;
        downloadUrl?: string | null;
        sourceUrl?: string | null;
        source_url?: string | null;
    },
    mode: "view" | "download" = "view",
): string | null {
    const candidates =
        mode === "download"
            ? [doc.s3PresignedUrl, doc.downloadUrl, doc.viewUrl, doc.sourceUrl, doc.source_url]
            : [doc.s3PresignedUrl, doc.viewUrl, doc.downloadUrl, doc.sourceUrl, doc.source_url];

    for (const candidate of candidates) {
        const resolved = resolveAbsoluteUrl(candidate);
        if (resolved) return resolved;
    }
    return null;
}

export async function getFuelActivityDocuments(activityId: string) {
    const response = await privateApi.get(`/tenant/activity/fuel/${activityId}/documents`);
    return response.data?.data ?? response.data;
}

/**
 * Request a 15-minute presigned S3 PUT URL for a fuel activity document.
 * Always includes fuel_activity_id matching the path parameter to satisfy backend XOR validation.
 */
export async function presignFuelActivityDocumentUrl(
    activityId: string,
    payload: ActivityDocumentPresignRequest,
): Promise<ActivityDocumentPresignResponse> {
    return unwrapApiResponse<ActivityDocumentPresignResponse>(
        privateApi.post<APIResponseEnvelope<ActivityDocumentPresignResponse>>(
            `/tenant/activity/fuel/${activityId}/documents/presign`,
            {
                fuel_activity_id: activityId,
                document_name: payload.document_name,
                content_type: payload.content_type,
            },
        ),
        "Failed to generate upload URL.",
    );
}

export async function deleteFuelActivityDocument(activityId: string, documentId: string) {
    const response = await privateApi.delete(`/tenant/activity/fuel/${activityId}/documents/${documentId}`);
    return response.data;
}

/**
 * Cross-activity document browser (GET /tenant/activity-document).
 * Covers both fuel and electricity activity documents.
 */
export async function getActivityDocuments(
    filters?: ActivityDocumentListFilterParams,
): Promise<ActivityDocumentListResponse> {
    const params: Record<string, string | number> = {};
    if (filters?.reporting_period_id) params.reporting_period_id = filters.reporting_period_id;
    if (filters?.facility_id) params.facility_id = filters.facility_id;
    if (filters?.document_type) params.document_type = filters.document_type;
    if (filters?.document_date_from) params.document_date_from = filters.document_date_from;
    if (filters?.document_date_to) params.document_date_to = filters.document_date_to;
    if (filters?.issued_by) params.issued_by = filters.issued_by;
    if (filters?.page) params.page = filters.page;
    if (filters?.page_size) params.page_size = filters.page_size;

    return unwrapApiResponse<ActivityDocumentListResponse>(
        privateApi.get<APIResponseEnvelope<ActivityDocumentListResponse>>("/tenant/activity-document", { params }),
        "Failed to load activity documents.",
    );
}

export interface TenantS3UploadResult {
    object_key: string;
    url: string;
    view_url: string;
}

export async function uploadS3FileWithMetadata(file: File, folder?: string): Promise<TenantS3UploadResult> {
    const formData = new FormData();
    formData.append("file", file);

    try {
        const response = await privateApi.post("/tenant/upload/s3", formData, {
            params: folder ? { folder } : undefined,
            headers: {
                "Content-Type": "multipart/form-data",
            },
        });

        const data = response.data?.data;
        if (typeof data === "string") {
            return {
                object_key: "",
                url: data,
                view_url: data,
            };
        }
        return {
            object_key: data?.object_key ?? "",
            url: data?.url ?? data?.view_url ?? "",
            view_url: data?.view_url ?? data?.url ?? "",
        };
    } catch (err) {
        throw toApiRequestError(err, "Could not upload file to storage.");
    }
}

export async function uploadS3File(file: File, options?: { folder?: string }): Promise<string> {
    const result = await uploadS3FileWithMetadata(file, options?.folder);
    return result.url;
}

export async function uploadFuelActivityDocument(
    activityId: string,
    payload: FormData | Record<string, unknown>,
) {
    const response = await privateApi.post(
        `/tenant/activity/fuel/${activityId}/documents`,
        payload,
        payload instanceof FormData
            ? {
                  headers: {
                      "Content-Type": "multipart/form-data",
                  },
              }
            : undefined,
    );
    return response.data;
}

function mapElectricityActivityItem(dto: any): ElectricityActivity {
    const act = dto.activity ?? dto;
    const ctx = dto.context ?? dto;
    const wf = dto.workflow ?? dto;
    const calc = dto.calculated ?? dto;
    const fac = dto.factor ?? {};
    const docs = dto.documents ?? {};

    const marketAllocDto = act.market_allocation ?? dto.market_allocation;
    const marketAlloc: MarketAllocation | null = marketAllocDto
        ? {
              contractedElectricityKwh: Number(marketAllocDto.contracted_electricity_kwh || 0),
              contractedElectricityMwh: marketAllocDto.contracted_electricity_mwh != null ? Number(marketAllocDto.contracted_electricity_mwh) : Number(marketAllocDto.contracted_electricity_kwh || 0) / 1000,
              contractedEmissionFactor: Number(marketAllocDto.contracted_emission_factor || 0),
              contractedEmissionFactorUnit: marketAllocDto.contracted_emission_factor_unit || "tco2_per_mwh",
              uncoveredElectricityKwh: marketAllocDto.uncovered_electricity_kwh != null ? Number(marketAllocDto.uncovered_electricity_kwh) : undefined,
              uncoveredElectricityMwh: marketAllocDto.uncovered_electricity_mwh != null ? Number(marketAllocDto.uncovered_electricity_mwh) : undefined,
              contractedElectricityTco2e: marketAllocDto.contracted_electricity_tco2e != null ? Number(marketAllocDto.contracted_electricity_tco2e) : undefined,
              uncoveredElectricityTco2e: marketAllocDto.uncovered_electricity_tco2e != null ? Number(marketAllocDto.uncovered_electricity_tco2e) : undefined,
          }
        : null;

    const certDto = act.market_certificate ?? dto.market_certificate;
    const marketCert: MarketCertificate | null = certDto
        ? {
              serialNumber: certDto.serial_number || undefined,
              dateAcquired: certDto.date_acquired || undefined,
              expirationDate: certDto.expiration_date || undefined,
              quantity: certDto.quantity != null ? Number(certDto.quantity) : undefined,
              certificateReference: certDto.certificate_reference || undefined,
              isRenewableCertified: certDto.is_renewable_certified ?? true,
          }
        : null;

    const peDto = act.purchased_energy ?? dto.purchased_energy;
    const purchasedEnergy: PurchasedEnergy | null = peDto
        ? {
              includePurchasedEnergy: act.include_purchased_energy ?? dto.include_purchased_energy ?? peDto.include_purchased_energy ?? true,
              unit: peDto.unit || "gj",
              steam: peDto.steam != null ? Number(peDto.steam) : undefined,
              heating: peDto.heating != null ? Number(peDto.heating) : undefined,
              cooling: peDto.cooling != null ? Number(peDto.cooling) : undefined,
              steamEmissionFactor: peDto.steam_emission_factor != null ? Number(peDto.steam_emission_factor) : undefined,
              heatingEmissionFactor: peDto.heating_emission_factor != null ? Number(peDto.heating_emission_factor) : undefined,
              coolingEmissionFactor: peDto.cooling_emission_factor != null ? Number(peDto.cooling_emission_factor) : undefined,
              emissionFactorUnit: peDto.emission_factor_unit || "kgco2_per_gj",
          }
        : null;

    const hasMarketInstrument = Boolean(
        act.has_market_instrument ??
        calc.has_market_instrument ??
        dto.has_market_instrument ??
        (act.market_instrument_type && act.market_instrument_type !== "none") ??
        Boolean(marketAllocDto)
    );

    const marketInstrumentType = (
        act.market_instrument_type ??
        calc.market_instrument_type ??
        dto.market_instrument_type ??
        null
    ) as MarketInstrumentType | null;

    const attachedDocs: ElectricityActivityDocumentItem[] | undefined = Array.isArray(docs.items)
        ? docs.items.map((d: any) => ({
              id: d.id || "",
              documentName: d.document_name || d.file_name || "Document",
              documentType: d.document_type || "other",
              sourceUrl: d.source_url || d.download_url || "",
              downloadUrl: d.download_url || null,
              viewUrl: d.view_url || null,
              s3PresignedUrl: d.s3_presigned_url || null,
              fileName: d.file_name || null,
              fileExtension: d.file_extension || null,
              mimeType: d.mime_type || null,
              documentDate: d.document_date || null,
              notes: d.notes || null,
              issuedBy: d.issued_by || null,
              uploadedBy: d.uploaded_by || null,
              createdAt: d.created_at || null,
              updatedAt: d.updated_at || null,
              document_name: d.document_name || d.file_name || "Document",
              document_type: d.document_type || "other",
              document_date: d.document_date || null,
              source_url: d.source_url || d.download_url || "",
          }))
        : undefined;

    const subUnitObj = ctx.sub_unit || dto.sub_unit_info || dto.sub_unit || null;
    const subUnitId = ctx.sub_unit_id || dto.sub_unit_id || subUnitObj?.id || null;
    const customSubUnitType = subUnitObj?.custom_sub_unit_type ?? null;

    return {
        id: dto.id,
        createdAt: dto.created_at || "",
        updatedAt: dto.updated_at || "",
        facilityId: ctx.facility_id || ctx.facility?.id || dto.facility_id || "",
        facilityName: ctx.facility?.name,
        facilityCode: ctx.facility?.facility_code,
        facilityCity: ctx.facility?.city,
        facilityCountry: ctx.facility?.country,
        subUnitId,
        subUnitName: subUnitObj?.name,
        subUnitCode: subUnitObj?.sub_unit_code,
        subUnitType: subUnitObj?.sub_unit_type,
        customSubUnitType,
        subUnitStatus: subUnitObj?.status,
        subUnit: subUnitObj
            ? {
                  id: subUnitObj.id,
                  name: subUnitObj.name,
                  subUnitCode: subUnitObj.sub_unit_code,
                  subUnitType: subUnitObj.sub_unit_type,
                  customSubUnitType,
                  status: subUnitObj.status,
              }
            : null,
        reportingPeriodId: ctx.reporting_period_id || ctx.reporting_period?.id || dto.reporting_period_id || "",
        reportingPeriodName: ctx.reporting_period?.name,
        periodStatus: ctx.reporting_period?.period_status,
        periodStartDate: ctx.reporting_period?.period_start || ctx.reporting_period?.start_date,
        periodEndDate: ctx.reporting_period?.period_end || ctx.reporting_period?.end_date,
        meterId: ctx.meter_id || null,
        activityStartDate: ctx.activity_start_date || dto.activity_start_date || "",
        activityEndDate: ctx.activity_end_date || dto.activity_end_date || "",
        scopeType: act.scope_type !== undefined ? act.scope_type : (dto.scope_type !== undefined ? dto.scope_type : "scope_2"),
        accountingMethod: act.accounting_method || dto.accounting_method || null,
        electricityActivityType: act.electricity_activity_type || dto.electricity_activity_type || "",
        sourceType: act.source_type || dto.source_type || "",
        electricityKwh: Number(act.electricity_kwh ?? dto.electricity_kwh ?? 0),
        electricityMwh: Number(act.electricity_mwh ?? dto.electricity_mwh ?? 0),
        hasMarketInstrument,
        marketInstrumentType,
        locationSourceId: act.location_source_id ?? dto.location_source_id ?? null,
        marketSourceId: act.market_source_id ?? dto.market_source_id ?? null,
        sourceFuelActivityId: act.source_fuel_activity_id ?? dto.source_fuel_activity_id ?? null,
        supplierName: act.supplier_name ?? dto.supplier_name ?? null,
        isRenewableCertified: Boolean(act.is_renewable_certified ?? dto.is_renewable_certified ?? false),
        dataQualityTier: act.data_quality_tier || dto.data_quality_tier || "measured",
        estimationBasis: act.estimation_basis ?? dto.estimation_basis ?? null,
        notes: act.notes ?? dto.notes ?? null,
        workflowStatus: wf.status || dto.workflow_status || dto.status || "pending",
        rejectedReason: wf.rejected_reason || null,
        approvedBy: wf.approved_by || wf.verified_by || null,
        approvedAt: wf.approved_at || wf.verified_at || null,
        verifiedBy: wf.verified_by || wf.approved_by || null,
        verifiedAt: wf.verified_at || wf.approved_at || null,
        isAmendment: Boolean(wf.is_amendment),
        amendedFromId: wf.amended_from_id || null,
        enteredBy: wf.entered_by || null,
        calculatedTCo2e: Number(calc.calculated_t_co2e ?? dto.calculated_t_co2e ?? 0),
        calculatedKgCo2e: Number(calc.calculated_kg_co2e ?? dto.calculated_kg_co2e ?? 0),
        locationCalculatedTCo2e: calc.location_calculated_t_co2e != null
            ? Number(calc.location_calculated_t_co2e)
            : (dto.location_calculated_t_co2e != null ? Number(dto.location_calculated_t_co2e) : null),
        locationCalculatedKgCo2e: calc.location_calculated_kg_co2e != null
            ? Number(calc.location_calculated_kg_co2e)
            : (dto.location_calculated_kg_co2e != null ? Number(dto.location_calculated_kg_co2e) : null),
        locationKgCo2: calc.location_kg_co2 != null
            ? Number(calc.location_kg_co2)
            : (dto.location_kg_co2 != null ? Number(dto.location_kg_co2) : null),
        locationKgCh4: calc.location_kg_ch4 != null
            ? Number(calc.location_kg_ch4)
            : (dto.location_kg_ch4 != null ? Number(dto.location_kg_ch4) : null),
        locationKgN2o: calc.location_kg_n2o != null
            ? Number(calc.location_kg_n2o)
            : (dto.location_kg_n2o != null ? Number(dto.location_kg_n2o) : null),
        marketCalculatedTCo2e: calc.market_calculated_t_co2e != null
            ? Number(calc.market_calculated_t_co2e)
            : (dto.market_calculated_t_co2e != null ? Number(dto.market_calculated_t_co2e) : null),
        marketCalculatedKgCo2e: calc.market_calculated_kg_co2e != null
            ? Number(calc.market_calculated_kg_co2e)
            : (dto.market_calculated_kg_co2e != null ? Number(dto.market_calculated_kg_co2e) : null),
        documentsCount: docs.count || (Array.isArray(docs.items) ? docs.items.length : (dto.documents_count ?? 0)),
        attachedDocuments: attachedDocs,
        factorSourceStandard: fac.source?.standard || dto.factor?.source?.standard || null,
        factorSourceVersion: fac.source?.version || dto.factor?.source?.version || null,
        factorSourceRegion: fac.source?.region || dto.factor?.source?.region || null,
        marketAllocation: marketAlloc,
        marketCertificate: marketCert,
        includePurchasedEnergy: Boolean(act.include_purchased_energy ?? dto.include_purchased_energy ?? false),
        purchasedEnergy,
        calculationMethod: calc.calculation_method ?? dto.calculation_method ?? null,
    };
}

export async function getElectricityActivities(filters?: {
    status?: string;
    accounting_method?: string;
    electricity_activity_type?: string;
    has_market_instrument?: boolean;
    market_instrument_type?: string;
    data_quality_tier?: string;
    source_type?: string;
    facility_id?: string;
    sub_unit_id?: string;
    reporting_period_id?: string;
    activity_start_date?: string;
    activity_end_date?: string;
    page?: number;
    page_size?: number;
    sort_by?: string;
    sort_order?: string;
}): Promise<ElectricityActivity[]> {
    const params = new URLSearchParams();
    if (filters?.status) params.append("status", filters.status.toLowerCase());
    if (filters?.accounting_method) params.append("accounting_method", filters.accounting_method);
    if (filters?.electricity_activity_type) {
        params.append("electricity_activity_type", filters.electricity_activity_type);
    }
    if (filters?.has_market_instrument !== undefined) {
        params.append("has_market_instrument", String(filters.has_market_instrument));
    }
    if (filters?.market_instrument_type) {
        params.append("market_instrument_type", filters.market_instrument_type);
    }
    if (filters?.data_quality_tier) {
        params.append("data_quality_tier", filters.data_quality_tier.toLowerCase());
    }
    if (filters?.source_type) params.append("source_type", filters.source_type);
    if (filters?.facility_id) params.append("facility_id", filters.facility_id);
    if (filters?.sub_unit_id) params.append("sub_unit_id", filters.sub_unit_id);
    if (filters?.reporting_period_id) params.append("reporting_period_id", filters.reporting_period_id);
    if (filters?.activity_start_date) params.append("activity_start_date", filters.activity_start_date);
    if (filters?.activity_end_date) params.append("activity_end_date", filters.activity_end_date);
    if (filters?.page) params.append("page", String(filters.page));
    if (filters?.page_size) params.append("page_size", String(filters.page_size));
    if (filters?.sort_by) params.append("sort_by", filters.sort_by);
    if (filters?.sort_order) params.append("sort_order", filters.sort_order);

    const qs = params.toString();
    const url = `/tenant/activity/electricity${qs ? `?${qs}` : ""}`;
    const response = await privateApi.get<ElectricityActivityApiResponse>(url);
    const rawItems = response.data.data?.items ?? response.data.data ?? [];
    return Array.isArray(rawItems) ? rawItems.map(mapElectricityActivityItem) : [];
}

export async function getElectricityActivityById(activityId: string): Promise<ElectricityActivity> {
    const response = await privateApi.get(`/tenant/activity/electricity/${activityId}`);
    const data = response.data?.data ?? response.data;
    return mapElectricityActivityItem(data);
}

export async function createElectricityActivity(payload: Record<string, unknown>) {
    const response = await privateApi.post("/tenant/activity/electricity", payload);
    return response.data;
}

export async function updateElectricityActivity(activityId: string, payload: Record<string, unknown>) {
    const response = await privateApi.patch(`/tenant/activity/electricity/${activityId}`, payload);
    return response.data;
}

export async function deleteElectricityActivity(activityId: string) {
    const response = await privateApi.delete(`/tenant/activity/electricity/${activityId}`);
    return response.data;
}

export async function submitElectricityActivity(activityId: string) {
    const response = await privateApi.post(`/tenant/activity/electricity/${activityId}/submit`);
    return response.data;
}

export async function approveElectricityActivity(activityId: string) {
    const response = await privateApi.post(`/tenant/activity/electricity/${activityId}/approve`);
    return response.data;
}

/** Backward-compatible alias routing to approveElectricityActivity */
export async function verifyElectricityActivity(activityId: string) {
    return approveElectricityActivity(activityId);
}

export async function rejectElectricityActivity(activityId: string, rejected_reason: string) {
    const response = await privateApi.post(`/tenant/activity/electricity/${activityId}/reject`, {
        rejected_reason,
    });
    return response.data;
}

export async function amendElectricityActivity(activityId: string, payload: Record<string, unknown>) {
    const response = await privateApi.post(`/tenant/activity/electricity/${activityId}/amend`, payload);
    return response.data;
}

export async function bulkCreateElectricityActivities(payload: Record<string, unknown>) {
    const response = await privateApi.post("/tenant/activity/electricity/bulk", payload);
    return response.data;
}

export async function getElectricityActivityDocuments(activityId: string) {
    const response = await privateApi.get(`/tenant/activity/electricity/${activityId}/documents`);
    return response.data?.data ?? response.data;
}

export async function uploadElectricityActivityDocument(activityId: string, payload: Record<string, unknown>) {
    const response = await privateApi.post(`/tenant/activity/electricity/${activityId}/documents`, payload);
    return response.data;
}

export async function deleteElectricityActivityDocument(activityId: string, documentId: string) {
    const response = await privateApi.delete(`/tenant/activity/electricity/${activityId}/documents/${documentId}`);
    return response.data;
}

export async function getScope2ExcelReport(startDate?: string, endDate?: string) {
    const params: Record<string, string> = {};
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    try {
        const response = await privateApi.get("/tenant/reports/scope2/excel", {
            params,
            responseType: "blob",
        });
        return response.data as Blob;
    } catch {
        const fallback = await privateApi.get("/tenant/ghg/scope-2/report", {
            params,
            responseType: "blob",
        });
        return fallback.data as Blob;
    }
}

