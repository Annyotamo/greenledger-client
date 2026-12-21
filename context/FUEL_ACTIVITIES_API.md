# Fuel Activities Module (Scope 1) — Complete Frontend API Audit & Integration Guide

> **Audience:** Frontend Engineers & Frontend AI Agents  
> **Base Path:** `/api/v1`  
> **Auth:** All endpoints require `Authorization: Bearer <access_token>` (active User + active Tenant).  
> **RBAC Feature Key:** `scope_1` (`FeatureKey.SCOPE_1`)  
> **Response Envelope:** All JSON endpoints return `APIResponse<T>`. Excel template download returns binary `.xlsx` (`StreamingResponse`).

---

## 1. Complete Endpoint Inventory (17 Endpoints)

Use this checklist to verify which endpoints are implemented on the frontend and which are missing or outdated.

| # | Method | Full Path | RBAC / Role Guard | Response Type | Purpose |
|---|---|---|---|---|---|
| 1 | `GET` | `/api/v1/tenant/activity/fuel` | `scope_1: READ` | `200` `APIResponse<FuelActivityListData>` | Paginated list with filters & sorting |
| 2 | `GET` | `/api/v1/tenant/activity/fuel/{activity_id}` | `scope_1: READ` | `200` `APIResponse<FuelActivityPayload>` | Full detail (includes `documents.items`, `facility`, `fuel_profile`, etc.) |
| 3 | `POST` | `/api/v1/tenant/activity/fuel` | `scope_1: WRITE` | `201` `APIResponse<FuelActivityPayload>` | Create Scope 1 fuel activity (standard or custom fuel) |
| 4 | `PATCH` | `/api/v1/tenant/activity/fuel/{activity_id}` | `scope_1: WRITE` | `200` `APIResponse<FuelActivityPayload>` | Partial update & automatic emission recalculation |
| 5 | `DELETE` | `/api/v1/tenant/activity/fuel/{activity_id}` | `scope_1: WRITE` | `200` `APIResponse<null>` | Soft-delete fuel activity |
| 6 | `POST` | `/api/v1/tenant/activity/fuel/{activity_id}/submit` | `scope_1: WRITE` | `200` `APIResponse<FuelActivityPayload>` | Submit `draft` → `submitted` |
| 7 | `POST` | `/api/v1/tenant/activity/fuel/{activity_id}/approve` | `scope_1: ADMIN` + `TENANT_OWNER`/`TENANT_ADMIN` | `200` `APIResponse<FuelActivityPayload>` | Approve `draft`/`submitted` → `approved` |
| 8 | `POST` | `/api/v1/tenant/activity/fuel/{activity_id}/reject` | `scope_1: ADMIN` + `TENANT_OWNER`/`TENANT_ADMIN` | `200` `APIResponse<FuelActivityPayload>` | Reject `draft`/`submitted` → `rejected` (reason required) |
| 9 | `POST` | `/api/v1/tenant/activity/fuel/{activity_id}/amend` | `scope_1: WRITE` | `201` `APIResponse<FuelActivityPayload>` | Create immutable correction entry for an `approved`/`verified` row |
| 10 | `POST` | `/api/v1/tenant/activity/fuel/bulk` | `scope_1: WRITE` | `201` or `207` `APIResponse<FuelBulkCreateData>` | JSON bulk create (max **100** rows) |
| 11 | `GET` | `/api/v1/tenant/activity/fuel/excel/template` | Auth only *(no RBAC dep)* | `200` `.xlsx` binary download | Download formatted Excel bulk upload template |
| 12 | `POST` | `/api/v1/tenant/activity/fuel/bulk/excel` | Auth only *(no RBAC dep)* | `201` or `207` `APIResponse<FuelActivityBulkExcelResponse>` | Upload `.xlsx`/`.xlsm` workbook to bulk create |
| 13 | `GET` | `/api/v1/tenant/activity/fuel/{activity_id}/documents` | Auth only *(no RBAC dep)* | `200` `APIResponse<ActivityDocumentPayload[]>` | List documents attached to a fuel activity |
| 14 | `POST` | `/api/v1/tenant/activity/fuel/{activity_id}/documents/presign` | Auth only *(no RBAC dep)* | `200` `APIResponse<ActivityDocumentPresignResponse>` | Get presigned S3 PUT URL (15 min TTL) |
| 15 | `POST` | `/api/v1/tenant/activity/fuel/{activity_id}/documents` | Auth only *(no RBAC dep)* | `201` `APIResponse<ActivityDocumentPayload>` | Create document via **JSON** OR **multipart/form-data** |
| 16 | `DELETE` | `/api/v1/tenant/activity/fuel/{activity_id}/documents/{document_id}` | Auth only *(no RBAC dep)* | `200` `APIResponse<null>` | Soft-delete attached document |
| 17 | `GET` | `/api/v1/tenant/activity-document` | Auth only *(no RBAC dep)* | `200` `APIResponse<ActivityDocumentListData>` | Cross-activity document browser (fuel + electricity) |

