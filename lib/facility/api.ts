import { privateApi } from "@/lib/http/client";
import { type APIResponseEnvelope, unwrapApiResponse } from "@/lib/utils/error";
import type {
    CreateContactPayload,
    CreateFacilityPayload,
    CreateMeterPayload,
    CreateSubUnitPayload,
    Facility,
    FacilityContact,
    FacilityContactDto,
    FacilityContactRole,
    FacilityDetail,
    FacilityDetailDto,
    FacilityDto,
    FacilityListQueryParams,
    FacilityMapItem,
    FacilityMapItemDto,
    FacilityMapQueryParams,
    FacilityMeter,
    FacilityMeterDto,
    FacilitySubUnit,
    FacilitySubUnitDto,
    LeaseType,
    LocationPrecision,
    MeterStatus,
    MeterType,
    PaginatedFacilitiesResult,
    PaginationMeta,
    SubUnitStatus,
    SubUnitType,
    UpdateContactPayload,
    UpdateFacilityPayload,
    UpdateMeterPayload,
    UpdateSubUnitPayload,
} from "./types";

// ==========================================
// HELPERS & FORMATTERS (DTO -> DOMAIN)
// ==========================================

function toNullableNumber(val: number | string | null | undefined): number | null {
    if (val === null || val === undefined || val === "") return null;
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : null;
}

function buildQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== "") {
            search.append(key, String(value));
        }
    }
    const qs = search.toString();
    return qs ? `?${qs}` : "";
}

export function formatSubUnit(dto: FacilitySubUnitDto): FacilitySubUnit {
    return {
        id: dto.id || "",
        facilityId: dto.facility_id || "",
        name: dto.name || "",
        subUnitCode: dto.sub_unit_code || "",
        description: dto.description ?? null,
        subUnitType: (dto.sub_unit_type as SubUnitType) || "raw_material_handling",
        customSubUnitType: dto.custom_sub_unit_type ?? null,
        status: (dto.status as SubUnitStatus) || "active",
        floorArea: toNullableNumber(dto.floor_area),
        floorAreaUnit: dto.floor_area_unit ?? null,
        isActive: dto.is_active ?? true,
        createdAt: dto.created_at || "",
        updatedAt: dto.updated_at || "",
    };
}

export function formatContact(dto: FacilityContactDto): FacilityContact {
    return {
        id: dto.id || "",
        facilityId: dto.facility_id || "",
        fullName: dto.full_name || "",
        role: (dto.role as FacilityContactRole) || "other",
        jobTitle: dto.job_title ?? null,
        email: dto.email ?? null,
        phone: dto.phone ?? null,
        isPrimary: dto.is_primary ?? false,
        isActive: dto.is_active ?? true,
        createdAt: dto.created_at || "",
        updatedAt: dto.updated_at || "",
    };
}

export function formatMeter(dto: FacilityMeterDto): FacilityMeter {
    return {
        id: dto.id || "",
        facilityId: dto.facility_id || "",
        subUnitId: dto.sub_unit_id ?? null,
        name: dto.name || "",
        meterIdentifier: dto.meter_identifier || "",
        serialNumber: dto.serial_number ?? null,
        description: dto.description ?? null,
        meterType: (dto.meter_type as MeterType) || "electricity",
        meterStatus: (dto.meter_status as MeterStatus) || "active",
        installedOn: dto.installed_on ?? null,
        decommissionedOn: dto.decommissioned_on ?? null,
        isActive: dto.is_active ?? true,
        createdAt: dto.created_at || "",
        updatedAt: dto.updated_at || "",
    };
}

