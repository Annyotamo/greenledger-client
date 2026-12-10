export type FacilityType =
    | "manufacturing"
    | "office"
    | "warehouse"
    | "data_center"
    | "retail"
    | "laboratory"
    | "transport_hub"
    | "power_plant"
    | "agricultural"
    | "other";

export type FacilityStatus = "active" | "inactive" | "under_construction" | "decommissioned";

export type FloorAreaUnit = "sqm" | "sqft";

export type LocationPrecision =
    | "rooftop"
    | "range_interpolated"
    | "geometric_center"
    | "approximate"
    | "manual";

export type LeaseType =
    | "owned"
    | "finance_lease"
    | "operating_lease"
    | "co_located"
    | "joint_venture";

export type FacilityContactRole =
    | "site_manager"
    | "environmental_officer"
    | "energy_manager"
    | "health_safety_officer"
    | "other";

export type MeterType =
    | "electricity"
    | "natural_gas"
    | "diesel"
    | "fuel_oil"
    | "lpg"
    | "coal"
    | "water"
    | "steam"
    | "heat"
    | "other";

export type MeterStatus = "active" | "inactive" | "decommissioned";

export type SubUnitStatus = "active" | "inactive" | "decommissioned";

export type SubUnitType =
    | "raw_material_handling"
    | "coke_oven"
    | "sinter_plant"
    | "pellet_plant"
    | "lime_dolo_plant"
    | "blast_furnace"
    | "dri_plant"
    | "ferro_alloy_plant"
    | "steel_melt_shop"
    | "rolling_mill"
    | "power_plant"
    | "utilities"
    | "auxiliary"
    | "other"
    | "production_line"
    | "process_unit"
    | "boiler_house"
    | "building_block"
    | "warehouse_bay"
    | "office_section"
    | "data_hall";

export const FACILITY_TYPE_LABELS: Record<FacilityType, string> = {
    manufacturing: "Manufacturing",
    office: "Office",
    warehouse: "Warehouse",
    data_center: "Data Center",
    retail: "Retail",
    laboratory: "Laboratory",
    transport_hub: "Transport Hub",
    power_plant: "Power Plant",
    agricultural: "Agricultural",
    other: "Other",
};

export const FACILITY_STATUS_LABELS: Record<FacilityStatus, string> = {
    active: "Operational",
    inactive: "Inactive",
    under_construction: "Under Construction",
    decommissioned: "Decommissioned",
};

export const LEASE_TYPE_LABELS: Record<LeaseType, string> = {
    owned: "Owned",
    finance_lease: "Finance Lease",
    operating_lease: "Operating Lease",
    co_located: "Co-Located",
    joint_venture: "Joint Venture",
};

export const LOCATION_PRECISION_LABELS: Record<LocationPrecision, string> = {
    rooftop: "Rooftop (Exact Search)",
    range_interpolated: "Range Interpolated",
    geometric_center: "Geometric Center",
    approximate: "Approximate",
    manual: "Manual Pin Drop",
};

export const CONTACT_ROLE_LABELS: Record<FacilityContactRole, string> = {
    site_manager: "Site Manager",
    environmental_officer: "Environmental Officer",
    energy_manager: "Energy Manager",
    health_safety_officer: "Health & Safety Officer",
    other: "Other",
};

export const METER_TYPE_LABELS: Record<MeterType, string> = {
    electricity: "Electricity",
    natural_gas: "Natural Gas",
    diesel: "Diesel",
    fuel_oil: "Fuel Oil",
    lpg: "LPG",
    coal: "Coal",
    water: "Water",
    steam: "Steam",
    heat: "Heat",
    other: "Other",
};