---

## 2. Enums & Domain Rules

```ts
export type ActivityStatus = "draft" | "submitted" | "verified" | "approved" | "rejected";
export type ActivityDataTier = "measured" | "calculated" | "estimated";
export type EmissionType = "stationary" | "mobile" | "process" | "fugitive";
export type FuelScope = "scope_1" | "scope_2" | "scope_3";
export type ActivityDocumentType =
  | "invoice"
  | "delivery_note"
  | "weighbridge_ticket"
  | "flow_meter_reading"
  | "meter_reading"
  | "utility_bill"
  | "lab_report"
  | "audit_report"
  | "estimation_basis"
  | "other"
  // Legacy read-only values (never send on new writes)
  | "meter_read"
  | "internal_report";
```

### Status Lifecycle & Auto-Status Rules
```mermaid
stateDiagram-v2
    [*] --> draft: status="draft" passed on create
    [*] --> approved: TENANT_OWNER / TENANT_ADMIN (status omitted)
    [*] --> submitted: Other roles (status omitted)
    draft --> submitted: POST /submit
    draft --> approved: POST /approve (owner/admin)
    draft --> rejected: POST /reject (owner/admin)
    submitted --> approved: POST /approve (owner/admin)
    submitted --> rejected: POST /reject (owner/admin)
    rejected --> draft: (allowed by transition map)
    approved --> [*]: Immutable — use POST /amend
    verified --> [*]: Legacy alias for approved — use POST /amend
```

- **Status duality:** `"approved"` is the current status; `"verified"` is kept for legacy data. Filtering `GET /tenant/activity/fuel?status=approved` (or `verified`) returns **both**.
- **Scope assignment:** Always server-derived (`"scope_1"`). Never send `scope_type`.
- **Ownership factor:** Derived from tenant `consolidation_approach`. If `"equity_share"`, emissions are multiplied by `facility.ownership_percent / 100`; otherwise `1.0`.
- **Biogenic CO₂:** Stored and returned **separately** in `calculated.biogenic_kg_co2` / `calculated.biogenic_t_co2` (never summed into `calculated_kg_co2e`).
- **Standard vs Custom Fuel:** Strictly **XOR** on create (`fuel_id` OR `custom_fuel_id`, never both, never neither). Custom fuels calculate in priority order: **Total Carbon (`carbon_percentage`/`carbon_content`) → Fixed Carbon (`as_received_basis`) → NCV Emission Factor**.
- **IPCC raw CH₄ scaling:** Automatically handled server-side (GWP = `27` for IPCC sources, `1` for others).

---

## 3. TypeScript Types (Exact Backend Serialized Shapes)

> **Important:** `FuelActivityService` does **NOT** return the flat `FuelActivityResponse` Pydantic model — it returns the **nested** dict produced by `app/schemas/activities/serializers.py:serialize_fuel_activity()`. Use the types below.