export function formatFacility(dto: FacilityDto): Facility {
    return {
        id: dto.id || "",
        createdAt: dto.created_at || "",
        updatedAt: dto.updated_at || "",
        tenantId: dto.tenant_id || "",
        name: dto.name || "",
        facilityCode: dto.facility_code || "",
        slug: dto.slug || "",
        description: dto.description ?? null,
        facilityType: dto.facility_type || "",
        operationalControl: dto.operational_control ?? true,
        financialControl: dto.financial_control ?? false,
        ownershipPercent: toNullableNumber(dto.ownership_percent) ?? 100,
        facilityStatus: dto.facility_status || "active",

        country: dto.country || "",
        countryCode: dto.country_code ?? null,
        state: dto.state ?? null,
        city: dto.city || "",
        addressLine1: dto.address_line_1 || "",
        addressLine2: dto.address_line_2 ?? null,
        postalCode: dto.postal_code ?? null,
        timezone: dto.timezone || "UTC",
        latitude: toNullableNumber(dto.latitude),
        longitude: toNullableNumber(dto.longitude),
        mapPlaceId: dto.map_place_id ?? null,
        formattedAddress: dto.formatted_address ?? null,
        locationPrecision: (dto.location_precision as LocationPrecision) ?? null,
        geocodedAt: dto.geocoded_at ?? null,

        operationalSince: dto.operational_since ?? null,
        operationalUntil: dto.operational_until ?? null,
        floorArea: toNullableNumber(dto.floor_area),
        floorAreaUnit: dto.floor_area_unit ?? null,
        employeeCount: dto.employee_count ?? null,

        electricityGridRegion: dto.electricity_grid_region ?? null,
        defaultElectricitySourceId: dto.default_electricity_source_id ?? null,
        utilityProvider: dto.utility_provider ?? null,
        leaseType: (dto.lease_type as LeaseType) ?? null,
        isReportingBoundary: dto.is_reporting_boundary ?? true,
        productionCapacity: toNullableNumber(dto.production_capacity),
        productionCapacityUnit: dto.production_capacity_unit ?? null,
        annualOperatingHours: toNullableNumber(dto.annual_operating_hours),
        industrySectorCode: dto.industry_sector_code ?? null,
        certifications: Array.isArray(dto.certifications) ? dto.certifications : [],
        externalErpId: dto.external_erp_id ?? null,

        scope1Enabled: dto.scope1_enabled ?? null,
        scope2Enabled: dto.scope2_enabled ?? null,
        scope3Enabled: dto.scope3_enabled ?? null,
        isActive: dto.is_active ?? true,
        subUnits: Array.isArray(dto.sub_units) ? dto.sub_units.map(formatSubUnit) : undefined,
    };
}

export function formatFacilityDetail(dto: FacilityDetailDto): FacilityDetail {
    const base = formatFacility(dto);
    return {
        ...base,
        contacts: Array.isArray(dto.contacts) ? dto.contacts.map(formatContact) : [],
        meters: Array.isArray(dto.meters) ? dto.meters.map(formatMeter) : [],
        subUnits: Array.isArray(dto.sub_units) ? dto.sub_units.map(formatSubUnit) : [],
    };
}

export function formatFacilityMapItem(dto: FacilityMapItemDto): FacilityMapItem {
    return {
        id: dto.id || "",
        name: dto.name || "",
        facilityCode: dto.facility_code || "",
        slug: dto.slug || "",
        facilityType: dto.facility_type || "",
        facilityStatus: dto.facility_status || "active",
        country: dto.country || "",
        countryCode: dto.country_code ?? null,
        city: dto.city || "",
        formattedAddress: dto.formatted_address ?? null,
        latitude: toNullableNumber(dto.latitude),
        longitude: toNullableNumber(dto.longitude),
        mapPlaceId: dto.map_place_id ?? null,
        locationPrecision: (dto.location_precision as LocationPrecision) ?? null,
        isReportingBoundary: dto.is_reporting_boundary ?? true,
        isActive: dto.is_active ?? true,
    };
}

// ==========================================
// PAYLOAD SERIALIZERS (DOMAIN -> DTO)
// ==========================================

function assignStringField(
    body: Record<string, unknown>,
    key: string,
    value: string | null | undefined,
    mode: "create" | "patch",
) {
    if (value === undefined) return;
    if (value === null || value.trim() === "") {
        if (mode === "patch") body[key] = null;
        return;
    }
    body[key] = value.trim();
}

function assignNumericField(
    body: Record<string, unknown>,
    key: string,
    value: number | string | null | undefined,
    mode: "create" | "patch",
) {
    if (value === undefined) return;
    if (value === null || value === "") {
        if (mode === "patch") body[key] = null;
        return;
    }
    const num = Number(value);
    if (Number.isFinite(num)) body[key] = num;
}