export const SUB_UNIT_TYPE_LABELS: Record<string, string> = {
    raw_material_handling: "Raw Material Handling",
    coke_oven: "Coke Oven",
    sinter_plant: "Sinter Plant",
    pellet_plant: "Pellet Plant",
    lime_dolo_plant: "Lime & Dolo Plant",
    blast_furnace: "Blast Furnace",
    dri_plant: "DRI Plant",
    ferro_alloy_plant: "Ferro Alloy Plant",
    steel_melt_shop: "Steel Melt Shop",
    rolling_mill: "Rolling Mill",
    power_plant: "Power Plant",
    utilities: "Utilities",
    auxiliary: "Auxiliary",
    production_line: "Production Line",
    process_unit: "Process Unit",
    boiler_house: "Boiler House",
    building_block: "Building Block",
    warehouse_bay: "Warehouse Bay",
    office_section: "Office Section",
    data_hall: "Data Hall",
    other: "Other",
};

export function formatSubUnitTypeLabel(
    subUnitType?: string | null,
    customSubUnitType?: string | null,
): string {
    if (!subUnitType) return "Sub-Unit";
    const normalizedType = subUnitType.toLowerCase();
    if (normalizedType === "other") {
        return customSubUnitType && customSubUnitType.trim()
            ? `Other (${customSubUnitType.trim()})`
            : "Other";
    }
    return SUB_UNIT_TYPE_LABELS[normalizedType] || subUnitType.replace(/_/g, " ");
}

export function formatFacilityTypeLabel(type?: string | null): string {
    if (!type) return "Unknown";
    const key = type.toLowerCase() as FacilityType;
    return FACILITY_TYPE_LABELS[key] || type.replace(/_/g, " ");
}

// ==========================================
// PAGINATION & QUERY PARAMS
// ==========================================

export interface PaginationMeta {
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
    has_next: boolean;
    has_prev: boolean;
}

export interface FacilityListQueryParams {
    active_only?: boolean;
    facility_status?: FacilityStatus | string;
    facility_type?: FacilityType | string;
    country_code?: string;
    is_reporting_boundary?: boolean;
    has_coordinates?: boolean;
    search?: string;
    page?: number;
    page_size?: number;
    sort_by?:
        | "name"
        | "facility_code"
        | "city"
        | "country"
        | "facility_status"
        | "created_at"
        | "updated_at";
    sort_order?: "asc" | "desc";
}

export interface FacilityMapQueryParams {
    active_only?: boolean;
    facility_status?: FacilityStatus | string;
    facility_type?: FacilityType | string;
    has_coordinates?: boolean;
    is_reporting_boundary?: boolean;
}

// ==========================================
// SUB-RESOURCES DTOs & DOMAIN MODELS
// ==========================================

export type FacilitySubUnitDto = {
    id: string;
    facility_id?: string;
    name: string;
    sub_unit_code: string;
    description?: string | null;
    sub_unit_type: SubUnitType | string;
    custom_sub_unit_type?: string | null;
    status: SubUnitStatus | string;
    floor_area?: number | string | null;
    floor_area_unit?: string | null;
    is_active: boolean;
    created_at?: string;
    updated_at?: string;
};

export type FacilitySubUnit = {
    id: string;
    facilityId: string;
    name: string;
    subUnitCode: string;
    description?: string | null;
    subUnitType: SubUnitType;
    customSubUnitType?: string | null;
    status: SubUnitStatus;
    floorArea?: number | null;
    floorAreaUnit?: string | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
};

export interface FacilityContactDto {
    id: string;
    facility_id?: string;
    full_name: string;
    role: FacilityContactRole | string;
    job_title?: string | null;
    email?: string | null;
    phone?: string | null;
    is_primary: boolean;
    is_active: boolean;
    created_at?: string;
    updated_at?: string;
}

