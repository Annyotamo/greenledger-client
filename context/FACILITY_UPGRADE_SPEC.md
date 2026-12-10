# Facility Module — Complete Architecture, Upgrade Changelog & Frontend API Specification

> **Audience:** Frontend Engineering & AI Integration Agents  
> **Backend Base Prefix:** `/api/v1`  
> **Facility Router Prefix:** `/api/v1/tenant/facility`  
> **Auth:** `Authorization: Bearer <access_token>` (tenant-scoped JWT + active session)  
> **RBAC Feature Key:** `facilities` (`FeatureKey.FACILITIES`)

---

## 1. Summary of Backend Changes Implemented

### 1.1 Data Consistency, Security & State Machine Fixes
1. **Soft-Delete Filtering (`is_deleted == False`):**
   - `FacilityRepository` now filters `Facility.is_deleted == False` on all lookups, counts, and listings.
   - `GET /tenant/facility/{facility_id}` (`FacilityDetailResponse`) excludes soft-deleted `contacts`, `meters`, and `sub_units`.
2. **Tenant Plan Limit Enforcement (`max_facilities`):**
   - `POST /tenant/facility` enforces `tenant.max_facilities` against active facilities. Exceeding it returns `403 Forbidden` (`FACILITY_LIMIT_EXCEEDED`).
3. **Collision-Free `facility_code` Auto-Generation:**
   - When `facility_code` is omitted on create, `_generate_facility_code()` inspects all non-deleted `facility_code` values for the tenant and picks the next unused `{TENANT_ABBR}-{NNN}` code.
4. **Partial Update (`PATCH`) Semantics (`exclude_unset=True`):**
   - `PATCH /tenant/facility/{facility_id}` now uses `payload.model_dump(exclude_unset=True)`.
   - Sending `null` explicitly (e.g., `{ "operational_until": null, "scope1_enabled": null }`) **clears** the field in the database (reverting `scope*_enabled` to tenant inheritance). Omitting a key leaves it untouched.
   - Changing `facility_code` now properly persists the regenerated `slug` as well.
   - `ownership_percent`, `operational_since`/`operational_until`, `floor_area`/`floor_area_unit`, `latitude`/`longitude`, and `production_capacity`/`production_capacity_unit` are validated against the **merged** state (existing DB row + incoming patch), returning `422` `FACILITY_VALIDATION_ERROR` instead of `500`.
5. **`facility_status` ↔ `is_active` State Machine:**
   - `ACTIVE` → `is_active = true`
   - `INACTIVE` / `UNDER_CONSTRUCTION` / `DECOMMISSIONED` → `is_active = false`
   - `DECOMMISSIONED` is **terminal**: transitioning from `DECOMMISSIONED` to any other status (or setting `is_active = true`) returns `422` (`FACILITY_INVALID_STATUS_TRANSITION`).
   - Transitioning to `DECOMMISSIONED` is blocked with `409` (`FACILITY_HAS_ACTIVE_ENTRIES`) if the facility has fuel/electricity activities in an `open` reporting period.
6. **IANA Timezone Validation:**
   - `timezone` is validated against `zoneinfo.available_timezones() | {"UTC"}`. Invalid timezones return `422`.
7. **RBAC on All Sub-Resource Endpoints:**
   - All 14 `/contacts`, `/meters`, and `/sub-units` routes now enforce `require_read(FeatureKey.FACILITIES)` on `GET` and `require_write(FeatureKey.FACILITIES)` on `POST` / `PATCH` / `DELETE`.
8. **New Soft-Delete Endpoint:**
   - Added `DELETE /api/v1/tenant/facility/{facility_id}` (blocked with `409` `FACILITY_HAS_ACTIVE_ENTRIES` if open-period activities exist).

---

### 1.2 Provider-Agnostic Map & Geospatial Support (Ola Maps / Google Maps / Mapbox)
New fields added to `Facility` (`alembic/versions/p1e2f3g4h5i6_add_facility_geospatial_fields.py`):