function serializeFacilityFields(
    payload: Partial<CreateFacilityPayload> & Partial<UpdateFacilityPayload>,
    mode: "create" | "patch",
): Record<string, unknown> {
    const body: Record<string, unknown> = {};

    assignStringField(body, "name", payload.name, mode);
    assignStringField(body, "facility_code", payload.facilityCode, mode);
    assignStringField(body, "description", payload.description, mode);
    if (payload.facilityType !== undefined) body.facility_type = payload.facilityType;
    assignNumericField(body, "ownership_percent", payload.ownershipPercent, mode);

    assignStringField(body, "country", payload.country, mode);
    if (payload.countryCode !== undefined) {
        body.country_code =
            payload.countryCode && payload.countryCode.trim() !== ""
                ? payload.countryCode.trim().toUpperCase()
                : mode === "patch"
                  ? null
                  : undefined;
        if (body.country_code === undefined) delete body.country_code;
    }
    assignStringField(body, "state", payload.state, mode);
    assignStringField(body, "city", payload.city, mode);
    assignStringField(body, "address_line_1", payload.addressLine1, mode);
    assignStringField(body, "address_line_2", payload.addressLine2, mode);
    assignStringField(body, "postal_code", payload.postalCode, mode);
    assignStringField(body, "timezone", payload.timezone, mode);

    assignNumericField(body, "latitude", payload.latitude, mode);
    assignNumericField(body, "longitude", payload.longitude, mode);
    assignStringField(body, "map_place_id", payload.mapPlaceId, mode);
    assignStringField(body, "formatted_address", payload.formattedAddress, mode);
    if (payload.locationPrecision !== undefined) body.location_precision = payload.locationPrecision;

    assignStringField(body, "operational_since", payload.operationalSince, mode);
    assignStringField(body, "operational_until", payload.operationalUntil, mode);
    assignNumericField(body, "floor_area", payload.floorArea, mode);
    assignStringField(body, "floor_area_unit", payload.floorAreaUnit, mode);
    assignNumericField(body, "employee_count", payload.employeeCount, mode);

    assignStringField(body, "electricity_grid_region", payload.electricityGridRegion, mode);
    assignStringField(body, "default_electricity_source_id", payload.defaultElectricitySourceId, mode);
    assignStringField(body, "utility_provider", payload.utilityProvider, mode);
    if (payload.leaseType !== undefined) body.lease_type = payload.leaseType;
    if (payload.isReportingBoundary !== undefined) body.is_reporting_boundary = payload.isReportingBoundary;
    assignNumericField(body, "production_capacity", payload.productionCapacity, mode);
    assignStringField(body, "production_capacity_unit", payload.productionCapacityUnit, mode);
    assignNumericField(body, "annual_operating_hours", payload.annualOperatingHours, mode);
    assignStringField(body, "industry_sector_code", payload.industrySectorCode, mode);
    if (payload.certifications !== undefined) body.certifications = payload.certifications;
    assignStringField(body, "external_erp_id", payload.externalErpId, mode);

    if (payload.scope1Enabled !== undefined) body.scope1_enabled = payload.scope1Enabled;
    if (payload.scope2Enabled !== undefined) body.scope2_enabled = payload.scope2Enabled;
    if (payload.scope3Enabled !== undefined) body.scope3_enabled = payload.scope3Enabled;

    if (payload.facilityStatus !== undefined) body.facility_status = payload.facilityStatus;
    if (payload.isActive !== undefined) body.is_active = payload.isActive;

    return body;
}

// ==========================================
// FACILITY CRUD ENDPOINTS
// ==========================================

export async function getFacilities(params?: Omit<FacilityListQueryParams, "page">): Promise<Facility[]> {
    const qs = params
        ? buildQueryString({
              active_only: params.active_only,
              facility_status: params.facility_status,
              facility_type: params.facility_type,
              country_code: params.country_code,
              is_reporting_boundary: params.is_reporting_boundary,
              has_coordinates: params.has_coordinates,
              search: params.search,
              sort_by: params.sort_by,
              sort_order: params.sort_order,
          })
        : "";

    const data = await unwrapApiResponse(
        privateApi.get<APIResponseEnvelope<FacilityDto[] | { items: FacilityDto[]; pagination: PaginationMeta }>>(
            `/tenant/facility${qs}`,
        ),
        "Failed to load facilities.",
    );

    if (Array.isArray(data)) return data.map(formatFacility);
    if (data && "items" in data && Array.isArray(data.items)) return data.items.map(formatFacility);
    return [];
}