export interface FacilityContact {
    id: string;
    facilityId: string;
    fullName: string;
    role: FacilityContactRole;
    jobTitle: string | null;
    email: string | null;
    phone: string | null;
    isPrimary: boolean;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface FacilityMeterDto {
    id: string;
    facility_id?: string;
    sub_unit_id?: string | null;
    name: string;
    meter_identifier: string;
    serial_number?: string | null;
    description?: string | null;
    meter_type: MeterType | string;
    meter_status: MeterStatus | string;
    installed_on?: string | null;
    decommissioned_on?: string | null;
    is_active: boolean;
    created_at?: string;
    updated_at?: string;
}

export interface FacilityMeter {
    id: string;
    facilityId: string;
    subUnitId: string | null;
    name: string;
    meterIdentifier: string;
    serialNumber: string | null;
    description: string | null;
    meterType: MeterType;
    meterStatus: MeterStatus;
    installedOn: string | null;
    decommissionedOn: string | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
}

// ==========================================
// FACILITY DTOs & DOMAIN MODELS
// ==========================================

export type FacilityDto = {
    id: string;
    created_at: string;
    updated_at: string;
    tenant_id: string;
    name: string;
    facility_code?: string;
    slug?: string;
    description?: string | null;
    facility_type: string;
    operational_control?: boolean;
    financial_control?: boolean;
    ownership_percent?: number | string | null;
    facility_status?: string;

    country: string;
    country_code?: string | null;
    state?: string | null;
    city: string;
    address_line_1: string;
    address_line_2?: string | null;
    postal_code?: string | null;
    timezone?: string;
    latitude?: number | string | null;
    longitude?: number | string | null;
    map_place_id?: string | null;
    formatted_address?: string | null;
    location_precision?: LocationPrecision | string | null;
    geocoded_at?: string | null;

    operational_since?: string | null;
    operational_until?: string | null;
    floor_area?: number | string | null;
    floor_area_unit?: string | null;
    employee_count?: number | null;

    electricity_grid_region?: string | null;
    default_electricity_source_id?: string | null;
    utility_provider?: string | null;
    lease_type?: LeaseType | string | null;
    is_reporting_boundary?: boolean;
    production_capacity?: number | string | null;
    production_capacity_unit?: string | null;
    annual_operating_hours?: number | string | null;
    industry_sector_code?: string | null;
    certifications?: string[] | null;
    external_erp_id?: string | null;

    scope1_enabled?: boolean | null;
    scope2_enabled?: boolean | null;
    scope3_enabled?: boolean | null;
    is_active?: boolean;
    sub_units?: FacilitySubUnitDto[];
};

export interface FacilityDetailDto extends FacilityDto {
    contacts?: FacilityContactDto[];
    meters?: FacilityMeterDto[];
    sub_units?: FacilitySubUnitDto[];
}

export interface FacilityMapItemDto {
    id: string;
    name: string;
    facility_code: string;
    slug: string;
    facility_type: FacilityType | string;
    facility_status: FacilityStatus | string;
    country: string;
    country_code: string | null;
    city: string;
    formatted_address: string | null;
    latitude: string | number | null;
    longitude: string | number | null;
    map_place_id: string | null;
    location_precision: LocationPrecision | string | null;
    is_reporting_boundary: boolean;
    is_active: boolean;
}

export type Facility = {
    id: string;
    createdAt: string;
    updatedAt: string;
    tenantId: string;
    name: string;
    facilityCode: string;
    slug: string;
    description: string | null;
    facilityType: string;
    operationalControl: boolean;
    financialControl: boolean;
    ownershipPercent: number;
    facilityStatus: string;

    country: string;
    countryCode: string | null;
    state: string | null;
    city: string;
    addressLine1: string;
    addressLine2: string | null;
    postalCode: string | null;
    timezone: string;
    latitude: number | null;
    longitude: number | null;
    mapPlaceId: string | null;
    formattedAddress: string | null;
    locationPrecision: LocationPrecision | null;
    geocodedAt: string | null;

    operationalSince: string | null;
    operationalUntil: string | null;
    floorArea: number | null;
    floorAreaUnit: string | null;
    employeeCount: number | null;

    electricityGridRegion: string | null;
    defaultElectricitySourceId: string | null;
    utilityProvider: string | null;
    leaseType: LeaseType | null;
    isReportingBoundary: boolean;
    productionCapacity: number | null;
    productionCapacityUnit: string | null;
    annualOperatingHours: number | null;
    industrySectorCode: string | null;
    certifications: string[];
    externalErpId: string | null;

    scope1Enabled: boolean | null;
    scope2Enabled: boolean | null;
    scope3Enabled: boolean | null;
    isActive: boolean;
    subUnits?: FacilitySubUnit[];
};

export interface FacilityDetail extends Facility {
    contacts: FacilityContact[];
    meters: FacilityMeter[];
    subUnits: FacilitySubUnit[];
}

export interface FacilityMapItem {
    id: string;
    name: string;
    facilityCode: string;
    slug: string;
    facilityType: FacilityType | string;
    facilityStatus: FacilityStatus | string;
    country: string;
    countryCode: string | null;
    city: string;
    formattedAddress: string | null;
    latitude: number | null;
    longitude: number | null;
    mapPlaceId: string | null;
    locationPrecision: LocationPrecision | null;
    isReportingBoundary: boolean;
    isActive: boolean;
}

export interface PaginatedFacilitiesResult {
    items: Facility[];
    pagination: PaginationMeta;
}

export type FacilitiesApiResponse<T = FacilityDto[]> = {
    success: boolean;
    status_code: number;
    message: string;
    data: T;
    error: unknown | null;
    method: string;
    path: string;
    timestamp: string;
};

export type FacilitySubUnitsApiResponse<T = FacilitySubUnitDto[]> = {
    status: string;
    message: string;
    data: T;
};

// ==========================================
// MUTATION PAYLOADS
// ==========================================

export type CreateSubUnitPayload = {
    name: string;
    sub_unit_code?: string;
    sub_unit_type?: SubUnitType | string;
    custom_sub_unit_type?: string | null;
    description?: string | null;
    floor_area?: number | string | null;
    floor_area_unit?: string | null;
};

export type UpdateSubUnitPayload = {
    name?: string;
    sub_unit_code?: string;
    sub_unit_type?: SubUnitType | string;
    custom_sub_unit_type?: string | null;
    status?: SubUnitStatus;
    description?: string | null;
    floor_area?: number | string | null;
    floor_area_unit?: string | null;
    is_active?: boolean;
};

export interface CreateContactPayload {
    fullName: string;
    role: FacilityContactRole;
    jobTitle?: string | null;
    email?: string | null;
    phone?: string | null;
    isPrimary?: boolean;
}

export type UpdateContactPayload = Partial<CreateContactPayload> & {
    isActive?: boolean;
};

export interface CreateMeterPayload {
    name: string;
    meterIdentifier: string;
    serialNumber?: string | null;
    description?: string | null;
    meterType: MeterType;
    installedOn?: string | null;
    decommissionedOn?: string | null;
}

export type UpdateMeterPayload = Partial<CreateMeterPayload> & {
    meterStatus?: MeterStatus;
    isActive?: boolean;
};

export type CreateFacilityPayload = {
    name: string;
    facilityType: string;
    country: string;
    city: string;
    addressLine1: string;
    facilityCode?: string | null;
    description?: string | null;
    ownershipPercent?: number | string | null;

    countryCode?: string | null;
    state?: string | null;
    addressLine2?: string | null;
    postalCode?: string | null;
    timezone?: string;
    latitude?: number | string | null;
    longitude?: number | string | null;
    mapPlaceId?: string | null;
    formattedAddress?: string | null;
    locationPrecision?: LocationPrecision | null;

    operationalSince?: string | null;
    operationalUntil?: string | null;
    floorArea?: number | string | null;
    floorAreaUnit?: string | null;
    employeeCount?: number | string | null;

    electricityGridRegion?: string | null;
    defaultElectricitySourceId?: string | null;
    utilityProvider?: string | null;
    leaseType?: LeaseType | null;
    isReportingBoundary?: boolean;
    productionCapacity?: number | string | null;
    productionCapacityUnit?: string | null;
    annualOperatingHours?: number | string | null;
    industrySectorCode?: string | null;
    certifications?: string[] | null;
    externalErpId?: string | null;

    scope1Enabled?: boolean | null;
    scope2Enabled?: boolean | null;
    scope3Enabled?: boolean | null;
};

export type UpdateFacilityPayload = Partial<CreateFacilityPayload> & {
    facilityStatus?: FacilityStatus | null;
    isActive?: boolean | null;
};