```ts
export interface APIResponse<T> {
  success: boolean;
  status_code: number;
  message: string;
  data: T | null;
  error: {
    error_code: string;
    detail: string | null;
    validation: Array<Record<string, unknown>> | null;
  } | null;
  method: string;
  path: string;
  timestamp: string;
}

export interface Pagination {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

// ── Embedded Summary Bundles ─────────────────────────────────────────────
export interface SourceBundle {
  id: string;
  standard: string;
  version: string;
  region: string;
  data_year: number | null;
  published_at: string | null;
  effective_from: string | null;
  effective_to: string | null;
  is_active: boolean;
  emission_unit: string | null;
  tablename: string | null;
  gwp_basis: string | null;
  description: string | null;
  source_url: string | null;
  type: string | null;
}

export interface UnitBundle {
  id: string;
  name: string;
  symbol: string;
  unit_type: string | null;
  conversion_to_base: number | null;
  base_unit_symbol: string | null;
}

export interface FactorBundle {
  id: string;
  created_at: string;
  updated_at: string;
  fuel: {
    id: string;
    name: string;
    slug: string;
    factor_type: string | null;
    applicable_scopes: string[] | null;
    is_active: boolean;
    renewable: boolean;
    source_id: string | null;
  } | null;
  source: SourceBundle | null;
  unit: UnitBundle | null;
  factors: Record<string, unknown> | null;
  biogenic_factor_id: string | null;
  source_reference_code: string | null;
  calculation_method: string | null;
  is_active: boolean;
  is_deprecated: boolean;
}

export interface FacilitySummary {
  id: string;
  name: string;
  facility_code: string;
  country: string;
  city: string;
}

export interface SubUnitSummary {
  id: string;
  name: string;
  sub_unit_code: string;
  sub_unit_type: string;
  custom_sub_unit_type: string | null;
  status: string;
}

export interface ReportingPeriodSummary {
  id: string;
  name: string;
  period_status: "open" | "locked" | "archived";
  period_start: string; // YYYY-MM-DD
  period_end: string;   // YYYY-MM-DD
  start_date: string;   // alias of period_start
  end_date: string;     // alias of period_end
}

export interface FuelProfileSummary {
  id: string;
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

export interface FuelSummary {
  id: string;
  name: string;
  slug: string;
  renewable: boolean;
  factor_type: string;
  profile?: FuelProfileSummary;
}

export interface CustomFuelSummary {
  id: string;
  name: string;
  fuel_category: string | null;
}

export interface ActivityDocumentPayload {
  id: string;
  created_at: string;
  updated_at: string;
  fuel_activity_id: string | null;
  electricity_activity_id: string | null;
  document_type: ActivityDocumentType;
  document_name: string;
  source_url: string;
  download_url: string;
  view_url: string;
  s3_presigned_url: string | null; // 1h TTL when S3-backed
  file_name: string;
  file_extension: string | null;
  mime_type: string | null;
  notes: string | null;
  document_date: string | null; // YYYY-MM-DD
  issued_by: string | null;
  uploaded_by: string | null;
}

// ── Main Fuel Activity Payload (returned by ALL fuel endpoints) ──────────
export interface FuelActivityPayload {
  id: string;
  created_at: string;
  updated_at: string;
  context: {
    tenant_id: string;
    facility_id: string;
    facility: FacilitySummary | null;           // Populated on DETAIL/mutations, null on LIST
    sub_unit_id: string | null;
    sub_unit: SubUnitSummary | null;            // Populated on LIST & DETAIL
    meter_id: string | null;
    meter: Record<string, unknown> | null;      // Currently always null
    reporting_period_id: string;
    reporting_period: ReportingPeriodSummary | null; // Populated on DETAIL/mutations, null on LIST
    activity_start_date: string; // YYYY-MM-DD
    activity_end_date: string;   // YYYY-MM-DD
  };
  workflow: {
    status: ActivityStatus;
    rejected_reason: string | null;
    verified_by: string | null;
    verified_at: string | null;
    approved_by: string | null; // alias of verified_by
    approved_at: string | null; // alias of verified_at
    is_amendment: boolean;
    amended_from_id: string | null;
    entered_by: string;
  };
  activity: {
    scope_type: FuelScope;
    fuel_id: string | null;
    fuel: FuelSummary | null;                   // Populated on DETAIL/mutations, null on LIST
    custom_fuel_id: string | null;
    custom_fuel: CustomFuelSummary | null;      // Populated on DETAIL/mutations, null on LIST
    quantity: string | number;                  // Decimal serialized as string/number
    quantity_unit_id: string;
    quantity_unit: UnitBundle | null;
    emission_type: EmissionType;
    energy_content_gj: string | number | null;
    generated_electricity_kwh: string | number | null;
    generated_electricity_mwh: string | number | null;
    generated_steam_gj: string | number | null;
    electricity_activity_id: string | null;
    cost: string | number | null;
    data_quality_tier: ActivityDataTier;
    estimation_basis: string | null;
    notes: string | null;
    source_id: string | null;
    source: SourceBundle | null;
  };
  calculated: {
    calculated_kg_co2e: string | number;
    calculated_t_co2e: string | number;
    calculated_kg_co2: string | number | null;
    calculated_t_co2: string | number | null;
    calculated_kg_ch4: string | number | null;
    calculated_t_ch4: string | number | null;
    calculated_kg_n2o: string | number | null;
    calculated_t_n2o: string | number | null;
    biogenic_kg_co2: string | number | null;
    biogenic_t_co2: string | number | null;
    calculation_details: string | null;
  };
  quantity_unit: UnitBundle | null; // convenience top-level mirror
  source: SourceBundle | null;      // convenience top-level mirror
  factor: FactorBundle | null;
  units: {
    quantity_unit: UnitBundle | null;
    energy_content_unit: "GJ";
    generated_electricity_units: ["kWh", "MWh"];
    generated_steam_unit: "GJ";
    emission_factor_unit: string | null;
    source_emission_unit: string;
    emissions_mass_units: Record<string, string>;
  };
  fuel_profile: FuelProfileSummary | null; // Populated on DETAIL/mutations, null on LIST
  documents: {
    count: number;
    items: ActivityDocumentPayload[]; // Populated ONLY on GET /{activity_id}
  };
}
```

