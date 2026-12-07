import type {
    APIErrorBody,
    APIErrorValidationItem,
    APIResponseEnvelope,
} from "@/lib/utils/error";

// ==========================================
// PRIMITIVES & ENUMS (1:1 BACKEND CONTRACT)
// ==========================================

export type UUID = string;
export type ISODate = string; // "YYYY-MM-DD"
export type ISODateTime = string; // UTC ISO-8601 string

export type CBAMSector = "iron_and_steel" | "Iron and Steel";
export type CBAMGoodsNature = "simple" | "complex";
export type CBAMGreenhouseGas = "CO2" | "N2O" | "PFC";
export type CBAMStreamMethod = "Combustion" | "Process emissions" | "Mass Balance";
export type CBAMActivityUnit = "t" | "1000Nm3";
export type CBAMEmissionFactorUnit = "tCO2/TJ" | "tCO2/t" | "tCO2/1000Nm3";
export type CBAMBoundaryMode = "DIRECT" | "BUBBLE";
export type CBAMCEMSGasType = "CO2" | "N2O";
export type CBAMDataSourceType = "Measured" | "Default" | "Unknown";

export type CBAMErrorCode =
    | "AUTH_REQUIRED"
    | "AUTH_INVALID_CREDENTIALS"
    | "AUTH_TOKEN_EXPIRED"
    | "AUTH_SESSION_REVOKED"
    | "AUTH_PERMISSION_DENIED"
    | "FORBIDDEN"
    | "TENANT_NOT_FOUND"
    | "CBAM_CATEGORY_NOT_FOUND"
    | "CBAM_CN_CODE_NOT_FOUND"
    | "CBAM_INSTALLATION_NOT_FOUND"
    | "CBAM_SOURCE_STREAM_NOT_FOUND"
    | "CBAM_CEMS_SOURCE_NOT_FOUND"
    | "CBAM_CEMS_SLOT_CONFLICT"
    | "CBAM_CEMS_SLOT_CAPACITY_EXCEEDED"
    | "CBAM_IPCC_FUEL_NOT_FOUND"
    | "CBAM_SLOT_CONFLICT"
    | "VALIDATION_ERROR"
    | "CBAM_VALIDATION_ERROR"
    | "CBAM_SLOT_CAPACITY_EXCEEDED"
    | "CBAM_TEMPLATE_NOT_FOUND"
    | "INTERNAL_SERVER_ERROR";

// Re-export standard error/envelope shapes matching backend APIResponse<T>
export type APIValidationErrorItem = APIErrorValidationItem;
export type APIError = APIErrorBody;
export type CBAMApiResponse<T> = APIResponseEnvelope<T>;

// ==========================================
// CATALOG DTOs
// ==========================================

export interface CBAMQualifyingParamField {
    key: string;
    label: string;
    type: "decimal" | "enum" | "string" | "percent" | "non_negative_decimal";
    unit?: string | null;
    min?: number | null;
    max?: number | null;
    max_length?: number | null;
    options?: string[];
    required: boolean;
}

export interface CBAMCategorySummary {
    id: UUID;
    name: string;
    slug: string;
    sector: CBAMSector | string;
    goods_nature: CBAMGoodsNature;
    covered_gases: CBAMGreenhouseGas[] | string[];
    direct_emissions_applicable: boolean;
    indirect_emissions_applicable: boolean;
    production_unit: string;
    production_routes: string[];
    requires_precursors: boolean;
    possible_precursor_ids: UUID[];
    qualifying_parameters_schema?: CBAMQualifyingParamField[];
    default_see_values?: Record<string, unknown> | null;
    description: string | null;
    is_active: boolean;
}

export interface CBAMCategoryDetailResponse extends CBAMCategorySummary {
    possible_precursors: CBAMCategorySummary[];
}

export type CBAMCategory = CBAMCategorySummary & {
    possible_precursors?: CBAMCategorySummary[];
};