| Column | Type | Nullable | Constraints / Behavior |
|---|---|---|---|
| `country_code` | `String(2)` | `true` | ISO 3166-1 alpha-2 (e.g. `"IN"`, `"US"`). Normalized to uppercase; `""` → `null`. |
| `latitude` | `Numeric(9, 6)` | `true` | `-90` to `90`. Floats/strings quantized to 6 decimal places. Must be paired with `longitude`. |
| `longitude` | `Numeric(9, 6)` | `true` | `-180` to `180`. Floats/strings quantized to 6 decimal places. Must be paired with `latitude`. |
| `map_place_id` | `String(255)` | `true` (indexed) | Provider-agnostic place ID (e.g. Ola `ola-platform:...`, Google `ChIJ...`). |
| `formatted_address` | `String(500)` | `true` | Full formatted address string from the map provider. |
| `location_precision` | `LocationPrecision` | `true` | `rooftop`, `range_interpolated`, `geometric_center`, `approximate`, `manual` (case-insensitive). |
| `geocoded_at` | `DateTime(UTC)` | `true` | **Server-managed** timestamp set automatically whenever coordinates are created/updated. |

#### Map Search vs. Drag-and-Drop Pin Flows (Backend Rules)
1. **Create with Search Selection:**
   - Frontend sends `latitude`, `longitude`, `map_place_id`, `formatted_address`, `country_code`, and `location_precision: "rooftop"`.
   - Backend sets `geocoded_at = utc_now()`.
2. **Create with Manual Pin / Drag-and-Drop:**
   - Frontend sends `latitude`, `longitude`, `location_precision: "manual"` (and optional `formatted_address` from reverse geocoding).
   - Backend sets `geocoded_at = utc_now()`.
3. **Update via Drag-and-Drop Pin Move (`PATCH`):**
   - If the frontend sends new `latitude`/`longitude` **without** `map_place_id` in the payload:
     - Backend automatically clears any stale `map_place_id = null`.
     - If `location_precision` is omitted, backend sets `location_precision = "manual"`.
     - Backend updates `geocoded_at = utc_now()`.
   - If the frontend reverse-geocodes on drag and **does** include a new `map_place_id` (e.g., from Ola Reverse Geocode), pass `location_precision: "manual"` explicitly if you want it marked as a manual pin drop rather than `"rooftop"`.
4. **Clearing Coordinates (`PATCH`):**
   - Sending `{ "latitude": null, "longitude": null }` automatically clears `map_place_id = null`, `location_precision = null`, and `geocoded_at = null`.

---

### 1.3 Production-Grade ESG & Operational Fields
New fields added to `Facility` (`alembic/versions/q2f3g4h5i6j7_add_facility_esg_operational_fields.py`):

| Column | Type | Nullable | Default | Validation / Purpose |
|---|---|---|---|---|
| `electricity_grid_region` | `String(100)` | `true` | `null` | Grid subregion code (e.g. `"IN-CEA"`, `"US-RFCW"`). |
| `default_electricity_source_id` | `UUID` (FK → `emission_factor_sources.id`) | `true` | `null` | Verified active `EmissionFactorSource` on create/update. |
| `utility_provider` | `String(255)` | `true` | `null` | Electricity/utility supplier name. |
| `lease_type` | `LeaseType` | `true` | `null` | `owned`, `finance_lease`, `operating_lease`, `co_located`, `joint_venture` (case-insensitive). |
| `is_reporting_boundary` | `Boolean` | `false` | `true` | Whether facility is inside the GHG reporting boundary. |
| `production_capacity` | `Numeric(20, 4)` | `true` | `null` | Must be `> 0`. Requires `production_capacity_unit`. |
| `production_capacity_unit` | `String(50)` | `true` | `null` | E.g. `"tonnes/year"`, `"MWh"`. Required if `production_capacity` is set. |
| `annual_operating_hours` | `Numeric(8, 2)` | `true` | `null` | Must be `> 0` and `<= 8784`. |
| `industry_sector_code` | `String(32)` | `true` | `null` | NAICS / NIC / ISIC sector code. |
| `certifications` | `JSONB` (`list[str]`) | `true` | `null` | Trimmed & case-insensitively deduplicated (e.g. `["ISO 14001", "ISO 50001"]`). |
| `external_erp_id` | `String(100)` | `true` (indexed) | `null` | External ERP/SAP/Oracle plant identifier. |