> **LIST vs DETAIL Hydration Gap (Crucial!):**  
> On `GET /tenant/activity/fuel` (list), the backend uses `bulk_response_payloads()` to avoid N+1 queries. As a result, `context.facility`, `context.reporting_period`, `activity.fuel`, `activity.custom_fuel`, `fuel_profile`, and `documents.items` are `null`/`[]` on list responses.  
> **To show fuel/facility names in table rows**, either read `factor.fuel.name` (when `factor` is present), join against cached facilities/periods/custom fuels lists on the frontend, or fetch `GET /tenant/activity/fuel/{id}` for the detail drawer/page.

---

## 4. Detailed Endpoint Specs

### 4.1 `GET /api/v1/tenant/activity/fuel` — List Fuel Activities
**Query Parameters:**

| Param | Type | Default | Constraints |
|---|---|---|---|
| `reporting_period_id` | UUID | `null` | Exact match |
| `facility_id` | UUID | `null` | Exact match |
| `meter_id` | UUID | `null` | Exact match |
| `status` | `ActivityStatus` | `null` | `approved`/`verified` matches **both** |
| `emission_type` | `EmissionType` | `null` | Exact match |
| `fuel_id` | UUID | `null` | Exact match |
| `data_quality_tier` | `ActivityDataTier` | `null` | Exact match |
| `activity_start_date` | `YYYY-MM-DD` | `null` | `>=` filter |
| `activity_end_date` | `YYYY-MM-DD` | `null` | `<=` filter |
| `page` | int | `1` | `>= 1` |
| `page_size` | int | `15` | `1..200` |
| `sort_by` | string | `"created_at"` | Any ORM column (falls back to `activity_end_date`) |
| `sort_order` | string | `"desc"` | `"asc"` or `"desc"` |

**Response (`200 OK`):**
```json
{
  "success": true,
  "status_code": 200,
  "message": "Success",
  "data": {
    "items": [ /* FuelActivityPayload[] */ ],
    "pagination": { "total": 42, "page": 1, "page_size": 15, "total_pages": 3 }
  },
  "error": null,
  "method": "GET",
  "path": "/api/v1/tenant/activity/fuel",
  "timestamp": "2026-12-21T05:25:00Z"
}
```