export interface CBAMProductionRoutesResponse {
    category_id: UUID;
    category_name: string;
    production_routes: string[];
}

export interface CBAMProductNamesResponse {
    category_id: UUID;
    category_name: string;
    product_names: string[];
}

export interface CBAMSpecificationOption {
    id: UUID;
    cn_code: string;
    unspaced_cn_code?: string;
    cn_level?: 4 | 6 | 8;
    is_customs_declarable?: boolean;
    product_name: string;
    specification: string;
    full_description: string;
}

export interface CBAMSpecificationsResponse {
    category_id: UUID;
    category_name: string;
    product_name: string;
    specifications: CBAMSpecificationOption[];
}

export interface CBAMCNCodeDetail {
    id: UUID;
    category_id: UUID;
    category_name: string | null;
    category_slug: string | null;
    product_name: string;
    specification: string;
    cn_code: string;
    unspaced_cn_code?: string;
    cn_level?: 4 | 6 | 8;
    is_customs_declarable?: boolean;
    full_description: string;
    is_active: boolean;
}

export type CBAMCNDetails = CBAMSpecificationOption &
    Partial<Pick<CBAMCNCodeDetail, "category_id" | "category_name" | "category_slug" | "is_active">>;

export interface CBAMCurrencyOption {
    code: string;
    name: string;
}

export interface CBAMCurrenciesResponse {
    total: number;
    currencies: CBAMCurrencyOption[];
}

export interface CBAMConstantsResponse {
    data_quality_options: string[];
    default_justification_options: string[];
    data_verification_options: string[];
    electricity_ef_sources: string[];
    precursor_source_options: CBAMDataSourceType[];
    reducing_agent_options: string[];
    carbon_price_types: string[];
    rebate_types: string[];
    cems_gas_types: CBAMCEMSGasType[];
    monitoring_approaches: CBAMStreamMethod[];
    ef_natural_gas_tco2_per_tj: number;
    waste_gas_export_credit_factor: number;
    gwp_n2o: number;
    chp_default_heat_efficiency: number;
    chp_default_elec_efficiency: number;
    chp_ref_heat_efficiency: number;
    chp_ref_elec_efficiency: number;
}

export interface CBAMCountryOption {
    code: string; // ISO 3166-1 alpha-2 uppercase, e.g. "IN"
    name: string; // Official CBAM English country name, e.g. "India"
}

export type CBAMCountry = CBAMCountryOption;

export interface CBAMCountriesResponse {
    total: number;
    countries: CBAMCountryOption[];
}

export interface CBAMFuelProfileOption {
    id: UUID;
    net_cv_gj_per_tonne: number | null;
    net_cv_kwh_per_tonne: number | null;
    net_cv_kwh_per_litre: number | null;
    gross_cv_gj_per_tonne: number | null;
    gross_cv_kwh_per_tonne: number | null;
    gross_cv_kwh_per_litre: number | null;
    density_kg_per_metre_cube: number | null;
    density_litres_per_tonne: number | null;
    density_kg_per_litre: number | null;
    density_tonne_per_litre: number | null;
}

export interface CBAMFuelDetailOption {
    id: UUID;
    name: string;
    slug: string | null;
    category_id: UUID | null;
    category_name: string | null;
    type: string | null;
    factor_type: string | null;
    description: string | null;
    renewable: boolean | null;
}

export interface CBAMIPCCFuelOption {
    id: UUID;
    fuel_id: UUID;
    fuel_name: string;
    unit_id: UUID;
    unit_name: string;
    unit_symbol: string;
    kg_co2e: number;
    kg_co2e_of_co2: number | null;
    default_ef_tco2_per_unit: number;
    fuel_details: CBAMFuelDetailOption | null;
    fuel_profile: CBAMFuelProfileOption | null;
}

export type CBAMIPCCFuel = CBAMIPCCFuelOption;
export type CBAMIPCCFuelProfile = CBAMFuelProfileOption;
export type CBAMIPCCFuelDetails = CBAMFuelDetailOption;