---

### 1.4 New & Enhanced Endpoints
- `GET /api/v1/tenant/facility` — Now supports `facility_type`, `country_code`, `is_reporting_boundary`, `has_coordinates`, `search`, `sort_by`, `sort_order`, and optional `page`/`page_size`.
  - **Backward compatibility:** Omitting `page` returns `data: FacilityResponse[]`. Providing `page` returns `data: { items: FacilityResponse[], pagination: PaginationMeta }`.
- `GET /api/v1/tenant/facility/map` — Lightweight marker list (`FacilityMapItem[]`) optimized for map rendering.
- `DELETE /api/v1/tenant/facility/{facility_id}` — Soft-delete facility (if no open-period activities exist).

---

## 2. Standard Response & Error Envelopes

Every endpoint returns `APIResponse<T>`:

```typescript
export interface APIError {
  error_code: string;
  detail: string | null;
  validation?: Array<{
    location: string;
    location_parts: Array<string | number>;
    position: number | null;
    message: string;
    type: string;
    expected: string | null;
    context: Record<string, unknown>;
    body_snippet?: string;
  }> | null;
}

export interface APIResponse<T> {
  success: boolean;       // true when 200 <= status_code < 300
  status_code: number;
  message: string;
  data: T | null;
  error: APIError | null;
  method: string;
  path: string;
  timestamp: string;      // ISO-8601 UTC
}

export interface PaginationMeta {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}
```

---

## 3. Enums & TypeScript Interfaces

```typescript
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

export type FacilityStatus =
  | "active"
  | "inactive"
  | "under_construction"
  | "decommissioned";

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
```

### Facility Request & Response Types