export async function getFacilitiesPaginated(
    params: FacilityListQueryParams & { page: number },
): Promise<PaginatedFacilitiesResult> {
    const qs = buildQueryString({
        active_only: params.active_only,
        facility_status: params.facility_status,
        facility_type: params.facility_type,
        country_code: params.country_code,
        is_reporting_boundary: params.is_reporting_boundary,
        has_coordinates: params.has_coordinates,
        search: params.search,
        page: params.page,
        page_size: params.page_size ?? 20,
        sort_by: params.sort_by,
        sort_order: params.sort_order,
    });

    const data = await unwrapApiResponse(
        privateApi.get<APIResponseEnvelope<{ items: FacilityDto[]; pagination: PaginationMeta }>>(
            `/tenant/facility${qs}`,
        ),
        "Failed to load facilities.",
    );

    return {
        items: Array.isArray(data.items) ? data.items.map(formatFacility) : [],
        pagination: data.pagination,
    };
}

export async function getFacilitiesMap(params?: FacilityMapQueryParams): Promise<FacilityMapItem[]> {
    const qs = params
        ? buildQueryString({
              active_only: params.active_only,
              facility_status: params.facility_status,
              facility_type: params.facility_type,
              has_coordinates: params.has_coordinates,
              is_reporting_boundary: params.is_reporting_boundary,
          })
        : "";

    const data = await unwrapApiResponse(
        privateApi.get<APIResponseEnvelope<FacilityMapItemDto[]>>(`/tenant/facility/map${qs}`),
        "Failed to load facility map pins.",
    );
    return Array.isArray(data) ? data.map(formatFacilityMapItem) : [];
}

export async function getFacilityById(facilityId: string): Promise<FacilityDetail> {
    const data = await unwrapApiResponse(
        privateApi.get<APIResponseEnvelope<FacilityDetailDto>>(`/tenant/facility/${facilityId}`),
        "Failed to load facility details.",
    );
    const dto = Array.isArray(data) ? data[0] : data;
    return formatFacilityDetail(dto ?? ({} as FacilityDetailDto));
}

export async function createFacility(payload: CreateFacilityPayload): Promise<Facility> {
    const data = await unwrapApiResponse(
        privateApi.post<APIResponseEnvelope<FacilityDto>>(
            "/tenant/facility",
            serializeFacilityFields(payload, "create"),
        ),
        "Failed to create facility.",
    );
    const dto = Array.isArray(data) ? data[0] : data;
    return formatFacility(dto ?? ({} as FacilityDto));
}

export async function updateFacility(facilityId: string, payload: UpdateFacilityPayload): Promise<Facility> {
    const data = await unwrapApiResponse(
        privateApi.patch<APIResponseEnvelope<FacilityDto>>(
            `/tenant/facility/${facilityId}`,
            serializeFacilityFields(payload, "patch"),
        ),
        "Failed to update facility.",
    );
    const dto = Array.isArray(data) ? data[0] : data;
    return formatFacility(dto ?? ({} as FacilityDto));
}

export async function deleteFacility(facilityId: string): Promise<Facility> {
    const data = await unwrapApiResponse(
        privateApi.delete<APIResponseEnvelope<FacilityDto>>(`/tenant/facility/${facilityId}`),
        "Failed to delete facility.",
    );
    return formatFacility(data);
}

// ==========================================
// CONTACTS ENDPOINTS
// ==========================================

export async function getFacilityContacts(
    facilityId: string,
    activeOnly = true,
): Promise<FacilityContact[]> {
    if (!facilityId) return [];
    const qs = buildQueryString({ active_only: activeOnly });
    const data = await unwrapApiResponse(
        privateApi.get<APIResponseEnvelope<FacilityContactDto[]>>(
            `/tenant/facility/${facilityId}/contacts${qs}`,
        ),
        "Failed to load facility contacts.",
    );
    return Array.isArray(data) ? data.map(formatContact) : [];
}

export async function createFacilityContact(
    facilityId: string,
    payload: CreateContactPayload,
): Promise<FacilityContact> {
    const body: Record<string, unknown> = {
        full_name: payload.fullName.trim(),
        role: payload.role,
    };
    assignStringField(body, "job_title", payload.jobTitle, "create");
    assignStringField(body, "email", payload.email, "create");
    assignStringField(body, "phone", payload.phone, "create");
    if (payload.isPrimary !== undefined) body.is_primary = payload.isPrimary;

    const data = await unwrapApiResponse(
        privateApi.post<APIResponseEnvelope<FacilityContactDto>>(
            `/tenant/facility/${facilityId}/contacts`,
            body,
        ),
        "Failed to add contact.",
    );
    return formatContact(data);
}