// ==========================================
// INSTALLATION DTOs
// ==========================================

export interface CBAMInstallationGoodInput {
    slot_number: number; // 1..10
    category_id: UUID;
    production_routes?: string[]; // 0..6 items
}

export interface CBAMInstallationGoodResponse {
    id: UUID;
    installation_id: UUID;
    slot_number: number;
    category_id: UUID;
    category_name: string | null;
    category_slug: string | null;
    production_routes: string[];
}

export type CBAMInstallationGood = CBAMInstallationGoodInput & Partial<CBAMInstallationGoodResponse>;

export interface CBAMProductionProcessInput {
    process_id: string; // "P1".."P10"
    name: string; // 1..255 chars
    target_category_id: UUID;
    boundary_mode?: CBAMBoundaryMode;
    included_precursor_ids?: UUID[]; // [] if DIRECT; 1..6 if BUBBLE
}

export interface CBAMProductionProcessResponse {
    id: UUID;
    installation_id: UUID;
    process_id: string;
    name: string;
    target_category_id: UUID;
    target_category_name: string | null;
    target_category_slug: string | null;
    boundary_mode: CBAMBoundaryMode;
    included_precursor_ids: UUID[];
}

export type CBAMProductionProcess = CBAMProductionProcessInput & Partial<CBAMProductionProcessResponse>;

export interface CBAMPurchasedPrecursorInput {
    precursor_id: string; // "PP1".."PP20"
    name: string; // 1..255 chars
    category_id: UUID;
    country_code: string; // 2-letter ISO alpha-2
    production_routes?: string[]; // 0..5 items
}

export interface CBAMPurchasedPrecursorResponse {
    id: UUID;
    installation_id: UUID;
    precursor_id: string;
    name: string;
    category_id: UUID;
    category_name: string | null;
    category_slug: string | null;
    country_code: string;
    country_name: string | null;
    production_routes: string[];
}

export type CBAMPurchasedPrecursor = CBAMPurchasedPrecursorInput & Partial<CBAMPurchasedPrecursorResponse>;

export interface CBAMInstallationCreate {
    start_date: ISODate;
    end_date: ISODate; // >= start_date
    reporting_period_id?: UUID | null;

    installation_name_english: string;
    installation_name_local?: string | null;
    street_number: string;
    economic_activity?: string | null;
    post_code: string;
    po_box?: string | null;
    city: string;
    country: string; // ISO alpha-2 ("IN") or official name ("India")
    unlocode: string; // ^[A-Z]{2}\s?[A-Z0-9]{3}$
    latitude: number; // -90..90
    longitude: number; // -180..180

    authorized_rep_name?: string | null;
    authorized_rep_email?: string | null;
    authorized_rep_telephone?: string | null;

    verifier_company_name?: string | null;
    verifier_street_number?: string | null;
    verifier_city?: string | null;
    verifier_post_code?: string | null;
    verifier_country?: string | null;
    verifier_rep_name?: string | null;
    verifier_rep_email?: string | null;
    verifier_rep_telephone?: string | null;
    verifier_rep_fax?: string | null;
    verifier_accreditation_member_state?: string | null;
    verifier_accreditation_body?: string | null;
    verifier_accreditation_number?: string | null;

    goods?: CBAMInstallationGoodInput[];
    processes?: CBAMProductionProcessInput[];
    purchased_precursors?: CBAMPurchasedPrecursorInput[];
    carbon_price_instrument_description?: string | null;
    additional_information?: string | null;
}

export type CBAMInstallationUpdate = Partial<CBAMInstallationCreate>;

export interface CBAMInstallationResponse {
    id: UUID;
    tenant_id: UUID;
    reporting_period_id: UUID | null;
    start_date: ISODate;
    end_date: ISODate;

    installation_name_english: string;
    installation_name_local: string | null;
    street_number: string;
    economic_activity: string | null;
    post_code: string;
    po_box: string | null;
    city: string;
    country: string;
    unlocode: string;
    latitude: number;
    longitude: number;