---

### 4.2 `GET /api/v1/tenant/activity/fuel/{activity_id}` — Get Single Fuel Activity
Returns `APIResponse<FuelActivityPayload>` with **all** embedded bundles hydrated, including `documents.items` (with fresh 1h `s3_presigned_url`).

---

### 4.3 `POST /api/v1/tenant/activity/fuel` — Create Fuel Activity
**Request Body (`FuelActivityCreate`, `extra="forbid"`):**
```ts
export interface FuelActivityCreateRequest {
  facility_id: string;                // required UUID
  reporting_period_id: string;        // required UUID
  sub_unit_id?: string | null;        // optional UUID (must belong to facility, active, not decommissioned)
  meter_id?: string | null;           // optional UUID
  activity_start_date: string;        // required YYYY-MM-DD (must fall inside period bounds)
  activity_end_date: string;          // required YYYY-MM-DD (>= activity_start_date, inside period)

  fuel_id?: string | null;            // XOR with custom_fuel_id
  custom_fuel_id?: string | null;     // XOR with fuel_id
  quantity: number | string;          // required, strictly > 0
  quantity_unit_id: string;           // required UUID
  emission_type: EmissionType;        // required

  status?: "draft" | null;            // ONLY "draft" allowed if passed; omit for role-based default
  emission_factor_id?: string | null; // optional explicit factor override
  source_id?: string | null;          // optional source/version override
  electricity_activity_id?: string | null; // optional link to existing electricity activity

  data_quality_tier?: ActivityDataTier; // default "measured"
  estimation_basis?: string | null;     // REQUIRED if tier="estimated"; FORBIDDEN otherwise (max 5000)
  notes?: string | null;                // optional, max 10000
  cost?: number | string | null;        // optional, >= 0
}
```

**Response:** `201 Created` → `APIResponse<FuelActivityPayload>`.

**Validation Rules to Mirror in Frontend:**
- `fuel_id` **XOR** `custom_fuel_id` (exactly one required).
- `activity_end_date >= activity_start_date`, both inside reporting period `period_start..period_end`.
- `estimation_basis` **must** be present when `data_quality_tier === "estimated"`, and **must be omitted/null** for `"measured"` or `"calculated"`.
- Only send `status: "draft"` if the user clicks "Save as Draft"; otherwise omit `status`.
- Do **not** send unknown fields (`extra="forbid"`).

---

### 4.4 `PATCH /api/v1/tenant/activity/fuel/{activity_id}` — Update Fuel Activity
All fields are optional (`exclude_unset=True`). Automatically recalculates emissions, re-validates dates/sub-unit/factor, and logs an `ACTIVITY_UPDATED` audit event.

**Request Body (`FuelActivityUpdate`, `extra="forbid"`):**
- Same fields as `FuelActivityCreate` (all optional), **plus** optional:
  - `energy_content_gj?: number | string | null` (`> 0`)
  - `generated_electricity_kwh?: number | string | null` (`> 0`)
  - `generated_steam_gj?: number | string | null` (`> 0`)
- Passing `fuel_id` automatically clears `custom_fuel_id` (and vice versa).
- **Cannot** pass both `fuel_id` and `custom_fuel_id`.
- `status` is **not** accepted on `PATCH` (use `/submit`, `/approve`, `/reject`).

**Response:** `200 OK` → `APIResponse<FuelActivityPayload>`.

> **Frontend Guard Needed:** `FuelActivityService.update()` does **not** currently block edits to `approved`/`verified` rows or `locked`/`archived` reporting periods on the backend. The frontend **must** disable the Edit action on `approved`/`verified` activities (show **Amend** instead) and on locked/archived periods.

---

### 4.5 `DELETE /api/v1/tenant/activity/fuel/{activity_id}` — Soft Delete
Sets `is_deleted = true`, `deleted_at = now`, logs audit event, emits notification.