```typescript
export interface FacilityCreateRequest {
  name: string;                                  // required, 1..255
  facility_code?: string | null;                 // optional, 1..50, auto-generated if omitted
  description?: string | null;                   // max 1000
  facility_type: FacilityType;                   // required
  ownership_percent?: number | string;           // 0..100, default 100.00

  // Location & Map
  country: string;                               // required, 1..100
  country_code?: string | null;                  // 2-letter ISO alpha-2, e.g. "IN"
  state?: string | null;                         // max 100
  city: string;                                  // required, 1..100
  address_line_1: string;                        // required, 1..255
  address_line_2?: string | null;                // max 255
  postal_code?: string | null;                   // max 20
  timezone?: string;                             // valid IANA TZ, default "UTC"
  latitude?: number | string | null;             // -90..90 (must pair with longitude)
  longitude?: number | string | null;            // -180..180 (must pair with latitude)
  map_place_id?: string | null;                  // max 255
  formatted_address?: string | null;             // max 500
  location_precision?: LocationPrecision | null; // "rooftop" | "manual" | ...

  // Operational & Physical
  operational_since?: string | null;             // YYYY-MM-DD
  operational_until?: string | null;             // YYYY-MM-DD (> operational_since)
  floor_area?: number | string | null;           // > 0 (requires floor_area_unit)
  floor_area_unit?: FloorAreaUnit | null;
  employee_count?: number | null;                // int > 0

  // ESG & Operational Metadata
  electricity_grid_region?: string | null;       // max 100
  default_electricity_source_id?: string | null; // UUID
  utility_provider?: string | null;              // max 255
  lease_type?: LeaseType | null;
  is_reporting_boundary?: boolean;               // default true
  production_capacity?: number | string | null;  // > 0 (requires production_capacity_unit)
  production_capacity_unit?: string | null;      // max 50
  annual_operating_hours?: number | string | null; // > 0 and <= 8784
  industry_sector_code?: string | null;          // max 32
  certifications?: string[] | null;
  external_erp_id?: string | null;               // max 100

  // Scope Overrides (null = inherit tenant setting)
  scope1_enabled?: boolean | null;
  scope2_enabled?: boolean | null;
  scope3_enabled?: boolean | null;
}

export type FacilityUpdateRequest = Partial<FacilityCreateRequest> & {
  facility_status?: FacilityStatus | null;
  is_active?: boolean | null;
};

export interface FacilityResponse {
  id: string;
  created_at: string;
  updated_at: string;
  tenant_id: string;
  name: string;
  facility_code: string;
  slug: string;
  description: string | null;
  facility_type: FacilityType;
  ownership_percent: string;                     // Decimal serialized as string
  facility_status: FacilityStatus;

  country: string;
  country_code: string | null;
  state: string | null;
  city: string;
  address_line_1: string;
  address_line_2: string | null;
  postal_code: string | null;
  timezone: string;
  latitude: string | null;
  longitude: string | null;
  map_place_id: string | null;
  formatted_address: string | null;
  location_precision: LocationPrecision | null;
  geocoded_at: string | null;

  operational_since: string | null;
  operational_until: string | null;
  floor_area: string | null;
  floor_area_unit: FloorAreaUnit | null;
  employee_count: number | null;

  electricity_grid_region: string | null;
  default_electricity_source_id: string | null;
  utility_provider: string | null;
  lease_type: LeaseType | null;
  is_reporting_boundary: boolean;
  production_capacity: string | null;
  production_capacity_unit: string | null;
  annual_operating_hours: string | null;
  industry_sector_code: string | null;
  certifications: string[] | null;
  external_erp_id: string | null;

  scope1_enabled: boolean | null;
  scope2_enabled: boolean | null;
  scope3_enabled: boolean | null;
  is_active: boolean;
}

export interface FacilityMapItem {
  id: string;
  name: string;
  facility_code: string;
  slug: string;
  facility_type: FacilityType;
  facility_status: FacilityStatus;
  country: string;
  country_code: string | null;
  city: string;
  formatted_address: string | null;
  latitude: string | null;
  longitude: string | null;
  map_place_id: string | null;
  location_precision: LocationPrecision | null;
  is_reporting_boundary: boolean;
  is_active: boolean;
}

export interface FacilityDetailResponse extends FacilityResponse {
  contacts: FacilityContactResponse[];
  meters: FacilityMeterMinimal[];
  sub_units: FacilitySubUnitMinimal[];
}
```

---

## 4. Complete Endpoint Reference

### 4.1 Facilities (`/api/v1/tenant/facility`)

| Method | Path | RBAC | Query / Body | Response `data` | Status |
|---|---|---|---|---|---|
| `GET` | `/api/v1/tenant/facility` | `facilities:read` | Query: `active_only` (`bool=true`), `facility_status`, `facility_type`, `country_code`, `is_reporting_boundary`, `has_coordinates`, `search`, `page` (optional `int >= 1`), `page_size` (`1..200`, default `20`), `sort_by` (`name`\|`facility_code`\|`city`\|`country`\|`facility_status`\|`created_at`\|`updated_at`), `sort_order` (`asc`\|`desc`) | `FacilityResponse[]` (if `page` omitted) OR `{ items: FacilityResponse[], pagination: PaginationMeta }` (if `page` provided) | `200` |
| `GET` | `/api/v1/tenant/facility/map` | `facilities:read` | Query: `active_only` (`bool=true`), `facility_status`, `facility_type`, `has_coordinates`, `is_reporting_boundary` | `FacilityMapItem[]` | `200` |
| `GET` | `/api/v1/tenant/facility/{facility_id}` | `facilities:read` | Path: `facility_id` (UUID) | `FacilityDetailResponse` | `200` |
| `POST` | `/api/v1/tenant/facility` | `facilities:write` | Body: `FacilityCreateRequest` | `FacilityResponse` | `201` |
| `PATCH` | `/api/v1/tenant/facility/{facility_id}` | `facilities:write` | Path: `facility_id` (UUID), Body: `FacilityUpdateRequest` | `FacilityResponse` | `200` |
| `DELETE` | `/api/v1/tenant/facility/{facility_id}` | `facilities:write` | Path: `facility_id` (UUID) | `FacilityResponse` (soft-deleted) | `200` |