    authorized_rep_name: string | null;
    authorized_rep_email: string | null;
    authorized_rep_telephone: string | null;

    verifier_company_name: string | null;
    verifier_street_number: string | null;
    verifier_city: string | null;
    verifier_post_code: string | null;
    verifier_country: string | null;
    verifier_rep_name: string | null;
    verifier_rep_email: string | null;
    verifier_rep_telephone: string | null;
    verifier_rep_fax: string | null;
    verifier_accreditation_member_state: string | null;
    verifier_accreditation_body: string | null;
    verifier_accreditation_number: string | null;

    is_active: boolean;
    carbon_price_instrument_description?: string | null;
    additional_information?: string | null;
    goods: CBAMInstallationGoodResponse[];
    processes: CBAMProductionProcessResponse[];
    purchased_precursors: CBAMPurchasedPrecursorResponse[];
}

export type CBAMInstallationProfile = CBAMInstallationResponse;
export type CreateCBAMInstallationPayload = CBAMInstallationCreate;
export type UpdateCBAMInstallationPayload = CBAMInstallationUpdate;

// ==========================================
// SOURCE STREAM DTOs
// ==========================================

export interface CBAMSourceStreamCreate {
    slot_number?: number | null; // 1..75; omitted/null auto-assigns lowest free slot
    method: CBAMStreamMethod;
    name: string;
    activity_data: number | string; // non-zero finite; > 0 for Combustion
    activity_unit?: CBAMActivityUnit; // default "t"
    biomass_fraction?: number | string; // 0..100, default 0

    // Combustion & Process emissions fields
    ipcc_fuel_id?: UUID | null;
    ncv?: number | string | null;
    emission_factor?: number | string | null;
    emission_factor_unit?: CBAMEmissionFactorUnit | null;
    oxidation_factor?: number | string; // 0..100, default 100
    conversion_factor?: number | string | null; // 0..100, default 100 for Process emissions

    // Mass Balance field
    carbon_content?: number | string | null; // >= 0, tC/unit
}

export type CBAMSourceStreamUpdate = Partial<CBAMSourceStreamCreate>;
export type CBAMSourceStreamCalculatePreviewRequest = CBAMSourceStreamCreate;

export interface CBAMSourceStreamCalculatePreviewResponse {
    method: CBAMStreamMethod;
    fossil_co2_emissions: number;
    biomass_co2_emissions: number;
    energy_content_fossil_tj: number | null;
    energy_content_bio_tj: number | null;
    ncv_applied: number | null;
    emission_factor_applied: number | null;
    emission_factor_unit_applied: CBAMEmissionFactorUnit | null;
    oxidation_factor_applied: number | null;
    conversion_factor_applied?: number | null;
    carbon_content_applied: number | null;
}

export interface CBAMSourceStreamResponse {
    id: UUID;
    installation_id: UUID;
    slot_number: number; // 1..75
    method: CBAMStreamMethod;
    name: string;
    activity_data: number;
    activity_unit: CBAMActivityUnit;
    biomass_fraction: number;
    ipcc_fuel_id: UUID | null;
    ncv: number | null;
    emission_factor: number | null;
    emission_factor_unit: CBAMEmissionFactorUnit | null;
    oxidation_factor: number;
    conversion_factor?: number | null;
    carbon_content: number | null;
    fossil_co2_emissions: number;
    biomass_co2_emissions: number;
    energy_content_fossil_tj: number | null;
    energy_content_bio_tj: number | null;
    created_at: ISODateTime;
    updated_at: ISODateTime;
    ipcc_fuel_name: string | null;
}

export interface CBAMSourceStreamsBulkCreate {
    streams: CBAMSourceStreamCreate[];
}