**Response (`200 OK`):** `{ "success": true, "status_code": 200, "message": "Fuel activity deleted successfully", "data": null, ... }`

---

### 4.6 Workflow Endpoints (`submit`, `approve`, `reject`, `amend`)

| Endpoint | Body | Allowed From | New Status | Status Code |
|---|---|---|---|---|
| `POST /{activity_id}/submit` | *(none)* | `draft` | `submitted` | `200` |
| `POST /{activity_id}/approve` | *(none)* | `draft`, `submitted` | `approved` | `200` |
| `POST /{activity_id}/reject` | `{ "rejected_reason": string }` *(1..2000, non-blank)* | `draft`, `submitted` | `rejected` | `200` |
| `POST /{activity_id}/amend` | `FuelActivityCreate` **+ `amended_from_id: UUID`** | `approved`, `verified` | `approved` (new row, `is_amendment: true`) | `201` |

- `/approve` and `/reject` require **both** `scope_1: ADMIN` permission **and** `TENANT_OWNER` or `TENANT_ADMIN` role.
- `/amend` creates a **new** row pointing back via `workflow.amended_from_id`; the original row stays immutable. Always pass `amended_from_id === activity_id`.

---

### 4.7 `POST /api/v1/tenant/activity/fuel/bulk` — JSON Bulk Create
**Request Body:** Array of `FuelActivityCreate` objects (**max 100 items**).

> **Gotcha:** Exceeding 100 rows raises a raw Python `ValueError`, which returns **`500 INTERNAL_SERVER_ERROR`** instead of `400/422`. Enforce `items.length <= 100` client-side (chunk larger imports).

**Response (`201 Created` if 0 failures, `207 Multi-Status` if partial failures):**
```json
{
  "success": true,
  "status_code": 207,
  "message": "Success",
  "data": {
    "created": [ /* FuelActivityPayload[] */ ],
    "failed": [
      { "index": 3, "error": "Activity end date '...' falls outside reporting period..." }
    ]
  }
}
```

---

### 4.8 Excel Bulk Import Endpoints (`fuel_excel.py`)

#### `GET /api/v1/tenant/activity/fuel/excel/template`
Returns a binary `.xlsx` file (`Content-Disposition: attachment; filename=greenledger_fuel_activity_bulk_template.xlsx`) with two sheets: `Template` and `Reference`.

**Exact Template Columns (in order):**
1. `Facility Name or Code*` *(required)*
2. `Emission Type*` *(required — `stationary`, `mobile`, `process`, `fugitive`)*
3. `Start Date (YYYY-MM-DD)*` *(required)*
4. `End Date (YYYY-MM-DD)*` *(required)*
5. `Fuel Category*` *(required)*
6. `Fuel Name*` *(required)*
7. `Quantity*` *(required, `> 0`)*
8. `Unit Symbol*` *(required)*
9. `Cost (optional)`
10. `Data Quality Tier` *(default `measured`)*
11. `Draft (true/false)` *(default `false`)*

#### `POST /api/v1/tenant/activity/fuel/bulk/excel`
**Content-Type:** `multipart/form-data`
- `reporting_period_id` (Form field, required UUID)
- `source_id` (Form field, optional UUID)
- `file` (File field, required — **must end in `.xlsx` or `.xlsm`**; invalid extension raises `ValueError` → `500`, so validate client-side!)

**Response (`201 Created` if `failure_count === 0`, `207 Multi-Status` otherwise):**
```ts
export interface FuelActivityBulkExcelResponse {
  reporting_period_id: string;
  total_rows: number;
  success_count: number;
  failure_count: number;
  successes: Array<{
    row: number; // 1-based data row index
    activity_id: string;
    fuel_name: string;
    facility_name: string;
    quantity: string | number;
    unit_symbol: string;
    calculated_kg_co2e: string | number;
  }>;
  failures: Array<{
    row: number;
    facility_code_or_name: string | null;
    fuel_name: string | null;
    errors: Array<{
      row: number;
      field: string | null;
      cell_value: string | null;
      reason: string;
    }>;
  }>;
  emission_factor_source_used: string | null;
}
```