### 4.2 Facility Contacts (`/api/v1/tenant/facility/{facility_id}/contacts`)

| Method | Path | RBAC | Query / Body | Response `data` | Status |
|---|---|---|---|---|---|
| `GET` | `.../contacts` | `facilities:read` | Query: `active_only` (`bool=true`) | `FacilityContactResponse[]` | `200` |
| `GET` | `.../contacts/{contact_id}` | `facilities:read` | Path: `facility_id`, `contact_id` | `FacilityContactResponse` | `200` |
| `POST` | `.../contacts` | `facilities:write` | Body: `{ full_name, role, job_title?, email?, phone?, is_primary? }` | `FacilityContactResponse` | `201` |
| `PATCH` | `.../contacts/{contact_id}` | `facilities:write` | Body: partial contact fields + `is_active?` | `FacilityContactResponse` | `200` |
| `DELETE` | `.../contacts/{contact_id}` | `facilities:write` | Path: `facility_id`, `contact_id` | `FacilityContactResponse` (`is_active=false`) | `200` |

### 4.3 Facility Meters (`/api/v1/tenant/facility/{facility_id}/meters`)

| Method | Path | RBAC | Query / Body | Response `data` | Status |
|---|---|---|---|---|---|
| `GET` | `.../meters` | `facilities:read` | Query: `active_only` (`bool=true`), `meter_type`, `meter_status`, `top_level_only` (`bool=false`) | `FacilityMeterResponse[]` | `200` |
| `POST` | `.../meters` | `facilities:write` | Body: `{ name, meter_identifier, serial_number?, description?, meter_type, installed_on?, decommissioned_on? }` | `FacilityMeterResponse` | `201` |
| `PATCH` | `.../meters/{meter_id}` | `facilities:write` | Body: partial meter fields + `meter_status?`, `is_active?` | `FacilityMeterResponse` | `200` |
| `DELETE` | `.../meters/{meter_id}` | `facilities:write` | Path: `facility_id`, `meter_id` | `FacilityMeterResponse` (`meter_status=decommissioned`, `is_active=false`) | `200` |

### 4.4 Facility Sub-Units (`/api/v1/tenant/facility/{facility_id}/sub-units`)

| Method | Path | RBAC | Query / Body | Response `data` | Status |
|---|---|---|---|---|---|
| `GET` | `.../sub-units` | `facilities:read` | Query: `active_only` (`bool=true`), `sub_unit_type`, `status` | `FacilitySubUnitResponse[]` | `200` |
| `GET` | `.../sub-units/{sub_unit_id}` | `facilities:read` | Path: `facility_id`, `sub_unit_id` | `FacilitySubUnitResponse` | `200` |
| `POST` | `.../sub-units` | `facilities:write` | Body: `{ name, sub_unit_code?, description?, sub_unit_type?, custom_sub_unit_type?, floor_area?, floor_area_unit? }` | `FacilitySubUnitResponse` | `201` |
| `PATCH` | `.../sub-units/{sub_unit_id}` | `facilities:write` | Body: partial sub-unit fields + `status?`, `is_active?` | `FacilitySubUnitResponse` | `200` |
| `DELETE` | `.../sub-units/{sub_unit_id}` | `facilities:write` | Path: `facility_id`, `sub_unit_id` | `FacilitySubUnitResponse` (`is_active=false`, `status=inactive`) | `200` |

---

## 5. Complete Error Code Catalog