export interface CBAMInstallationEmissionsSummary {
    installation_id: UUID;
    total_fossil_co2_emissions: number;
    total_biomass_co2_emissions: number;
    total_direct_co2_emissions: number;
    total_fossil_energy_tj: number;
    total_bio_energy_tj: number;
    stream_count: number;
    combustion_stream_count: number;
    mass_balance_stream_count: number;
}

export type CBAMSourceStream = CBAMSourceStreamResponse;
export type CreateCBAMSourceStreamPayload = CBAMSourceStreamCreate;
export type UpdateCBAMSourceStreamPayload = CBAMSourceStreamUpdate;
export type CBAMCalculatePreviewPayload = CBAMSourceStreamCalculatePreviewRequest;
export type CBAMCalculatePreviewResponse = CBAMSourceStreamCalculatePreviewResponse;
export type CBAMSourceStreamsSummary = CBAMInstallationEmissionsSummary;

// ==========================================
// PHASE 2B: CEMS SOURCES (Sheet B Section c, Slots 1..10)
// ==========================================

export interface CBAMCEMSSourceInput {
    slot_number?: number | null;
    name: string;
    ghg_type: CBAMCEMSGasType;
    biomass_fraction: number;
    hourly_ghg_conc_g_per_nm3: number;
    hours_operating: number;
    hourly_flue_gas_flow_1000nm3_per_h: number;
}

export interface CBAMCEMSSourceUpdate {
    slot_number?: number | null;
    name?: string | null;
    ghg_type?: CBAMCEMSGasType | null;
    biomass_fraction?: number | null;
    hourly_ghg_conc_g_per_nm3?: number | null;
    hours_operating?: number | null;
    hourly_flue_gas_flow_1000nm3_per_h?: number | null;
}

export interface CBAMCEMSSourcePreviewResponse {
    ghg_type: CBAMCEMSGasType;
    annual_flue_gas_1000nm3: number;
    gwp_factor: number;
    fossil_co2e_emissions: number;
    biomass_co2e_emissions: number;
}

export interface CBAMCEMSSourceResponse extends CBAMCEMSSourcePreviewResponse {
    id: UUID;
    installation_id: UUID;
    slot_number: number;
    name: string;
    biomass_fraction: number;
    hourly_ghg_conc_g_per_nm3: number;
    hours_operating: number;
    hourly_flue_gas_flow_1000nm3_per_h: number;
    created_at: ISODateTime;
    updated_at: ISODateTime;
}

// ==========================================
// PHASE 2C: SHEET C — EMISSIONS & ENERGY BALANCE
// ==========================================

export interface CBAMEmissionsEnergyUpdate {
    manual_total_fuel_input_tj?: number | null;
    direct_fuel_cbam_tj?: number | null;
    fuel_for_electricity_tj?: number | null;
    direct_fuel_non_cbam_tj?: number | null;
    manual_co2_tco2e?: number | null;
    manual_biomass_tco2e?: number | null;
    manual_n2o_tco2e?: number | null;
    total_indirect_emissions_tco2e?: number | null;
    predominant_data_quality?: string | null;
    default_values_justification?: string | null;
    quality_assurance?: string | null;
}

export interface CBAMEmissionsEnergyResponse {
    installation_id: UUID;
    id: UUID | null;
    auto_total_fuel_input_tj: number;
    manual_total_fuel_input_tj: number | null;
    effective_total_fuel_input_tj: number;
    direct_fuel_cbam_tj: number | null;
    fuel_for_electricity_tj: number | null;
    direct_fuel_non_cbam_tj: number | null;
    rest_fuel_tj: number;
    auto_co2_tco2e: number;
    auto_biomass_tco2e: number;
    auto_n2o_tco2e: number;
    manual_co2_tco2e: number | null;
    manual_biomass_tco2e: number | null;
    manual_n2o_tco2e: number | null;
    effective_co2_tco2e: number;
    effective_biomass_tco2e: number;
    effective_n2o_tco2e: number;
    total_direct_emissions_tco2e: number;
    total_indirect_emissions_tco2e: number | null;
    total_emissions_tco2e: number;
    calculation_based_tco2e: number;
    measurement_based_tco2e: number;
    other_residual_tco2e: number;
    predominant_data_quality: string | null;
    default_values_justification: string | null;
    quality_assurance: string | null;
    updated_at: ISODateTime | null;
}