export async function updateFacilityContact(
    facilityId: string,
    contactId: string,
    payload: UpdateContactPayload,
): Promise<FacilityContact> {
    const body: Record<string, unknown> = {};
    assignStringField(body, "full_name", payload.fullName, "patch");
    if (payload.role !== undefined) body.role = payload.role;
    assignStringField(body, "job_title", payload.jobTitle, "patch");
    assignStringField(body, "email", payload.email, "patch");
    assignStringField(body, "phone", payload.phone, "patch");
    if (payload.isPrimary !== undefined) body.is_primary = payload.isPrimary;
    if (payload.isActive !== undefined) body.is_active = payload.isActive;

    const data = await unwrapApiResponse(
        privateApi.patch<APIResponseEnvelope<FacilityContactDto>>(
            `/tenant/facility/${facilityId}/contacts/${contactId}`,
            body,
        ),
        "Failed to update contact.",
    );
    return formatContact(data);
}

export async function deleteFacilityContact(
    facilityId: string,
    contactId: string,
): Promise<FacilityContact> {
    const data = await unwrapApiResponse(
        privateApi.delete<APIResponseEnvelope<FacilityContactDto>>(
            `/tenant/facility/${facilityId}/contacts/${contactId}`,
        ),
        "Failed to delete contact.",
    );
    return formatContact(data);
}

// ==========================================
// METERS ENDPOINTS
// ==========================================

export async function getFacilityMeters(
    facilityId: string,
    filters?: {
        active_only?: boolean;
        meter_type?: string;
        meter_status?: string;
        top_level_only?: boolean;
    },
): Promise<FacilityMeter[]> {
    if (!facilityId) return [];
    const qs = buildQueryString({
        active_only: filters?.active_only,
        meter_type: filters?.meter_type,
        meter_status: filters?.meter_status,
        top_level_only: filters?.top_level_only,
    });
    const data = await unwrapApiResponse(
        privateApi.get<APIResponseEnvelope<FacilityMeterDto[]>>(
            `/tenant/facility/${facilityId}/meters${qs}`,
        ),
        "Failed to load facility meters.",
    );
    return Array.isArray(data) ? data.map(formatMeter) : [];
}

export async function createFacilityMeter(
    facilityId: string,
    payload: CreateMeterPayload,
): Promise<FacilityMeter> {
    const body: Record<string, unknown> = {
        name: payload.name.trim(),
        meter_identifier: payload.meterIdentifier.trim(),
        meter_type: payload.meterType,
    };
    assignStringField(body, "serial_number", payload.serialNumber, "create");
    assignStringField(body, "description", payload.description, "create");
    assignStringField(body, "installed_on", payload.installedOn, "create");
    assignStringField(body, "decommissioned_on", payload.decommissionedOn, "create");

    const data = await unwrapApiResponse(
        privateApi.post<APIResponseEnvelope<FacilityMeterDto>>(
            `/tenant/facility/${facilityId}/meters`,
            body,
        ),
        "Failed to add meter.",
    );
    return formatMeter(data);
}

export async function updateFacilityMeter(
    facilityId: string,
    meterId: string,
    payload: UpdateMeterPayload,
): Promise<FacilityMeter> {
    const body: Record<string, unknown> = {};
    assignStringField(body, "name", payload.name, "patch");
    assignStringField(body, "meter_identifier", payload.meterIdentifier, "patch");
    assignStringField(body, "serial_number", payload.serialNumber, "patch");
    assignStringField(body, "description", payload.description, "patch");
    if (payload.meterType !== undefined) body.meter_type = payload.meterType;
    if (payload.meterStatus !== undefined) body.meter_status = payload.meterStatus;
    assignStringField(body, "installed_on", payload.installedOn, "patch");
    assignStringField(body, "decommissioned_on", payload.decommissionedOn, "patch");
    if (payload.isActive !== undefined) body.is_active = payload.isActive;

    const data = await unwrapApiResponse(
        privateApi.patch<APIResponseEnvelope<FacilityMeterDto>>(
            `/tenant/facility/${facilityId}/meters/${meterId}`,
            body,
        ),
        "Failed to update meter.",
    );
    return formatMeter(data);
}