---

### 4.9 Document Endpoints (Fuel Activity & Cross-Activity)

#### `GET /api/v1/tenant/activity/fuel/{activity_id}/documents`
Returns `APIResponse<ActivityDocumentPayload[]>`.

#### `POST /api/v1/tenant/activity/fuel/{activity_id}/documents/presign`
Returns a presigned S3 upload URL (15 min TTL).

> **Critical Pydantic Gotcha:** `ActivityDocumentPresignRequest`'s validator enforces `fuel_activity_id` **XOR** `electricity_activity_id` *before* the route runs. **You MUST include `fuel_activity_id` matching the URL path param** (and omit `electricity_activity_id`).

```json
{
  "fuel_activity_id": "<same UUID as path>",
  "document_name": "april-diesel-invoice.pdf",
  "content_type": "application/pdf"
}
```
**Response (`200 OK`):**
```json
{
  "upload_url": "https://...s3.amazonaws.com/...",
  "object_key": "tenants/<tenant_id>/activities/fuel/<activity_id>/april-diesel-invoice.pdf",
  "expires_in_seconds": 900
}
```

#### `POST /api/v1/tenant/activity/fuel/{activity_id}/documents`
Supports **two modes** (detected by `Content-Type` header):
1. **`multipart/form-data`** (recommended direct upload):
   - `file` (File, required if no `source_url`)
   - `document_type` (required `ActivityDocumentType`)
   - `document_name` (required, 1..255 chars)
   - `notes` (optional, max 5000)
   - `document_date` (optional `YYYY-MM-DD`)
   - `issued_by` (optional, max 255)
2. **`application/json`** (for external URL or after S3 presign upload):
   - `{ document_type, document_name, source_url, notes?, document_date?, issued_by? }`
   - For `document_type: "estimation_basis"`, include `document_date` or `notes` (validated by schema).

**Response:** `201 Created` → `APIResponse<ActivityDocumentPayload>`.

#### `DELETE /api/v1/tenant/activity/fuel/{activity_id}/documents/{document_id}`
Returns `200 OK` with `data: null`.

#### `GET /api/v1/tenant/activity-document`
Cross-activity document browser (includes both fuel and electricity documents).  
**Query Params:** `reporting_period_id`, `facility_id`, `document_type`, `document_date_from`, `document_date_to`, `issued_by`, `page` (default `1`), `page_size` (default `50`, max `200`).  
**Response (`200 OK`):** `{ items: ActivityDocumentPayload[], pagination: Pagination }`.

---

## 5. Complete Error Code Reference