export interface CBAMEmissionsEnergyPrefillResponse {
    reporting_period_id: UUID | null;
    fuel_activity_count: number;
    electricity_activity_count: number;
    suggested_scope1_tco2e: number;
    suggested_scope2_tco2e: number;
    suggested_electricity_mwh: number;
}

// ==========================================
// PHASE 3: SHEET D (PROCESSES) & SHEET E (PURCHASED PRECURSORS)
// ==========================================

export interface CBAMRouteAmountItem {
    route_name: string;
    amount_tonnes: number;
}

export interface CBAMProcessAllocationItem {
    target_process_id: string;
    amount_tonnes: number;
}

export interface CBAMProcessEmissionDataInput {
    route_production_amounts?: CBAMRouteAmountItem[];
    produced_for_market_tonnes?: number;
    consumed_in_other_processes?: CBAMProcessAllocationItem[];
    consumed_for_non_cbam_tonnes?: number;
    measurable_heat_applicable?: boolean;
    waste_gases_applicable?: boolean;
    directly_attributable_emissions_tco2e?: number;
    heat_imported_tj?: number;
    heat_exported_tj?: number;
    heat_imported_ef_tco2_per_tj?: number;
    heat_exported_ef_tco2_per_tj?: number;
    waste_gas_imported_tj?: number;
    waste_gas_exported_tj?: number;
    waste_gas_imported_ef_tco2_per_tj?: number | null;
    waste_gas_exported_ef_tco2_per_tj?: number | null;
    electricity_consumed_mwh?: number;
    electricity_ef_tco2_per_mwh?: number;
    electricity_ef_source?: string | null;
    electricity_exported_mwh?: number;
    electricity_exported_ef_tco2_per_mwh?: number;
}

export interface CBAMProcessEmissionBulkItem extends CBAMProcessEmissionDataInput {
    process_id: string;
}

export interface CBAMProcessEmissionBulkUpdate {
    processes: CBAMProcessEmissionBulkItem[];
}

export interface CBAMProcessEmissionDataResponse {
    id: UUID | null;
    installation_id: UUID;
    process_ref_id: UUID;
    process_id: string;
    process_name: string;
    target_category_id: UUID;
    target_category_name: string | null;
    boundary_mode: string;
    route_production_amounts: CBAMRouteAmountItem[];
    total_production_tonnes: number;
    produced_for_market_tonnes: number;
    market_share_pct: number;
    consumed_in_other_processes: CBAMProcessAllocationItem[];
    consumed_for_non_cbam_tonnes: number;
    control_balance_tonnes: number;
    measurable_heat_applicable: boolean;
    waste_gases_applicable: boolean;
    indirect_emissions_applicable: boolean;
    directly_attributable_emissions_tco2e: number;
    heat_imported_tj: number;
    heat_exported_tj: number;
    heat_imported_ef_tco2_per_tj: number;
    heat_exported_ef_tco2_per_tj: number;
    net_heat_emissions_tco2e: number;
    waste_gas_imported_tj: number;
    waste_gas_exported_tj: number;
    waste_gas_imported_ef_tco2_per_tj: number | null;
    waste_gas_exported_ef_tco2_per_tj: number | null;
    net_waste_gas_emissions_tco2e: number;
    electricity_consumed_mwh: number;
    electricity_ef_tco2_per_mwh: number;
    electricity_ef_source: string | null;
    electricity_exported_mwh: number;
    electricity_exported_ef_tco2_per_mwh: number;
    electricity_exported_credit_tco2e: number;
    attributed_direct_emissions_tco2e: number;
    attributed_indirect_emissions_tco2e: number;
    updated_at: ISODateTime | null;
}