export async function deleteFacilityMeter(
    facilityId: string,
    meterId: string,
): Promise<FacilityMeter> {
    const data = await unwrapApiResponse(
        privateApi.delete<APIResponseEnvelope<FacilityMeterDto>>(
            `/tenant/facility/${facilityId}/meters/${meterId}`,
        ),
        "Failed to decommission meter.",
    );
    return formatMeter(data);
}

// ==========================================
// SUB-UNITS ENDPOINTS
// ==========================================

export async function getSubUnits(
    facilityId: string,
    filters?: {
        active_only?: boolean;
        sub_unit_type?: string;
        status?: string;
    },
): Promise<FacilitySubUnit[]> {
    if (!facilityId) return [];
    const qs = buildQueryString({
        active_only: filters?.active_only,
        sub_unit_type: filters?.sub_unit_type,
        status: filters?.status,
    });
    const data = await unwrapApiResponse(
        privateApi.get<APIResponseEnvelope<FacilitySubUnitDto[]>>(
            `/tenant/facility/${facilityId}/sub-units${qs}`,
        ),
        "Failed to load sub-units.",
    );
    return Array.isArray(data) ? data.map(formatSubUnit) : [];
}

export async function getSubUnitById(facilityId: string, subUnitId: string): Promise<FacilitySubUnit> {
    const data = await unwrapApiResponse(
        privateApi.get<APIResponseEnvelope<FacilitySubUnitDto>>(
            `/tenant/facility/${facilityId}/sub-units/${subUnitId}`,
        ),
        "Failed to load sub-unit.",
    );
    const dto = Array.isArray(data) ? data[0] : data;
    return formatSubUnit(dto ?? ({} as FacilitySubUnitDto));
}

export async function createSubUnit(
    facilityId: string,
    payload: CreateSubUnitPayload,
): Promise<FacilitySubUnit> {
    const body: Record<string, unknown> = {
        name: payload.name.trim(),
        sub_unit_type: payload.sub_unit_type || "raw_material_handling",
    };
    assignStringField(body, "custom_sub_unit_type", payload.custom_sub_unit_type, "create");
    assignStringField(body, "sub_unit_code", payload.sub_unit_code, "create");
    assignStringField(body, "description", payload.description, "create");
    assignNumericField(body, "floor_area", payload.floor_area, "create");
    assignStringField(body, "floor_area_unit", payload.floor_area_unit, "create");

    const data = await unwrapApiResponse(
        privateApi.post<APIResponseEnvelope<FacilitySubUnitDto>>(
            `/tenant/facility/${facilityId}/sub-units`,
            body,
        ),
        "Failed to create sub-unit.",
    );
    const dto = Array.isArray(data) ? data[0] : data;
    return formatSubUnit(dto ?? ({} as FacilitySubUnitDto));
}

export async function updateSubUnit(
    facilityId: string,
    subUnitId: string,
    payload: UpdateSubUnitPayload,
): Promise<FacilitySubUnit> {
    const body: Record<string, unknown> = {};
    assignStringField(body, "name", payload.name, "patch");
    assignStringField(body, "sub_unit_code", payload.sub_unit_code, "patch");
    if (payload.sub_unit_type !== undefined) body.sub_unit_type = payload.sub_unit_type;
    assignStringField(body, "custom_sub_unit_type", payload.custom_sub_unit_type, "patch");
    if (payload.status !== undefined) body.status = payload.status;
    assignStringField(body, "description", payload.description, "patch");
    assignNumericField(body, "floor_area", payload.floor_area, "patch");
    assignStringField(body, "floor_area_unit", payload.floor_area_unit, "patch");
    if (payload.is_active !== undefined) body.is_active = payload.is_active;

    const data = await unwrapApiResponse(
        privateApi.patch<APIResponseEnvelope<FacilitySubUnitDto>>(
            `/tenant/facility/${facilityId}/sub-units/${subUnitId}`,
            body,
        ),
        "Failed to update sub-unit.",
    );
    const dto = Array.isArray(data) ? data[0] : data;
    return formatSubUnit(dto ?? ({} as FacilitySubUnitDto));
}

export async function deleteSubUnit(
    facilityId: string,
    subUnitId: string,
): Promise<{ id: string; is_active: boolean; status: string }> {
    return unwrapApiResponse(
        privateApi.delete<APIResponseEnvelope<{ id: string; is_active: boolean; status: string }>>(
            `/tenant/facility/${facilityId}/sub-units/${subUnitId}`,
        ),
        "Failed to delete sub-unit.",
    );
}