| HTTP | `error_code` | Trigger |
|---|---|---|
| `401` | `AUTH_REQUIRED` / `AUTH_TOKEN_EXPIRED` / `AUTH_SESSION_REVOKED` | Missing/invalid/expired JWT |
| `403` | `AUTH_PERMISSION_DENIED` | Missing `scope_1` permission, or non-admin calling `/approve` or `/reject` |
| `404` | `ACTIVITY_NOT_FOUND` | Fuel activity, facility, or reporting period not found in tenant |
| `404` | `FUEL_NOT_FOUND` | Standard fuel ID not found |
| `404` | `CUSTOM_FUEL_NOT_FOUND` | Custom fuel ID not found in tenant |
| `404` | `ELECTRICITY_ACTIVITY_NOT_FOUND` | Linked `electricity_activity_id` not found |
| `404` | `ACTIVITY_DOCUMENT_ACTIVITY_NOT_FOUND` | Parent activity or document ID not found |
| `409` | `ACTIVITY_ALREADY_SUBMITTED` | Calling `/submit` on an already-submitted row |
| `409` | `ACTIVITY_IMMUTABLE` | Editing an immutable row |
| `422` | `ACTIVITY_REPORTING_PERIOD_LOCKED` | Creating in a `locked` reporting period |
| `422` | `ACTIVITY_REPORTING_PERIOD_ARCHIVED` | Creating in an `archived` reporting period |
| `422` | `ACTIVITY_DATE_OUTSIDE_PERIOD` | Activity start/end date outside period bounds |
| `422` | `ACTIVITY_INVALID_STATUS_TRANSITION` | Illegal state transition (e.g. approving an already-approved row) |
| `422` | `ACTIVITY_REJECTED_REASON_REQUIRED` | Missing `rejected_reason` (or missing `estimation_basis` on estimated tier submit) |
| `422` | `ACTIVITY_AMENDMENT_SOURCE_NOT_APPROVED` | Calling `/amend` on a non-`approved`/`verified` row |
| `422` | `ACTIVITY_EMISSION_FACTOR_REQUIRED` | No matching emission factor found for fuel + unit + source |
| `422` | `INVALID_FUEL_SOURCE_MISMATCH` | Fuel or factor does not belong to the requested `source_id` |
| `422` | `ACTIVITY_DOCUMENT_SOURCE_REQUIRED` | Neither `file` nor `source_url` provided on document create |
| `422` | `ACTIVITY_DOCUMENT_INVALID_ACTIVITY_REFERENCE` | Invalid fuel/electricity activity link on document |
| `422` | `VALIDATION_ERROR` | Pydantic validation failure (extra fields, XOR mismatch, `<= 0` quantity, etc.) |
| `422` / `404` | `FacilitySubUnitNotBelongToFacility` / `Inactive` / `Decommissioned` | Invalid `sub_unit_id` for the selected facility |
| `500` | `INTERNAL_SERVER_ERROR` | Watch out for: `> 100` items on `/bulk`, or non-`.xlsx`/`.xlsm` on `/bulk/excel` |

---

## 6. Frontend Audit Checklist (What to Verify / Implement)

- [ ] **Use nested `FuelActivityPayload` shape** (`context.*`, `workflow.*`, `activity.*`, `calculated.*`, `factor`, `units`, `documents`) — not flat fields.
- [ ] **Handle LIST vs DETAIL hydration:** don't assume `context.facility`, `context.reporting_period`, `activity.fuel`, or `documents.items` are populated on `GET /tenant/activity/fuel`.
- [ ] **Standard vs Custom fuel toggle:** enforce strict XOR (`fuel_id` vs `custom_fuel_id`) on create; allow switching on update.
- [ ] **Sub-unit selector (`sub_unit_id`):** optional dropdown scoped to selected `facility_id` (only active, non-decommissioned sub-units).
- [ ] **Optional `cost`, `source_id`, `emission_factor_id`, `meter_id`, `electricity_activity_id`** inputs supported in create/update.
- [ ] **Data quality tier rule:** show & require `estimation_basis` **only** when `data_quality_tier === "estimated"`, and omit/clear it for `"measured"`/`"calculated"`.
- [ ] **Workflow buttons gated by role & status:**
  - `draft` → Edit, Delete, Submit, (and Approve/Reject for owner/admin).
  - `submitted` → Approve/Reject (owner/admin only, `rejected_reason` modal on reject).
  - `approved`/`verified` → **Disable Edit** in UI (backend `PATCH` doesn't block it yet!) and show **Amend** (`/amend` with `amended_from_id = activity.id`).
- [ ] **Status filter handling:** treat `"approved"` and `"verified"` as equivalent badges/filters.
- [ ] **Biogenic CO₂ display:** render `calculated.biogenic_kg_co2` / `biogenic_t_co2` as a **separate** line item (never add to `calculated_kg_co2e`).
- [ ] **Bulk JSON import (`/bulk`):** enforce max 100 rows client-side; handle `207 Multi-Status` partial failures using `failed[i].index`.
- [ ] **Bulk Excel import (`/excel/template` + `/bulk/excel`):** validate `.xlsx`/`.xlsm` client-side; support optional `source_id`; render row-level `failures[].errors[]` cleanly on `207`.
- [ ] **Documents upload:** support direct `multipart/form-data` upload **or** presign+JSON. When calling `/presign`, always include `fuel_activity_id` in the JSON body!
- [ ] **Cross-activity documents page:** wire `GET /api/v1/tenant/activity-document` with filters for period, facility, type, date range, and issuer.