export interface CBAMPurchasedPrecursorDataInput {
    route_purchased_amounts?: CBAMRouteAmountItem[];
    consumed_in_processes?: CBAMProcessAllocationItem[];
    consumed_other_tonnes?: number;
    see_direct_tco2e_per_t?: number;
    see_direct_source?: CBAMDataSourceType;
    specific_electricity_mwh_per_t?: number;
    elec_cons_source?: CBAMDataSourceType;
    electricity_ef_tco2_per_mwh?: number;
    electricity_ef_source?: string;
    default_values_justification?: string | null;
}

export interface CBAMPurchasedPrecursorBulkItem extends CBAMPurchasedPrecursorDataInput {
    precursor_id: string;
}

export interface CBAMPurchasedPrecursorBulkUpdate {
    precursors: CBAMPurchasedPrecursorBulkItem[];
}

export interface CBAMPurchasedPrecursorDataResponse {
    id: UUID | null;
    installation_id: UUID;
    precursor_ref_id: UUID;
    precursor_id: string;
    precursor_name: string;
    category_id: UUID;
    category_name: string | null;
    country_code: string;
    route_purchased_amounts: CBAMRouteAmountItem[];
    total_purchased_tonnes: number;
    consumed_in_processes: CBAMProcessAllocationItem[];
    consumed_other_tonnes: number;
    control_balance_tonnes: number;
    see_direct_tco2e_per_t: number;
    see_direct_source: CBAMDataSourceType;
    specific_electricity_mwh_per_t: number;
    elec_cons_source: CBAMDataSourceType;
    electricity_ef_tco2_per_mwh: number;
    electricity_ef_source: string;
    see_indirect_tco2e_per_t: number;
    default_values_justification: string | null;
    updated_at: ISODateTime | null;
}

// ==========================================
// PHASE 4: SHEET F — CHP TOOL & CARBON PRICE PREVIEW
// ==========================================

export interface CBAMCHPUnitInput {
    unit_name?: string;
    fuel_input_tj?: number | null;
    heat_output_tj?: number | null;
    electricity_output_mwh?: number | null;
    fuel_emissions_tco2?: number | null;
    flue_gas_cleaning_tco2?: number | null;
    default_heat_efficiency?: number;
    default_elec_efficiency?: number;
    ref_heat_efficiency?: number;
    ref_elec_efficiency?: number;
}

export interface CBAMCHPUnitResponse {
    id: UUID | null;
    installation_id: UUID | null;
    unit_index: 1 | 2;
    unit_name: string;
    fuel_input_tj: number | null;
    heat_output_tj: number | null;
    electricity_output_mwh: number | null;
    electricity_output_tj: number | null;
    fuel_emissions_tco2: number | null;
    flue_gas_cleaning_tco2: number | null;
    total_chp_emissions_tco2: number | null;
    default_heat_efficiency: number;
    default_elec_efficiency: number;
    ref_heat_efficiency: number;
    ref_elec_efficiency: number;
    eta_heat: number | null;
    eta_elec: number | null;
    eta_total: number | null;
    emissions_heat_tco2: number | null;
    ef_heat_tco2_per_tj: number | null;
    emissions_elec_tco2: number | null;
    ef_elec_tco2_per_tj: number | null;
    ef_elec_tco2_per_mwh: number | null;
    fuel_heat_tj: number | null;
    fuel_elec_tj: number | null;
    updated_at: ISODateTime | null;
}

export interface CBAMCHPToolsResponse {
    chp_units: CBAMCHPUnitResponse[];
}

export interface CBAMCarbonPricePreviewItemInput {
    identifier?: string | null;
    see_total_tco2e_per_t: number;
    covered_share_pct?: number;
    carbon_price_per_tco2e: number;
    rebate_per_tco2e?: number;
}

export interface CBAMCarbonPricePreviewRequest {
    currency_code: string;
    items: CBAMCarbonPricePreviewItemInput[];
}