### Auth & Validation Errors (Global)
| HTTP | `error_code` | Trigger |
|---|---|---|
| `401` | `AUTHENTICATION_REQUIRED` / `TOKEN_EXPIRED` / `SESSION_REVOKED` | Missing/invalid/expired/revoked Bearer token |
| `403` | `PERMISSION_DENIED` | User lacks `facilities:read` or `facilities:write` |
| `422` | `VALIDATION_ERROR` | Pydantic schema/type/range/regex/paired-field validation failure |

### Facility Domain Errors
| HTTP | `error_code` | Trigger |
|---|---|---|
| `403` | `FACILITY_LIMIT_EXCEEDED` | Tenant reached `max_facilities` active facilities |
| `404` | `FACILITY_NOT_FOUND` | Facility does not exist, is soft-deleted, or belongs to another tenant |
| `409` | `FACILITY_CODE_EXISTS` | Duplicate `facility_code` within tenant |
| `409` | `FACILITY_SLUG_EXISTS` | Generated slug collision |
| `409` | `FACILITY_HAS_ACTIVE_ENTRIES` | Attempted decommission or soft-delete while open reporting period has activities |
| `422` | `FACILITY_INVALID_STATUS_TRANSITION` | Invalid status change (e.g. `decommissioned` → `active`) |
| `422` | `FACILITY_VALIDATION_ERROR` | Merged-state validation failure on `PATCH` (dates, `floor_area_unit`, `production_capacity_unit`, `ownership_percent`, unpaired `latitude`/`longitude`) |
| `422` | `FACILITY_INVALID_ELECTRICITY_SOURCE` | `default_electricity_source_id` not found or inactive |

### Sub-Resource Domain Errors
| HTTP | `error_code` | Trigger |
|---|---|---|
| `403` | `FACILITY_CONTACT_WRONG_FACILITY` / `FACILITY_METER_WRONG_FACILITY` / `FACILITY_SUB_UNIT_WRONG_FACILITY` | Sub-resource belongs to a different facility |
| `404` | `FACILITY_CONTACT_NOT_FOUND` / `FACILITY_METER_NOT_FOUND` / `FACILITY_SUB_UNIT_NOT_FOUND` | Sub-resource not found |
| `409` | `FACILITY_METER_IDENTIFIER_EXISTS` / `FACILITY_SUB_UNIT_CODE_EXISTS` | Duplicate code/identifier within facility |

---

## 6. Frontend Integration Checklist (Ola Maps & UI)

1. **Map Picker (`OlaFacilityPicker`):**
   - Pass `location_precision: "rooftop"` when selected from Autocomplete/Place Details, and `"manual"` when placed via drag-and-drop.
   - Always render `address_line_1`, `city`, `state`, `postal_code`, `country`, `country_code`, and `timezone` as **editable inputs** below the map so users can fill `city` or `address_line_1` if reverse geocoding returns empty strings in rural/industrial areas.
   - Auto-set `timezone = "Asia/Kolkata"` when `country_code === "IN"` (backend validates IANA timezone strings).
2. **Facility List & Map View:**
   - Use `GET /api/v1/tenant/facility/map` for rendering pins on the map overview (optionally `?has_coordinates=false` to show an *"Unpinned Facilities"* banner).
   - Use `GET /api/v1/tenant/facility?page=1&page_size=20&search=...` for paginated table views.
3. **Facility Edit (`PATCH`):**
   - Only send **changed** fields in `PATCH` bodies. Send `null` explicitly only when the user intentionally clears a field (e.g. clearing `operational_until`, clearing `latitude`/`longitude`, or resetting `scope*_enabled` to *"Inherit from Organization"*).
   - Disable reopening a facility whose `facility_status === "decommissioned"`.
4. **RBAC UI Gating:**
   - Hide/disable Create/Edit/Delete buttons across Facilities, Contacts, Meters, and Sub-Units unless the user has `WRITE` (or `ADMIN`) on `FeatureKey.FACILITIES` (`"facilities"`).