export interface CBAMCarbonPricePreviewItemResponse {
    identifier: string | null;
    see_total_tco2e_per_t: number;
    covered_share_pct: number;
    covered_emissions_tco2e_per_t: number;
    carbon_price_per_tco2e: number;
    rebate_per_tco2e: number;
    gross_cp_per_t_good: number;
    rebate_per_t_good: number;
    net_cp_due_per_t_good: number;
    net_cp_due_per_tco2e: number;
}

export interface CBAMCarbonPricePreviewResponse {
    currency_code: string;
    currency_name: string;
    items: CBAMCarbonPricePreviewItemResponse[];
}

// ==========================================
// PHASE 5: LEONTIEF SUMMARY_PROCESSES, SUMMARY_PRODUCTS & COMMUNICATION
// ==========================================

export interface CBAMProcessSEEResponse {
    process_ref_id: UUID;
    process_id: string;
    process_name: string;
    category_id: UUID;
    category_name: string | null;
    boundary_mode: string;
    total_production_tonnes: number;
    produced_for_market_tonnes: number;
    market_share_pct: number;
    se_direct_tco2e_per_t: number;
    se_indirect_tco2e_per_t: number;
    see_direct_tco2e_per_t: number;
    see_indirect_tco2e_per_t: number;
    see_total_tco2e_per_t: number;
    embedded_electricity_mwh_per_t: number;
    default_value_share_pct: number;
}

export interface CBAMReconciliationResponse {
    sheet_c_direct_total_tco2e: number;
    sheet_d_direct_total_tco2e: number;
    direct_difference_tco2e: number;
    sheet_c_indirect_total_tco2e: number;
    sheet_d_indirect_total_tco2e: number;
    indirect_difference_tco2e: number;
    is_reconciled: boolean;
}

export interface CBAMSummaryProcessesResponse {
    installation_id: UUID;
    carbon_price_instrument_description: string | null;
    additional_information: string | null;
    processes: CBAMProcessSEEResponse[];
    reconciliation: CBAMReconciliationResponse;
}

export interface CBAMProductDeclarationInput {
    slot_index?: number | null;
    process_id: string;
    cn_code_id: UUID;
    product_name: string;
    qualifying_parameters?: Record<string, unknown>;
    carbon_price_currency?: string | null;
    carbon_price_covered_share_pct?: number;
    carbon_price_per_tco2e?: number | null;
    carbon_price_rebate_per_tco2e?: number | null;
    carbon_price_instrument_description?: string | null;
}

export interface CBAMProductDeclarationResponse {
    id: UUID;
    installation_id: UUID;
    slot_index: number;
    process_ref_id: UUID;
    process_id: string;
    process_name: string;
    process_formatted_name: string;
    cn_code_id: UUID;
    cn_code: string;
    unspaced_cn_code: string;
    cn_description: string;
    category_id: UUID;
    category_name: string | null;
    product_name: string;
    qualifying_parameters: Record<string, unknown>;
    see_direct_tco2e_per_t: number;
    see_indirect_tco2e_per_t: number;
    see_total_tco2e_per_t: number;
    embedded_electricity_mwh_per_t: number;
    default_value_share_pct: number;
    carbon_price_currency: string | null;
    carbon_price_covered_share_pct: number;
    carbon_price_per_tco2e: number | null;
    carbon_price_rebate_per_tco2e: number | null;
    net_carbon_price_due_per_t_good: number | null;
    carbon_price_instrument_description: string | null;
    updated_at: ISODateTime | null;
}

export interface CBAMSummaryCommunicationResponse {
    installation_id: UUID;
    installation_name_english: string;
    country: string;
    unlocode: string;
    start_date: ISODate;
    end_date: ISODate;
    data_quality_statement: string | null;
    default_values_justification: string | null;
    data_verification_status: string | null;
    summary_processes: CBAMSummaryProcessesResponse;
    products: CBAMProductDeclarationResponse[];
}
