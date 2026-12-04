# GreenLedger ESG — Authenticated Tenant Frontend Knowledge Base

> **Purpose:** Complete, exhaustive technical and functional reference for the **authenticated tenant side** of the GreenLedger ESG frontend (`app/(tenant)/*` and supporting infrastructure). Designed as the primary knowledge source for a tenant-facing AI support and product assistant chatbot.
> **Scope:** Covers every authenticated route, API integration, UI layout/component breakdown, CSS/theming system, state store, RBAC matrix, calculation formula, approval workflow, validation rule, and domain feature in the tenant application. (Excludes public marketing pages and the separate `gl-admin/` platform administrator portal except where referenced for boundary clarity.)

---

## 1. Platform Overview & Technology Stack

**GreenLedger ESG** ("Clarity ESG" design system) is a multi-tenant enterprise sustainability, GHG carbon accounting, and regulatory compliance SaaS platform built with Next.js App Router.

### 1.1 Tech Stack & Key Dependencies (`package.json`, `next.config.ts`)
- **Framework:** Next.js `16.2.2` (App Router, `next build --turbopack`, React Compiler enabled in production only via `reactCompiler: isProd`, `typescript.ignoreBuildErrors: true`)
- **UI & Language:** React `19.2.4`, TypeScript `5`, Tailwind CSS `4` (`@tailwindcss/postcss`)
- **Package Manager:** `pnpm` workspace (`@greenledger/shared` in `packages/shared/index.ts`)
- **Data Fetching & Caching:** `@tanstack/react-query` `5.99.0` (`QueryProvider` configures `retry: 1`, `refetchOnWindowFocus: false` for queries; `retry: 0` for mutations)
- **HTTP Client:** `axios` `1.15.0`
- **Client State:** `zustand` `5.0.12`
- **Charts & Visualization:** `recharts` `3.8.1`
- **Animations:** `framer-motion` `12.38.0` (plus CSS keyframe animations)
- **Forms, Dates & Selectors:** `date-fns` `4.3.0`, `react-day-picker` `10.0.1`, `react-select` `5.10.2`
- **Icons:** `@material-symbols/font-400` `0.44.10` (wrapped by `<MaterialIcon />`) and `react-icons` `5.6.0`
- **Styling Utilities:** `class-variance-authority` `0.7.1`, `clsx` `2.1.1`, `tailwind-merge` `3.6.0`
- **Theme Package:** `next-themes` `0.4.6` (installed; tenant layout uses custom `ThemeProvider` currently locked to `"light"` mode)

### 1.2 Environment & API Base URL (`lib/http/client.ts`, `packages/shared/index.ts`)
- **Base API URL:** `process.env.NEXT_PUBLIC_BASE_URL || "https://dev.greenledgeresg.com/api/v1"`
- **Local Media API Routes (Next.js Route Handlers):**
  - `GET /api/media/logo-animation` (`app/api/media/logo-animation/route.ts`) — Streams `assets/GreenLedger Logo Animation.mp4` (`video/mp4`, immutable cache) used during workspace initialization.
  - `GET /api/media/landing-intro` (`app/api/media/landing-intro/route.ts`) — Serves landing intro media.
- **Excluded Sub-App:** `gl-admin/` (excluded in `tsconfig.json`) is a separate Platform Super-Admin Next.js application (manage tenants, global emission factors, promotions, rulesets). Tenants do not access `gl-admin`.

---

## 2. Authentication, Middleware, Session Lifecycle & Error Handling

### 2.1 Auth Storage & Token Management (`lib/auth/constants.ts`, `lib/auth/token.ts`)
- **Cookie & Storage Keys:** `AUTH_COOKIE_NAME = "auth_token"`, `AUTH_STORAGE_KEY = "auth_token"`.
- `setAuthToken(token)`:
  - Stores JWT in `localStorage` under `"auth_token"`.
  - Sets cookie `auth_token=<encoded>; Path=/; Max-Age=86400; SameSite=Lax` (plus `; Secure` when `https:`).
  - Dispatches `window.dispatchEvent(new Event("app:auth-changed"))` so `NotificationProvider` immediately connects SSE.
- `getAuthToken()`: Reads `localStorage.getItem("auth_token")` first, falling back to `document.cookie` parsing for `auth_token`.
- `clearAuthToken()`: Removes `auth_token` from `localStorage`, calls `sessionStorage.clear()`, expires the `auth_token` cookie, and dispatches `"app:auth-changed"`.

### 2.2 Route Protection (`middleware.ts` & `TenantShell.tsx`)
1. **Edge Middleware (`middleware.ts`):**
   - Checks for `auth_token` cookie on `PROTECTED_PREFIXES`:
     `/dashboard`, `/tenant-cbam`, `/facilities`, `/emissions`, `/energy-dashboard`, `/activities`, `/reporting-period`, `/team-members`, `/tenant`, `/user`, `/audit-logs`, `/brsr`, `/scope-3`, `/initializing`, `/risk-assessment`, `/notifications`, `/settings`.
   - Unauthenticated requests to any protected prefix redirect to `/login?redirect=<pathname>`.
   - Authenticated requests (cookie present) to `/login` or `/register` redirect to `/dashboard`.
2. **Client Shell Guard (`components/layout/TenantShell.tsx`):**
   - Uses `useSyncExternalStore` to check `getAuthToken()`.
   - If `isAuthenticated === false`, redirects client-side via `router.replace("/login?redirect=" + encodeURIComponent(pathname))`.
   - Note: `/lwg` and its subroutes are not in `PROTECTED_PREFIXES` in `middleware.ts`, so they rely on `TenantShell` + `app/(tenant)/lwg/layout.tsx` (`<ProtectedRoute feature="lwg" ...>`).

### 2.3 Login, MFA & Registration Handoff (`lib/auth/api.ts`, `components/auth/LoginForm.tsx`)
- **Credentials Login:** `POST /user/auth/login` (`publicApi`).
  - If MFA is disabled: returns `access_token`, calls `setAuthToken`, navigates to `/initializing` (or redirect target).
  - If MFA is enabled: returns `{ mfa_required: true, session_identifier, mfa_methods, active_mfa_method, recovery_codes_available }`.
- **MFA Challenge Verification:**
  - `POST /user/auth/mfa/verify` — Verifies 6-digit `totp`, `email_otp`, or backup `recovery_code`.
  - `POST /user/auth/mfa/challenge` — Switches active login MFA method (`totp` <-> `email_otp`; calling with `email_otp` triggers sending a 6-digit email OTP).
  - `POST /user/auth/mfa/resend` — Resends 6-digit Email OTP.
- **Logout:** `logoutUser(redirectTo = "/login")` calls `POST /user/auth/logout` (`privateApi`), always runs `clearAuthToken()`, and calls `window.location.replace(redirectTo)`.
- **Tenant Registration:** `POST /user/auth/register` (`publicApi`) registers company details, admin user, and optional onboarding reporting period and initial facility.

### 2.4 Post-Login Workspace Initialization (`/initializing` — `app/(tenant)/initializing/page.tsx`)
- Renders full-screen outside the sidebar/topbar chrome (`TenantShell` suppresses `Sidebar` and `TopBar` when `pathname === "/initializing"`).
- **Phase 1 (Video Loading):** Plays `/GreenLedger Logo Animation.mp4` (fallback `/api/media/logo-animation`) with a 5.2s safety timeout while `useTenantProfile()` (`GET /tenant/profile`) and image assets (background, tenant banner, logo) load in parallel.
- **Phase 2 (Workspace Cache Card):** Displays tenant banner, logo, company name, tenant code, city/country, 4-segment progress bar (`SERVER` -> `REGISTRY` -> `METRICS` -> `SYNCED`), step labels, and a 5-line scrolling terminal sync feed. On 100%, redirects to `?redirect=...` (if safe internal path) or `/dashboard`.

### 2.5 HTTP Interceptors & Standardized Error Envelope (`lib/http/client.ts`, `lib/utils/error.ts`)
- **`publicApi` & `privateApi`:** Axios instances (`timeout: 15000ms`, `Content-Type: application/json`).
- **Request Interceptor (`privateApi`):** Injects `Authorization: Bearer <token>`.
- **Response Interceptor (`privateApi`):**
  - **401 Unauthorized:** Unless `error.error_code` is in `NON_SESSION_401_ERROR_CODES` (`"AUTH_INVALID_CREDENTIALS"` or `"AUTH_TOTP_CODE_ALREADY_USED"`), clears auth token and redirects browser to `/login`.
  - **403 Forbidden:** If `error.error_code === "AUTH_PERMISSION_DENIED"`, dispatches `window.dispatchEvent(new CustomEvent("app:access-denied", { detail: { message, detail } }))`.
- **Standard API Envelope (`APIResponseEnvelope<T>`):**
  ```ts
  {
    success: boolean;
    status_code: number;
    message: string;
    data: T | null;
    error: {
      error_code?: string;
      detail?: string | null;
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
    } | null;
    method?: string;
    path?: string;
    timestamp?: string;
  }
  ```
- Helpers: `unwrapApiResponse()`, `toApiRequestError()`, `getErrorMessage()`, `getApiErrorCode()`, and `ApiRequestError` class (strips `"Value error, "` prefixes from Pydantic validation messages).

---

## 3. Application Shell, Layout, CSS, Stores & Shared UI Components

### 3.1 Provider Hierarchy (`app/layout.tsx`, `app/(tenant)/layout.tsx`)
1. `RootLayout` (`app/layout.tsx`):
   - Loads Google Fonts: `Inter` (`--font-inter`), `Plus_Jakarta_Sans` (`--font-display`), `JetBrains_Mono` (`--font-jetbrains`), plus `@material-symbols/font-400/outlined.css`.
   - Wraps children in:
     - `QueryProvider` (`components/providers/QueryProvider.tsx`)
     - `NotificationProvider` (`components/providers/NotificationProvider.tsx`) — manages SSE connection, audio unlock, initial unread count, and `NotificationToastContainer`
     - `CookieConsentOverlay` (`components/ui/CookieConsentOverlay.tsx`)
     - `GoogleAnalyticsProvider` (`components/providers/GoogleAnalyticsProvider.tsx`, using `NEXT_PUBLIC_GA_MEASUREMENT_ID` and consent store)
2. `TenantLayout` (`app/(tenant)/layout.tsx`):
   - Wraps children in `ThemeProvider` (`components/providers/ThemeProvider.tsx`, currently pinned to `"light"` Clarity ESG theme; removes `dark` class from `<html>`).
   - Prefetches `/images/lwg/leather-tannery-banner.webp`.
   - Renders `TenantShell`.

### 3.2 Shell Chrome: Sidebar, TopBar & UserNavMenu
- **`TenantShell` (`components/layout/TenantShell.tsx`):**
  - Renders `<Sidebar />`, `<TopBar />`, and `<main>` with dynamic `marginLeft` (`16rem` expanded, `5rem` collapsed) and `paddingTop: "6rem"`.
  - Applies Framer Motion page transitions (`opacity: 0 -> 1`, `y: 4 -> 0`, `0.15s`) keyed by `pathname`.
- **`Sidebar` (`components/layout/Sidebar.tsx`, `components/layout/sidebar-nav.ts`):**
  - Fixed left rail (`z-50`), width `256px` expanded / `80px` collapsed (`useSidebarStore`), spring animation (`stiffness: 300, damping: 30`), circular collapse/expand chevron toggle button at `top-20`.
  - Brand header links to `/dashboard` with `GLLogo.png` + `"GreenLedger / GHG ACCOUNTING"`.
  - Menu items are dynamically filtered by `user?.ui_navigation` (`UINavigationManifest`):
    1. **Top Flat Items (`MAIN_NAV`):**
       - `Dashboard` (`dashboard` icon) -> `/dashboard` (`featureKey: "analytics"`)
       - `EU CBAM` (`verified` icon) -> `/tenant-cbam` (`featureKey: "cbam"`)
       - `Risk Assessment` (`thunderstorm` icon) -> `/risk-assessment` (always visible in sidebar; module itself enforces `climate_risk` permissions)
       - `Leather` (`workspace_premium` icon) -> `/lwg` (`featureKey: "lwg"`)
    2. **Collapsible Group — `Activities` (`energy_savings_leaf` icon):**
       - `Fuel` -> `/activities/fuel` (`featureKey: "scope_1"`)
       - `Electricity` -> `/activities/electricity` (`featureKey: "scope_2"`)
       - `Value Chain` -> `/scope-3` (`featureKey: "scope_3_cat1"`, visibility checked against `navManifest.scope_3`)
    3. **Collapsible Group — `BRSR` (`analytics` icon):**
       - `BRSR Reporting` -> `/brsr` (`featureKey: "brsr"`)
    4. **Collapsible Group — `EIA/NIPL` (`air` icon):**
       - `Air Emissions` -> `/brsr/air` (`featureKey: "eia"`)
    5. **After Collapsible Groups:**
       - `Team Members` (`group` icon) -> `/team-members` (`featureKey: "team_members"`)
    6. **Bottom Pinned (`BOTTOM_NAV`):**
       - `Audit Logs` (`history` icon) -> `/audit-logs` (`featureKey: "audit_trails"`)
- **`TopBar` (`components/layout/TopBar.tsx`):**
  - Fixed top bar (`h-16`, `z-40`), dynamically pads left (`17rem` expanded, `6rem` collapsed).
  - Left slot:
    - On `/dashboard` or `/energy-dashboard`: renders the `Emissions` (`/dashboard`) vs `Energy` (`/energy-dashboard`) tab switcher.
    - On all other routes: renders breadcrumb `GreenLedger ESG / <route-label>`. For `/risk-assessment/<uuid>`, also appends `FY <year> assessment v<version>` from cached `useRiskAssessment(riskId)`.
  - Right slot: `<NotificationBell />`, Help button (`help_outline`), vertical divider, and `<UserNavMenu />`.
- **`UserNavMenu` (`components/layout/UserNavMenu.tsx`):**
  - Avatar image (`user.logo || user.avatar`) or initials circle with active MFA green dot indicator.
  - Dropdown shows user's full name, email, role badge, MFA badge, and links:
    - `User Profile` -> `/user` ("Profile, bio & MFA security")
    - `Tenant Profile` -> `/tenant` ("Organization & corporate details")
    - `Facilities` -> `/facilities` ("Operational centers & sites")
    - `Reporting Period` -> `/reporting-period` ("Fiscal cycles & statutory years")
    - `Notification Settings` -> `/settings/notifications` ("In-app, email digests & quiet hours")
    - `Log out` -> calls `logoutUser()`.

### 3.3 Zustand Stores (`stores/*`)
| Store File | Hook | State & Actions |
|---|---|---|
| `stores/sidebar-store.ts` | `useSidebarStore` | `collapsed: boolean`, `toggle()`, `setCollapsed(boolean)` |
| `stores/notification-store.ts` | `useNotificationStore` | `unreadCount: number \| null`, `connectionStatus` (`"connecting" \| "connected" \| "reconnecting" \| "disconnected"`), `toasts: ActiveToastItem[]` (deduplicated, max 4 visible), `selectedNotificationForDelivery`, `setUnreadCount`, `decrementUnreadCount`, `incrementUnreadCount`, `setConnectionStatus`, `addToast`, `dismissToast`, `clearToasts`, `setSelectedNotificationForDelivery` |
| `stores/cookie-consent-store.ts` | `useCookieConsentStore` | Cookie consent state synchronized with `GoogleAnalyticsProvider` and `CookieConsentOverlay` |

### 3.4 CSS Architecture & Design Tokens (`app/globals.css`, `styles/dashboard.css`)
- **`app/globals.css`:** Imports Tailwind CSS v4 (`@import "tailwindcss";`) and `../styles/dashboard.css`. Defines base typography (`--font-sans`, `--font-display`, `--font-mono`), `.tabular-nums`, `.font-headline-xl/lg/md/sm`, `.font-body-lg/md/sm`, `.font-label-md/sm`, scrollbar utilities (`.scrollbar-hide`, `.scrollbar-thin`), and animation utilities (used mainly on public/auth pages).
- **`styles/dashboard.css` (Clarity ESG Light Theme):**
  - **Surface Tokens:** `--gl-surface: #f8f9fa`, `--gl-background: #f8f9fa`, `--gl-surface-container-lowest: #ffffff`, `--gl-surface-container-low: #f3f4f5`, `--gl-surface-container: #edeeef`, `--gl-surface-container-high: #e7e8e9`, `--gl-surface-container-highest: #e1e3e4`, `--gl-surface-dim: #d9dadb`.
  - **Text & Outline Tokens:** `--gl-on-surface: #191c1d`, `--gl-on-surface-variant: #45464c`, `--gl-outline: #76777d`, `--gl-outline-variant: #c6c6cd`.
  - **Brand & Semantic Tokens:** `--gl-primary: #000000`, `--gl-primary-container: #141b2b`, `--gl-secondary: #006c49`, `--gl-secondary-container: #6cf8bb`, `--gl-on-secondary-container: #00714d`, `--gl-secondary-fixed-dim: #4edea3`, `--gl-tertiary-container: #001a42`, `--gl-on-tertiary-container: #3980f4`, `--gl-error: #ba1a1a`, `--gl-error-container: #ffdad6`, `--gl-on-error-container: #93000a`.
  - **Chart & Data Tokens:** `--gl-data-green: #10b981`, `--gl-data-blue: #60a5fa`, `--gl-data-error: #ef4444`, `--gl-chart-esg-teal: #0d9488`, `--gl-chart-solar: #fbbf24`, `--gl-chart-wind: #3b82f6`, `--gl-chart-grid: #cbd5e1`, `--gl-nav-connector: #10b981`.
  - **Layout Variables:** `--gl-sidebar-width: 16rem`, `--gl-sidebar-collapsed-width: 5rem`, `--gl-header-offset: 17rem`, `--gl-header-offset-collapsed: 6rem`.
  - **Tailwind `@theme inline`:** Maps all `--gl-*` CSS variables to Tailwind utility colors (`bg-surface`, `text-primary`, `text-secondary`, `border-outline-variant`, etc.), `--spacing-card-padding: 1.25rem`, `--spacing-gutter: 1rem`, `--spacing-section-gap: 2rem`, `--radius-lg: 0.25rem`, `--radius-xl: 0.5rem`.
  - **Custom Utility Classes:** `.gl-dashboard`, `.gl-dashboard-scroll`, `.no-scrollbar`, `.chart-grid-bg`, `.tree-line`, `.tree-line-vertical`, `.nav-connector`, `.nav-connector-glow`, `.timeline-connector`, `.progress-grow`, `.fab-pulse`.

### 3.5 Shared UI Primitives (`components/ui/*` & `components/icons/MaterialIcon.tsx`)
- `MaterialIcon`: Renders Material Symbols Outlined (`size`: `xs`=12px, `sm`=16px, `md`=20px, `lg`=24px; `filled?: boolean`).
- `Button`: CVA variants `primary` (black pill), `secondary` (white bordered), `ghost`, `danger`, `surface`; sizes `sm`, `md`, `lg`, `icon`.
- `Card`, `CardHeader` (`tone`: `"strip"` muted header vs `"flat"` white header; `bordered`), `CardBody`.
- `Badge`: Variants `positive`, `negative`, `active`, `neutral`, `tag`; sizes `sm`, `md`.
- `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`.
- `Modal`: Portal to `document.body`, backdrop blur, body scroll lock, Escape & backdrop click close.
- `Input`, `CustomSelect`, `Calendar`, `DatePicker`, `OtpInput`, `ProgressBar`, `DataQualityBar` (5-segment indicator), `FormErrorSummary` (lists validation errors and scrolls/highlights `#form-field-<key>`), `NotFoundUI`, `CookieConsentOverlay`.

---

## 4. Role-Based Access Control (RBAC)

### 4.1 Roles & Access Hierarchy (`lib/rbac/types.ts`, `lib/rbac/constants.ts`, `lib/rbac/utils.ts`)
- **Roles (`UserRole`):** `TENANT_OWNER`, `TENANT_ADMIN`, `ESG_TEAM`, `FACILITY_HEAD`, `AUDITOR`, `CUSTOM`.
- **Access Levels (`AccessLevel` & `ACCESS_RANK`):** `none` (0) < `read` (10) < `write` (20) < `admin` (30).
- **Superuser Override:** `TENANT_OWNER` and `TENANT_ADMIN` automatically resolve to `"admin"` on all features and bypass `checkPermission()`.
- **Custom Overrides:** Stored in `user.custom_permissions` and layered over `ROLE_DEFAULT_PERMISSIONS` to compute `effective_permissions` and `ui_navigation` (`UINavigationManifest`).

### 4.2 Complete Default Permissions Matrix (`ROLE_DEFAULT_PERMISSIONS`)
| Feature Key | Label | Route | TENANT_OWNER / ADMIN | ESG_TEAM | FACILITY_HEAD | AUDITOR | CUSTOM |
|---|---|---|---|---|---|---|---|
| `scope_1` | Scope 1: Direct Combustion (Fuel) | `/activities/fuel` | `admin` | `write` | `write` | `read` | `read` |
| `scope_2` | Scope 2: Purchased Electricity | `/activities/electricity` | `admin` | `write` | `write` | `read` | `read` |
| `scope_3_cat1` | Scope 3 Cat 1: Purchased Goods & Services | `/scope-3/category-1` | `admin` | `write` | `read` | `read` | `none` |
| `scope_3_cat2` | Scope 3 Cat 2: Capital Goods | `/scope-3/category-2` | `admin` | `write` | `read` | `read` | `none` |
| `scope_3_cat3` | Scope 3 Cat 3: Fuel & Energy (WTT) | `/scope-3/category-3` | `admin` | `write` | `read` | `read` | `none` |
| `scope_3_cat4` | Scope 3 Cat 4: Upstream Transportation | `/scope-3/category-4` | `admin` | `write` | `read` | `read` | `none` |
| `scope_3_cat5` | Scope 3 Cat 5: Waste Generated in Operations | `/scope-3/category-5` | `admin` | `write` | `read` | `read` | `none` |
| `scope_3_cat6` | Scope 3 Cat 6: Business Travel | `/scope-3/category-6` | `admin` | `write` | `read` | `read` | `none` |
| `scope_3_cat7` | Scope 3 Cat 7: Employee Commuting | `/scope-3/category-7` | `admin` | `write` | `read` | `read` | `none` |
| `scope_3_cat9` | Scope 3 Cat 9: Downstream Transportation | `/scope-3/category-9` | `admin` | `write` | `read` | `read` | `none` |
| `scope_3_cat15` | Scope 3 Cat 15: Investments & Financed | `/scope-3/category-15` | `admin` | `write` | `read` | `read` | `none` |
| `brsr` | India SEBI BRSR Reporting | `/brsr` | `admin` | `write` | `read` | `read` | `none` |
| `cbam` | EU Carbon Border Adjustment (CBAM) | `/tenant-cbam` | `admin` | `write` | `none` | `read` | `none` |
| `eia` | Industrial Chimney EIA Air Emissions | `/brsr/air` | `admin` | `write` | `none` | `read` | `none` |
| `lwg` | Leather Working Group (LWG) | `/lwg` | `admin` | `write` | `read` | `read` | `none` |
| `facilities` | Facilities & Meters Management | `/facilities` | `admin` | `write` | `write` | `read` | `read` |
| `reporting_periods` | Reporting Accounting Periods | `/reporting-period` | `admin` | `write` | `read` | `read` | `read` |
| `analytics` | GHG Protocols & Energy Analytics | `/dashboard` | `admin` | `write` | `read` | `read` | `read` |
| `team_members` | Team Members & Permissions | `/team-members` | `admin` | `none` | `none` | `none` | `none` |
| `audit_trails` | Compliance Audit Trails | `/audit-logs` | `admin` | `read` | `none` | `read` | `none` |

> **Additional Permission Key (`climate_risk`):** Used by the Climate Risk Assessment module (`/risk-assessment`), fetched via `GET /user/auth/permissions` (`effective_permissions.climate_risk`): `read` = client/report-only view, `write` = analyst (edit setup, run models, submit), `admin` = approver (override ratings, approve, reopen, create new version).

### 4.3 RBAC Enforcement Components (`components/rbac/*`, `lib/rbac/hooks.ts`)
- `useCurrentUser()` — React Query (`["user", "me"]`, 1-min staleTime) calling `GET /user/auth/me` and normalizing `permissions` & `ui_navigation`.
- `usePermission(feature, requiredLevel)` — Returns `{ user, isLoading, isError, allowed, currentLevel, canRead, canWrite, canAdmin, hasAccess }`.
- `<ProtectedRoute feature requiredLevel featureTitle>` — Page-level guard; shows spinner while loading, or renders `<AccessDeniedDialog />` (HTTP 403 modal with 5-second countdown auto-redirecting to `/dashboard`, plus "Go Back" and "Go to Dashboard" buttons).
- `<Authorize feature level fallback disabledTooltip>` — Component/action-level guard; hides child (or renders `fallback`) if unauthorized, or clones element as `disabled` with `disabledTooltip` if `disabledTooltip` is supplied.

---

## 5. Complete Authenticated Route Directory (`app/(tenant)/*`)

| Route Path | Page File | RBAC Gate | Purpose |
|---|---|---|---|
| `/initializing` | `app/(tenant)/initializing/page.tsx` | Authenticated | Post-login video + workspace cache initialization screen |
| `/dashboard` | `app/(tenant)/dashboard/page.tsx` | `analytics:read` | Executive GHG Emissions Dashboard (Scopes 1–3, Gas Matrix, Trends, Top Sources, Facilities) |
| `/energy-dashboard` | `app/(tenant)/energy-dashboard/page.tsx` | `analytics:read` | Energy & Captive Generation Dashboard (WHRB, FBC, Grid vs Captive, Facility Energy) |
| `/activities` | `app/(tenant)/activities/page.tsx` | `scope_1:read` | Fuel Activity Log overview |
| `/activities/fuel` | `app/(tenant)/activities/fuel/page.tsx` | `scope_1:read` | Scope 1 Fuel Activity Log with filter drawer, summary, table, modals & Excel export |
| `/activities/fuel/create` | `app/(tenant)/activities/fuel/create/page.tsx` | `scope_1:read` (page; create action) | Create single Scope 1 fuel/refrigerant activity (+ custom fuel creation + document upload) |
| `/activities/fuel/bulk` | `app/(tenant)/activities/fuel/bulk/page.tsx` | `scope_1:read` | Download Excel template & bulk upload Scope 1 fuel activities |
| `/activities/fuel/[id]` | `app/(tenant)/activities/fuel/[id]/page.tsx` | `scope_1:read` | Full forensic Fuel Activity Detail view (4 tabs: Overview, Factors, Forensic, Documents) |
| `/activities/electricity` | `app/(tenant)/activities/electricity/page.tsx` | `scope_2:read` | Scope 2 Electricity Activity Log with filters, summary, table, modals & Excel export |
| `/activities/electricity/create` | `app/(tenant)/activities/electricity/create/page.tsx` | `scope_2:read` | Log Scope 2 Grid Import, Renewable, Captive (WHRB/FBC), Market Instruments, & Purchased Steam/Heat/Cooling |
| `/facilities` | `app/(tenant)/facilities/page.tsx` | `facilities:read` | Facilities portfolio summary, table & Sub-Units management modal |
| `/facilities/create` | `app/(tenant)/facilities/create/page.tsx` | `facilities:write` | Register a new facility with boundary controls, address & scope toggles |
| `/reporting-period` | `app/(tenant)/reporting-period/page.tsx` | `reporting_periods:read` | Reporting periods list, status (`open`/`closed`/`locked`), and Scope 1/2 totals |
| `/reporting-period/create` | `app/(tenant)/reporting-period/create/page.tsx` | `reporting_periods:write` | Create a new financial/reporting accounting period |
| `/scope-3` | `app/(tenant)/scope-3/page.tsx` | `scope_3_cat1:read` | Scope 3 Value Chain Executive Dashboard (9 tracked categories, trends, vendor hotspots) |
| `/scope-3/category-1` | `app/(tenant)/scope-3/category-1/page.tsx` | `scope_3_cat1:read` | Cat 1: Purchased Goods & Services (US EPA USEEIO spend-based) |
| `/scope-3/category-2` | `app/(tenant)/scope-3/category-2/page.tsx` | `scope_3_cat2:read` | Cat 2: Capital Goods (US EPA USEEIO spend-based) |
| `/scope-3/category-3` | `app/(tenant)/scope-3/category-3/page.tsx` | `scope_3_cat3:read` | Cat 3: Fuel & Energy Activities (WTT Fuels + Grid T&D Losses) |
| `/scope-3/category-4` | `app/(tenant)/scope-3/category-4/page.tsx` | `scope_3_cat4:read` | Cat 4: Upstream Transport & Distribution (UK DEFRA freighting goods) |
| `/scope-3/category-5` | `app/(tenant)/scope-3/category-5/page.tsx` | `scope_3_cat5:read` | Cat 5: Waste Generated in Operations (treatment methods & waste types) |
| `/scope-3/category-6` | `app/(tenant)/scope-3/category-6/page.tsx` | `scope_3_cat6:read` | Cat 6: Business Travel (multi-leg Land/Air/Sea journeys) |
| `/scope-3/category-7` | `app/(tenant)/scope-3/category-7/page.tsx` | `scope_3_cat7:read` | Cat 7: Employee Commuting (multi-leg transit/commute journeys) |
| `/scope-3/category-9` | `app/(tenant)/scope-3/category-9/page.tsx` | `scope_3_cat9:read` | Cat 9: Downstream Transport & Distribution (UK DEFRA freighting goods) |
| `/scope-3/category-15` | `app/(tenant)/scope-3/category-15/page.tsx` | `scope_3_cat15:read` | Cat 15: Investments & Financed Emissions (PCAF asset classes) |
| `/scope-3/[categorySlug]` | `app/(tenant)/scope-3/[categorySlug]/page.tsx` | Mapped `scope_3_cat*` | Fallback template view for unimplemented categories (Cat 8, 10, 11, 12, 13, 14) |
| `/brsr` | `app/(tenant)/brsr/page.tsx` | `brsr:read` | India SEBI BRSR Workspace (Overview, Sections A, B, C Env, C Social & Gov, Review & Export, PDF modal) |
| `/brsr/energy` | `app/(tenant)/brsr/energy/page.tsx` | Redirect | Server-side `redirect("/brsr?section=env-energy")` |
| `/brsr/water` | `app/(tenant)/brsr/water/page.tsx` | Redirect | Server-side `redirect("/brsr?section=env-water")` |
| `/brsr/waste` | `app/(tenant)/brsr/waste/page.tsx` | Redirect | Server-side `redirect("/brsr?section=env-waste")` |
| `/brsr/sg` | `app/(tenant)/brsr/sg/page.tsx` | Redirect | Server-side `redirect("/brsr?section=sg-p1")` |
| `/brsr/air` | `app/(tenant)/brsr/air/page.tsx` | `eia:read` (in `BrsrAirPage`) | Dedicated EIA/NIPL Industrial Chimney Stack Air Emissions workspace |
| `/tenant-cbam` | `app/(tenant)/tenant-cbam/page.tsx` | `cbam:read` | EU CBAM Executive Overview (KPIs, installation summary, goods, processes, source streams) |
| `/tenant-cbam/catalog` | `app/(tenant)/tenant-cbam/catalog/page.tsx` | `cbam:read` | EU CBAM Master Catalog, Guided CN Code Resolver & IPCC Fuels |
| `/tenant-cbam/installation` | `app/(tenant)/tenant-cbam/installation/page.tsx` | `cbam:read` | Sheet `A_InstData`: Installation profile, verifier, goods G1..G10, processes P1..P10, precursors PP1..PP20 |
| `/tenant-cbam/source-streams` | `app/(tenant)/tenant-cbam/source-streams/page.tsx` | `cbam:read` | Sheet `B_EmInst`: 75-slot deterministic source stream emissions grid & SEE Excel export |
| `/lwg` | `app/(tenant)/lwg/page.tsx` | `lwg:read` + Profile Guard | Leather Working Group Executive Dashboard (Readiness, Intensities, 24-month matrix, Gaps, Medal, 17 Sections) |
| `/lwg/onboarding` | `app/(tenant)/lwg/onboarding/page.tsx` | `lwg:read` | LWG Tannery Profile Onboarding Wizard |
| `/lwg/production` | `app/(tenant)/lwg/production/page.tsx` | `lwg:read` + Profile Guard | LWG Section 5 Monthly Production ledger (`m²` & `sq ft`) |
| `/lwg/energy` | `app/(tenant)/lwg/energy/page.tsx` | `lwg:read` + Profile Guard | LWG Section 10 Monthly Energy consumption & GJ calculator |
| `/lwg/water` | `app/(tenant)/lwg/water/page.tsx` | `lwg:read` + Profile Guard | LWG Section 11 Monthly Water usage & meter tracking |
| `/lwg/evidence` | `app/(tenant)/lwg/evidence/page.tsx` | `lwg:read` + Profile Guard | LWG Sections 1–17 Evidence Vault & permit expiry tracker |
| `/lwg/audit-simulation` | `app/(tenant)/lwg/audit-simulation/page.tsx` | `lwg:read` + Profile Guard | LWG Interactive Medal Simulator & Holding-Down Bottleneck analyzer |
| `/lwg/departments` | `app/(tenant)/lwg/departments/page.tsx` | `lwg:read` + Profile Guard | LWG Tannery profile settings & factory departments manager |
| `/lwg/excel-tools` | `app/(tenant)/lwg/excel-tools/page.tsx` | `lwg:read` + Profile Guard | LWG Excel template download, bulk import & Auditor Data Pack export |
| `/risk-assessment` | `app/(tenant)/risk-assessment/page.tsx` | `climate_risk` access | Climate Risk Assessments list & creation |
| `/risk-assessment/[id]` | `app/(tenant)/risk-assessment/[id]/page.tsx` | `climate_risk` access | Assessment workspace (Setup, Physical Risk, Transition Risk, Summary & Report) |
| `/risk-assessment/config` | `app/(tenant)/risk-assessment/config/page.tsx` | `climate_risk` access | Read-only Risk Ruleset versions, NGFS carbon prices, thresholds & hazard mapping |
| `/team-members` | `app/(tenant)/team-members/page.tsx` | `team_members:read` | Team directory, role badges, MFA status, permissions drawer & admin TOTP reset |
| `/team-members/create` | `app/(tenant)/team-members/create/page.tsx` | `team_members:admin` | Invite/create new team member with role & custom permissions |
| `/tenant` | `app/(tenant)/tenant/page.tsx` | Authenticated | Organization Tenant Profile, GHG Consolidation Approach, quotas & corporate metadata |
| `/user` | `app/(tenant)/user/page.tsx` | Authenticated | Personal profile editor, facility assignment, Email OTP & TOTP Authenticator MFA |
| `/audit-logs` | `app/(tenant)/audit-logs/page.tsx` | `audit_trails:read` | Immutable Compliance Audit Trails (Timeline & Forensic Diff views + JSON export) |
| `/notifications` | `app/(tenant)/notifications/page.tsx` | Authenticated | Notification Center (Inbox/Archived, filters, read/unread/archive/delete, delivery audit) |
| `/settings/notifications` | `app/(tenant)/settings/notifications/page.tsx` | Authenticated | Global channels, digest frequencies, quiet hours, snooze & 14-category notification matrix |

---

## 6. Module-by-Module Deep Breakdown (UI, Modules, Components, APIs & Business Logic)

### 6.1 Executive Dashboards (`/dashboard` & `/energy-dashboard`)
**Files:**
- Pages: `app/(tenant)/dashboard/page.tsx`, `app/(tenant)/energy-dashboard/page.tsx`
- Data Layer: `lib/dashboard/api.ts`, `lib/dashboard/hooks.ts`, `lib/dashboard/types.ts`, `lib/dashboard/data.ts`, `lib/dashboard/chart-theme.ts`
- Components (`components/dashboard/`): `DashboardView.tsx`, `DashboardHeader.tsx`, `DashboardSkeleton.tsx`, `TenantDashboardBanner.tsx`, `TopHeroKpiBanner.tsx`, `ScopeKpiCardsGrid.tsx`, `GasSegregationMatrix.tsx`, `ScopeDistributionSection.tsx`, `MultiYearEmissionsTrendChart.tsx`, `DetailedSourceBreakdowns.tsx`, `TopEmissionSourcesTable.tsx`, `RecentActivity.tsx`, `FacilityTable.tsx`, `EnergyDashboardView.tsx`, `EnergyHeader.tsx`, `EnergyTrendChart.tsx`, `EnergyMixDonut.tsx`, `EnergyHierarchyChart.tsx`, `EnergySourceTree.tsx`, `CaptiveGenerationChart.tsx`, `BoilerFuelMix.tsx`, `FacilityEnergyTable.tsx`, `MetricCard.tsx`, `EmissionsTrendChart.tsx`, `Scope1Breakdown.tsx`, `Scope2Donut.tsx`, `ScopeComparisonChart.tsx`, `AiAssistantFAB.tsx`.

**API Endpoints:**
- `GET /tenant/ghg/dashboard` (`useGhgDashboard(params)`): Optional query params `scope`, `start_date`, `end_date`, `facility_id`, `reporting_period_id`, `status` (`draft|submitted|approved|verified|rejected`), `data_quality_tier` (`tier_1_measured|tier_2_calculated|tier_3_estimated`), `exclude_amendments`.
- `GET /tenant/energy/dashboard` (`useEnergyDashboard()`).

**Features & UI Layout:**
- **GHG Emissions Dashboard (`/dashboard`):**
  1. `DashboardHeader` + `TenantDashboardBanner` (shows tenant branding).
  2. `TopHeroKpiBanner`: Total GHG Emissions (`tCO2e`, YoY change %) and Emissions Intensity (`tCO2e / tonne product` and `tCO2e / M INR revenue`).
  3. `ScopeKpiCardsGrid`: 4 cards — Scope 1 Direct (`#f97316`), Scope 2 Indirect (`#3b82f6`), Scope 3 Value Chain (`#10b981`), Biogenic Emissions (`#a855f7`), each with `tCO2e`, share % of total, and YoY delta.
  4. `GasSegregationMatrix`: Breaks down `CO2`, `CH4`, `N2O`, and `Biogenic CO2` across Scope 1, Scope 2, Scope 3, and Overall/Total with unit selector (`kg` vs `t` vs `tCO2e`) and GWP basis awareness.
  5. `ScopeDistributionSection` (5 cols) + `MultiYearEmissionsTrendChart` (7 cols): Donut/stacked distribution with Scope vs Gas toggle alongside multi-year trend (`FY 2024-25`, `FY 2025-26`, etc.) with gas-level breakdown.
  6. `DetailedSourceBreakdowns`:
     - Scope 1: Stationary Combustion, Mobile Combustion, Process Emissions, Fugitive Emissions + gas breakdown.
     - Scope 2: Purchased Electricity, Purchased Steam, Purchased Heat/Cooling + Location-based vs Market-based totals.
     - Scope 3: Per-category breakdown (`category_code`, `category_name`, `tco2e`, `share_pct`).
  7. `TopEmissionSourcesTable` (top 5 sources across all scopes) + `RecentActivity` feed (up to 12 recent Scope 1/2/3 activities).
  8. `FacilityTable`: Top 5 facilities showing code, city/country, status (`ACTIVE`/`INACTIVE`), emissions, YoY change, data quality (`measured_pct`), and `CO2`/`CH4`/`N2O` mix.
  9. `AiAssistantFAB`: Floating bottom-right `"Ask Assistant / AI Insights Ready"` button.

- **Energy Dashboard (`/energy-dashboard`):**
  1. 4 Metric Cards: Total Energy Consumed (`MWh`), Captive Generated (`MWh` + Self-Reliance % trend), Grid Sourced (`MWh` + Grid Dependency % trend), Grid Displacement (`%`).
  2. `EnergyTrendChart` (8 cols, monthly Captive vs Grid MWh) + `EnergyMixDonut` (4 cols, Captive Generated vs Grid Purchase %).
  3. `EnergyHierarchyChart` (Captive Fuel Gen, Grid Import, Captive WHRB, Renewable Sourced) + `EnergySourceTree` (hierarchical tree: Captive Generated -> Thermal & Fuel Generation [individual fuels + GJ] & WHRB -> Grid DISCOM Import).
  4. `CaptiveGenerationChart` (Fuel Combustion Gen vs WHRB Recovery) + `BoilerFuelMix` (fuel shares by GJ).
  5. `FacilityEnergyTable`: Facility-level produced, imported, exported, consumed MWh, grid dependency %, and grid displacement MWh.

---

### 6.2 Activities: Scope 1 Fuel & Refrigerants (`/activities`, `/activities/fuel/*`)
**Files:**
- Pages: `app/(tenant)/activities/page.tsx`, `app/(tenant)/activities/fuel/page.tsx`, `app/(tenant)/activities/fuel/create/page.tsx`, `app/(tenant)/activities/fuel/bulk/page.tsx`, `app/(tenant)/activities/fuel/[id]/page.tsx`.
- Data Layer: `lib/activity/api.ts`, `lib/activity/hooks.ts`, `lib/activity/types.ts`, `lib/fuel/api.ts`, `lib/fuel/hooks.ts`, `lib/customFuel/api.ts`, `lib/customFuel/hooks.ts`, `lib/emissionSource/api.ts`, `lib/emissionSource/hooks.ts`, `lib/ghg/api.ts`.
- Components (`components/activity/`): `FuelActivitySummary.tsx`, `FuelActivityTable.tsx`, `FuelActivityDetailModal.tsx`, `FuelActivityDetailView.tsx`, `CustomFuelSection.tsx`, `ActivityDocumentsManager.tsx`, `ExportReportModal.tsx`.

**API Endpoints:**
- **Fuel Activities CRUD & Lifecycle:**
  - `GET /tenant/activity/fuel` — Query filters: `status`, `emission_type` (`stationary|mobile|process|fugitive`), `facility_id`, `sub_unit_id`, `reporting_period_id`, `meter_id`, `fuel_id`, `data_quality_tier`, `activity_start_date`, `activity_end_date`, `page`, `page_size`, `sort_by`, `sort_order`.
  - `GET /tenant/activity/fuel/{activityId}`
  - `POST /tenant/activity/fuel`
  - `PATCH /tenant/activity/fuel/{activityId}`
  - `DELETE /tenant/activity/fuel/{activityId}`
  - `POST /tenant/activity/fuel/{activityId}/submit`
  - `POST /tenant/activity/fuel/{activityId}/approve`
  - `POST /tenant/activity/fuel/{activityId}/reject` (`{ rejected_reason }`)
  - `POST /tenant/activity/fuel/{activityId}/amend`
- **Bulk Excel & Reporting:**
  - `GET /tenant/activity/fuel/excel/template` (Blob `.xlsx`)
  - `POST /tenant/activity/fuel/bulk/excel` (multipart: `reporting_period_id`, optional `source_id`, `file`; returns row-by-row `successes` and `failures`)
  - `GET /tenant/ghg/scope-1/report?start_date=...&end_date=...` (Blob `.xlsx` via `ExportReportModal`)
- **Fuel & Emission Factor Lookups:**
  - `GET /user/emission-factor-sources/active?type=fuel`
  - `GET /user/fuel-categories?type=FUEL|REFRIGERANT&source_id=...&wtt=false`
  - `GET /user/fuels?type=FUEL|REFRIGERANT&category_id=...&source_id=...`
  - `GET /user/fuels/{fuelId}/units` (or `?custom_fuel=true`)
- **Custom Fuels (`lib/customFuel/api.ts`):**
  - `GET /tenant/custom-fuels?source_id=...`
  - `POST /tenant/custom-fuels` & `PUT /tenant/custom-fuels/{customFuelId}` (accepts GCV, NCV, `heat_content_unit` [`KCAL/kg`, `MJ/kg`, `GJ/Tonne`], hydrogen %, moisture %, total carbon %, carbon content `kg/GJ`, fixed carbon as-received/dry basis/total moisture %, oxidation factor default `0.96`, lab report S3 URL).
  - `GET /user/custom-fuels/units`
- **Documents & File Upload:**
  - `POST /tenant/upload/s3` (multipart `file` -> returns S3 URL)
  - `GET /tenant/activity/fuel/{activityId}/documents`
  - `POST /tenant/activity/fuel/{activityId}/documents`
  - `POST /tenant/activity/fuel/{activityId}/documents/presign` (`{ document_name, document_type }`)
  - `DELETE /tenant/activity/fuel/{activityId}/documents/{documentId}`

**Workflow & UI Details:**
- **Status Lifecycle:** `draft` -> `submitted` / `pending` -> `approved` / `verified` (or `rejected` with `rejected_reason`). Approved/verified entries can be amended (`is_amendment = true`, `amended_from_id` linked to original).
- **Fuel Query Type Switching:** Selecting `emissionType` as `process` or `fugitive` automatically queries `REFRIGERANT` categories/fuels; `stationary` or `mobile` queries `FUEL`.
- **Detail Page (`/activities/fuel/[id]`):** 4 tabs (`Overview`, `Factors`, `Forensic`, `Documents`), Recharts Pie/Bar GHG gas breakdowns (`CO2`, `CH4`, `N2O`, `Biogenic CO2`), fuel calorific/density profile, emission factor source standard/version/region/GWP basis, facility/sub-unit context, and supporting documents.

---

### 6.3 Activities: Scope 2 Electricity & Purchased Energy (`/activities/electricity/*`)
**Files:**
- Pages: `app/(tenant)/activities/electricity/page.tsx`, `app/(tenant)/activities/electricity/create/page.tsx`
- Data Layer: `lib/activity/api.ts`, `lib/activity/electricityTypes.ts`, `lib/activity/hooks.ts`
- Components (`components/activity/`): `ElectricityActivitySummary.tsx`, `ElectricityActivityTable.tsx`, `ElectricityActivityDetailModal.tsx`, `ActivityDocumentsManager.tsx`, `ExportReportModal.tsx`.

**API Endpoints:**
- `GET /tenant/activity/electricity` — Filters: `status`, `accounting_method`, `electricity_activity_type`, `has_market_instrument`, `market_instrument_type`, `data_quality_tier`, `source_type`, `facility_id`, `sub_unit_id`, `reporting_period_id`, `activity_start_date`, `activity_end_date`, `page`, `page_size`, `sort_by`, `sort_order`.
- `GET /tenant/activity/electricity/{activityId}`
- `POST /tenant/activity/electricity`
- `PATCH /tenant/activity/electricity/{activityId}`
- `DELETE /tenant/activity/electricity/{activityId}`
- `POST /tenant/activity/electricity/{activityId}/submit`
- `POST /tenant/activity/electricity/{activityId}/approve`
- `POST /tenant/activity/electricity/{activityId}/reject` (`{ rejected_reason }`)
- `POST /tenant/activity/electricity/{activityId}/amend`
- `POST /tenant/activity/electricity/bulk`
- `GET /tenant/activity/electricity/{activityId}/documents`, `POST .../documents`, `DELETE .../documents/{documentId}`
- `GET /tenant/reports/scope2/excel` (fallback `/tenant/ghg/scope-2/report`) and `GET /tenant/ghg/scope-2/report` via `ExportReportModal`.

**Domain Options & Accounting Logic (`create/page.tsx`, `electricityTypes.ts`):**
- **Electricity Activity Types & Source Types:**
  - `grid_import` (Scope 2 Dual Accounting) -> `national_grid`
  - `renewable` (Onsite Solar, Wind, Hydro) -> `solar`, `hydro`, `wind`
  - `captive` (Captive Generation) -> `captive_solar`, `whrb` (Waste Heat Recovery), `fbc` (Fluidized Bed Combustion)
  - `other` -> `waste_fuel`
- **Market-Based Instruments (`hasMarketInstrument`):**
  - Types: `renewable_ppa` (0.0 tCO2e/MWh), `non_renewable_ppa`, `rec`, `irec`, `green_tariff`, `supplier_specific`, `none`.
  - **Market Allocation:** `contracted_electricity_kwh`, `contracted_emission_factor` (units: `tco2_per_mwh`, `kgco2_per_mwh`, `tco2_per_kwh`, `kgco2_per_kwh`), `uncovered_electricity_kwh` (billed at residual/grid factor).
  - **Market Certificate Audit Trail:** `serial_number`, `date_acquired`, `expiration_date`, `quantity`, `certificate_reference`, `is_renewable_certified`.
- **Purchased Energy (Steam / Heating / Cooling):** Optional block (`include_purchased_energy`) capturing quantities in `gj` (or `mj`) and emission factors (`kgco2_per_gj`, `tco2_per_gj`, `kgco2_per_mj`, `tco2_per_mj`).
- **Dual Reporting Output:** Tracks both `location_calculated_t_co2e` (with `location_kg_co2`, `ch4`, `n2o`) and `market_calculated_t_co2e`.

---

### 6.4 Facilities & Sub-Units (`/facilities`, `/facilities/create`)
**Files:**
- Pages: `app/(tenant)/facilities/page.tsx`, `app/(tenant)/facilities/create/page.tsx`
- Data Layer: `lib/facility/api.ts`, `lib/facility/hooks.ts`, `lib/facility/types.ts`
- Components (`components/facility/`): `FacilitySummary.tsx`, `FacilityPortfolioTable.tsx`, `FacilitySubUnitsModal.tsx`.

**API Endpoints:**
- `GET /tenant/facility`
- `GET /tenant/facility/{facilityId}`
- `POST /tenant/facility`
- `GET /tenant/facility/{facilityId}/sub-units` (filters: `active_only`, `sub_unit_type`, `status`)
- `GET /tenant/facility/{facilityId}/sub-units/{subUnitId}`
- `POST /tenant/facility/{facilityId}/sub-units`
- `PATCH /tenant/facility/{facilityId}/sub-units/{subUnitId}`
- `DELETE /tenant/facility/{facilityId}/sub-units/{subUnitId}`

**Sub-Unit Types (`SUB_UNIT_TYPE_LABELS`):**
`raw_material_handling`, `coke_oven`, `sinter_plant`, `pellet_plant`, `lime_dolo_plant`, `blast_furnace`, `dri_plant`, `ferro_alloy_plant`, `steel_melt_shop`, `rolling_mill`, `power_plant`, `utilities`, `auxiliary`, `other` (requires `custom_sub_unit_type`).
Sub-unit statuses: `active`, `inactive`, `decommissioned`.
Facilities track operational/financial control flags, `ownership_percent`, location/timezone, floor area, employee count, and per-facility `scope1_enabled`, `scope2_enabled`, `scope3_enabled`.

---

### 6.5 Reporting Periods (`/reporting-period`, `/reporting-period/create`)
**Files:**
- Pages: `app/(tenant)/reporting-period/page.tsx`, `app/(tenant)/reporting-period/create/page.tsx`
- Data Layer: `lib/reportingPeriods/api.ts`, `lib/reportingPeriods/hooks.ts`, `lib/reportingPeriods/types.ts`
- Components (`components/reportingPeriod/`): `ReportingPeriodSummary.tsx`, `ReportingPeriodTable.tsx`, `CreateReportingPeriodForm.tsx`.

**API Endpoints:**
- `GET /tenant/reporting-periods`
- `POST /tenant/reporting-periods` (`{ name, reporting_year, period_start, period_end }`)

**Details:**
- Statuses: `open`, `closed`, `locked` (tracks `locked_by`, `locked_at`).
- Stores pre-aggregated Scope 1 totals (stationary, mobile, process, fugitive, CO2, CH4, N2O, biogenic CO2) and Scope 2 totals (location-based, market-based, total kWh, self-generated kWh).
- Validation: `period_end` must be strictly after `period_start`.

---

### 6.6 Scope 3 Value Chain (`/scope-3`, `/scope-3/category-*`, `/scope-3/[categorySlug]`)
**Files:**
- Pages: `app/(tenant)/scope-3/page.tsx`, `category-1/page.tsx`, `category-2/page.tsx`, `category-3/page.tsx`, `category-4/page.tsx`, `category-5/page.tsx`, `category-6/page.tsx`, `category-7/page.tsx`, `category-9/page.tsx`, `category-15/page.tsx`, `[categorySlug]/page.tsx`.
- Components (`components/scope3/`):
  - Dashboard: `Scope3DashboardView.tsx`, `Scope3Navbar.tsx`, `Scope3Header.tsx`, `Scope3TopHeroBanner.tsx`, `Scope3KpiCardsGrid.tsx`, `Scope3CategoryDistributionSection.tsx`, `Scope3MonthlyTrendChart.tsx`, `Scope3TrackedCategoriesTable.tsx`, `Scope3HotspotsAndActivities.tsx`, `Scope3GovernanceBanner.tsx`, `Scope3CategoryView.tsx`.
  - Per-Category folders (`category1/`, `category2/`, `category3/`, `category4/`, `category5/`, `category6/`, `category7/`, `category9/`, `category15/`): Each has `*View.tsx`, `*Summary.tsx`, `*Table.tsx`, `*FormModal.tsx`, `*DetailModal.tsx`, `*RejectModal.tsx` (Cat 3 has `Elec` & `Fuel` split summary/table/form modals).
  - Document Vault (`components/scope3/documents/`): `Scope3DocumentsSection.tsx`, `Scope3DocumentManagerModal.tsx`, `FormDocumentAttachmentField.tsx`.

**Implemented vs Unimplemented Categories (`lib/scope3/data.ts`):**
- **Implemented (9 categories):** `category-1`, `category-2`, `category-3`, `category-4`, `category-5`, `category-6`, `category-7`, `category-9`, `category-15`.
- **Unimplemented (6 categories):** Cat 8 (Upstream Leased Assets), Cat 10 (Processing of Sold Products), Cat 11 (Use of Sold Products), Cat 12 (End-of-Life Treatment), Cat 13 (Downstream Leased Assets), Cat 14 (Franchises) — routed to `Scope3CategoryView` template via `[categorySlug]`.
- Dashboard supports two taxonomy views (`Scope3ViewMode`): `"operational"` (Corporate & Operations / Supply Chain & Goods / Product Lifecycle / Business Model) vs `"upstream_downstream"`.

**Category-by-Category APIs & Calculation Models:**
1. **Category 1 (Purchased Goods & Services — `lib/scope3/category1/*`):**
   - Lookups: `GET /user/emission-factor-sources/active?type=supply_chain`, `GET /tenant/scope3/category1/naics_sector?source_id=...`, `GET /tenant/scope3/category1/factors?source_id=...&naics_sector=...`, `GET /tenant/emission-factors/scope3/spend-factors`.
   - CRUD & Workflow: `GET/POST /tenant/scope3/category1/spend`, `GET/PATCH/DELETE .../spend/{id}`, `POST .../submit`, `POST .../verify`, `POST .../reject`, `POST .../amend`.
   - Formula: US EPA USEEIO spend-based using `EPA_2022_EXCHANGE_RATE = 78.60` INR/USD (`spend_in_usd = spend_in_inr / exchange_rate`), computing emissions with margins (`kg_co2e_per_usd_with_margins`), without margins, and margin delta.
2. **Category 2 (Capital Goods — `lib/scope3/category2/*`):**
   - Lookups: `GET /tenant/scope3/category2/naics_sector?source_id=...`, `GET /tenant/scope3/category2/factors?...`.
   - CRUD & Workflow: `GET/POST /tenant/scope3/category2/spend`, `GET/PATCH/DELETE .../spend/{id}`, `.../submit`, `.../verify`, `.../reject`, `.../amend`.
   - Same US EPA USEEIO USD/INR (`78.60`) spend-based methodology for machinery, plant equipment, and vehicles.
3. **Category 3 (Fuel & Energy Activities — `lib/scope3/category3/*`):**
   - Lookups: `GET /tenant/scope3/category3/wtt-fuels`, `GET /tenant/scope3/category3/wtt-fuels/{fuelId}/units`.
   - **Sub-stream A — Upstream WTT Fuels:** `GET/POST /tenant/scope3/category3/fuel`, `PATCH/DELETE .../fuel/{id}`, `.../submit`, `.../verify`, `.../reject`, `.../amend`.
   - **Sub-stream B — Electricity T&D Losses:** `GET/POST /tenant/scope3/category3/electricity`, `PATCH/DELETE .../electricity/{id}`, `.../submit`, `.../verify`, `.../reject`, `.../amend`. Formula: `electricity_consumed_kwh * grid_kg_co2e_per_kwh * td_loss_rate`.
4. **Category 4 (Upstream Transport & Distribution — `lib/scope3/category4/*`, `freighting-goods/*`):**
   - Lookups: `GET /tenant/emission-factors/freighting-goods/categories`, `GET .../types`, `GET .../freighting-goods`.
   - CRUD & Workflow: `GET/POST /tenant/scope3/category4/transport-activities`, `GET .../summary`, `GET/PUT/DELETE .../transport-activities/{id}`, `.../submit`, `.../verify`, `.../reject`, `.../amend` (`POST .../transport-activities/amend`).
   - Methodology: UK DEFRA distance-weight (`tonne.km` * vehicle factor by laden group e.g. `50_percent_laden`).
5. **Category 5 (Waste Generated in Operations — `lib/scope3/category5/*`):**
   - Lookups: `GET /tenant/scope3/category5/waste-types`, `GET .../waste-types/{id}`.
   - CRUD & Workflow: `GET/POST /tenant/scope3/category5/waste`, `PATCH/DELETE .../waste/{id}`, `.../submit`, `.../verify`, `.../reject`, `.../amend`.
   - Methodology: `waste_generated_tonnes * applied_kg_co2e_per_tonne` by treatment method (`landfill`, incineration, recycling, etc.).
6. **Category 6 (Business Travel) & Category 7 (Employee Commuting) (`lib/scope3/travel/*`):**
   - Shared Travel API parameterized by `category=BUSINESS_TRAVEL` or `category=EMPLOYEE_COMMUTING`.
   - Lookups: `GET /tenant/emission-factors/car-types/categories`, `GET /tenant/emission-factors/car-types`, `GET /tenant/emission-factors/air-travel/haul-types`, `GET /tenant/emission-factors/air-travel/cabin-classes`, `GET /tenant/emission-factors/sea-travel/passenger-types`.
   - CRUD & Workflow: `GET/POST /tenant/scope3/travel`, `GET /tenant/scope3/travel/summary`, `GET/PUT/DELETE /tenant/scope3/travel/{id}`, `.../submit`, `.../verify`, `.../reject`, `.../amend`.
   - Supports multi-leg `trips[]` across `LAND`, `AIR` (with haul type, cabin class, radiative forcing `include_rf`), and `SEA`.
7. **Category 9 (Downstream Transport & Distribution — `lib/scope3/category9/*`):**
   - Endpoints: `GET/POST /tenant/scope3/category9/transport-activities`, `GET .../summary`, `GET/PUT/DELETE .../transport-activities/{id}`, `.../submit`, `.../verify`, `.../reject`, `.../amend` (`POST .../transport-activities/amend`).
   - Uses UK DEFRA freighting factors (same mapper as Cat 4).
8. **Category 15 (Investments & Financed Emissions — `lib/scope3/category15/*`):**
   - Lookups: `GET /tenant/scope3/category15/asset-classes`.
   - CRUD & Workflow: `GET/POST /tenant/scope3/category15/investments`, `GET/PATCH/DELETE .../investments/{id}`, `.../submit`, `.../verify`, `.../reject`, `.../amend`.
   - PCAF Attribution Formula: `attribution_factor = outstanding_amount / total_company_worth`; `financed_scope{1,2,3} = attribution_factor * company_scope{1,2,3}_emissions` (amounts in INR Crores).
9. **Scope 3 Documents (`lib/scope3/documents/api.ts`):**
   - Supports all categories via normalized category path `/tenant/scope3/{category}/{activityId}/documents`:
     - `GET .../documents`
     - `POST .../documents` (multipart upload or JSON attach)
     - `POST .../documents/presign` (two-step S3 upload)
     - `DELETE .../documents/{documentId}`
     - View/Download via `s3_presigned_url` or `/view` & `/download` endpoints.

---

### 6.7 SEBI BRSR Reporting (`/brsr` + redirects `/brsr/energy`, `/brsr/water`, `/brsr/waste`, `/brsr/sg`)
**Files:**
- Pages: `app/(tenant)/brsr/page.tsx` (main workspace); `energy/page.tsx`, `water/page.tsx`, `waste/page.tsx`, `sg/page.tsx` (server redirects to `/brsr?section=...`).
- Data Layer: `lib/brsr/api.ts`, `lib/brsr/hooks.ts`, `lib/brsr/types.ts`.
- Components (`components/brsr/`): `BrsrWorkspaceHeader.tsx`, `BrsrFilingRail.tsx`, `BrsrOverviewTab.tsx`, `BrsrSectionATab.tsx`, `BrsrSectionBTab.tsx`, `BrsrSectionCEnvTab.tsx`, `BrsrSectionCSgTab.tsx`, `BrsrReviewExportTab.tsx`, `BrsrLivePdfModal.tsx`, `BrsrEnergyReportModal.tsx`, `BrsrWaterReportModal.tsx`, `BrsrWasteReportModal.tsx`, `BrsrAirReportModal.tsx`, `BrsrDocumentUploadSection.tsx`.

**Workspace Sections (`BrsrSectionKey` in `BrsrFilingRail.tsx`):**
- `overview` — Consolidated BRSR dashboard (`GET /tenant/brsr/consolidated/dashboard?reporting_period_id=...`)
- **Section A (General Disclosures):** `section-a-entity` (CIN, company details, NIC codes, plants/offices), `section-a-employees` (permanent/other employees & workers, differently-abled, women in board/KMP), `section-a-csr` (CSR applicability, turnover/net worth/spend, holding/subsidiaries, stakeholder grievances) — `GET/PUT /tenant/brsr/section-a`.
- **Section B (Management & Process):** `section-b-policy` (P1–P9 policy matrix, board approval, value chain adherence), `section-b-governance` (director statement, highest authority DIN, sustainability committee, commitments/goals, independent evaluation) — `GET/PUT /tenant/brsr/section-b`.
- **Section C — Environmental (Principle 6):**
  - `env-energy` — `POST /tenant/brsr/energy-consumption` & `POST /tenant/brsr/energy-consumption/report` (auto-aggregates Scope 1/2 activities by date range + calculates energy intensity per INR, PPP, and physical output; lists skipped fuel activities).
  - `env-water` — `GET/PUT /tenant/brsr/water-disclosure` & `POST /tenant/brsr/water-disclosure/report` (surface, groundwater, third-party, seawater, others withdrawal & discharge with/without treatment + ZLD & water stress).
  - `env-air` — `GET/PUT /tenant/brsr/air-disclosure`, `GET /tenant/brsr/air/stack-presets`, `POST /tenant/brsr/air/report`.
  - `env-ghg` — Principle 6 GHG emissions integration.
  - `env-waste` — `GET/PUT /tenant/brsr/waste-disclosure` & `POST /tenant/brsr/waste-disclosure-report/export` (plastic, e-waste, bio-medical, C&D, battery, radioactive, hazardous, fly ash, non-hazardous generation, recovery, and disposal).
  - `env-ecology` — Statutory disclosures: `GET/PUT /tenant/brsr/statutory-disclosure` (PAT designated consumer, ZLD mechanism, GHG reduction projects, sensitive areas, EIA projects, environmental law non-compliance/fines, water-stressed operations).
- **Section C — Social & Governance:** `sg-p1` (Ethics/Anti-corruption), `sg-p2` (Sustainable Products/LCA/EPR), `sg-p3` (Employee Well-being/Safety/LTIFR), `sg-p4` (Stakeholders), `sg-p5` (Human Rights), `sg-p7` (Public Policy), `sg-p8` (Inclusive Growth/MSME/Local Sourcing), `sg-p9` (Consumer Value/Cybersecurity) — `GET/PUT /tenant/brsr/section-c`.
- **Review & Export (`review-export`):** Live PDF preview modal (`BrsrLivePdfModal`), Master BRSR PDF (`GET/POST /tenant/brsr/full-report/pdf`), Principle 6 PDF (`GET /tenant/brsr/principle-6/pdf`), and filing submission.

---

### 6.8 EIA / NIPL Industrial Chimney Air Emissions (`/brsr/air`)
**Files:**
- Page: `app/(tenant)/brsr/air/page.tsx` (`ProtectedRoute feature="eia"` inside `BrsrAirPage`)
- Data Layer: `lib/eia/api.ts`, `lib/eia/hooks.ts`, `lib/eia/types.ts`
- Components: `BrsrAirReportModal.tsx`, `BrsrDocumentUploadSection.tsx`.

**API Endpoints:**
- `GET /tenant/eia/air-emissions/presets` — Returns industrial stack presets (`Sponge iron / DRI`, `Steel melting`, `Ferro alloy`, `Blast furnace`, `Sinter plant`, `Pellet plant`, `Coke oven`, `Captive power`, `Other`).
- `POST /tenant/eia/air-emissions/compute` — On-the-fly calculation of hourly emission rates (`kg/hr`), annual totals (`tonnes/yr`), pooled average concentrations (`mg/Nm3`), and statutory limit exceedances.
- `GET /tenant/eia/air-emissions?reporting_period_id=...&facility_id=...`
- `PUT /tenant/eia/air-emissions`
- `POST /tenant/eia/air-emissions/export/excel` (multi-sheet `.xlsx`: Plant Summary & Stack Summary).

**Monitored Parameters:** `gas_flow_rate` (`nm3_per_hour`), `nox`, `sox`, `pm`, `pm10`, `pm25`, `co`, `pop`, `voc`, `hap`, `co2_percent`, `o2_percent`, plus `custom_gases` and `others` pollutants, with per-pollutant `is_*_monitored` toggles and `permitted_limits`.

---

### 6.9 EU CBAM (`/tenant-cbam`, `/tenant-cbam/catalog`, `/tenant-cbam/installation`, `/tenant-cbam/source-streams`)
**Files:**
- Pages: `app/(tenant)/tenant-cbam/page.tsx`, `catalog/page.tsx`, `installation/page.tsx`, `source-streams/page.tsx` (`ProtectedRoute feature="cbam"`).
- Data Layer: `lib/cbam/api.ts`, `lib/cbam/hooks.ts`, `lib/cbam/types.ts`.
- Components (`components/cbam/`): `CBAMNavbar.tsx`, `CBAMHeader.tsx`, `CBAMExecutiveView.tsx`, `CBAMKpiCards.tsx`, `CBAMInstallationCard.tsx`, `CBAMGoodsSummaryTable.tsx`, `CBAMProcessesSummaryTable.tsx`, `CBAMSourceStreamsTable.tsx`, `CBAMCatalogView.tsx`, `CBAMGuidedCatalog.tsx`, `CBAMInstallationView.tsx`, `CBAMInstallationForm.tsx`, `CBAMSourceStreamsView.tsx`, `CBAMSourceStreamModal.tsx`, `CBAMIPCCFuelPickerModal.tsx`.

**API Endpoints:**
- **Master Catalog:**
  - `GET /tenant/cbam/catalog/categories` (optional `sector`: `CEMENT`, `ELECTRICITY`, `FERTILISERS`, `IRON_AND_STEEL`, `ALUMINIUM`, `CHEMICALS`)
  - `GET /tenant/cbam/catalog/categories/{categoryId}`
  - `GET /tenant/cbam/catalog/categories/{categoryId}/routes`
  - `GET /tenant/cbam/catalog/categories/{categoryId}/product-names`
  - `GET /tenant/cbam/catalog/categories/{categoryId}/specifications?product_name=...`
  - `GET /tenant/cbam/catalog/cn-codes` & `GET /tenant/cbam/catalog/cn-codes/{cnCode}`
  - `GET /tenant/cbam/catalog/countries`
  - `GET /tenant/cbam/catalog/ipcc-fuels`
- **Installation Setup (`Sheet A_InstData`):**
  - `GET /tenant/cbam/installation` (404 returns `null` if unconfigured)
  - `GET /tenant/cbam/installation/{id}`
  - `POST /tenant/cbam/installation` & `PUT /tenant/cbam/installation/{id}`
  - `GET /tenant/cbam/installation/{id}/export-excel` (`CBAM_SEE_Communication_<id>.xlsx`)
- **Source Streams (`Sheet B_EmInst`):**
  - `GET /tenant/cbam/installation/{id}/source-streams`
  - `GET /tenant/cbam/installation/{id}/source-streams/summary`
  - `POST /tenant/cbam/installation/{id}/source-streams`
  - `POST /tenant/cbam/installation/{id}/source-streams/bulk`
  - `POST /tenant/cbam/installation/{id}/source-streams/calculate-preview`
  - `GET/PUT/DELETE /tenant/cbam/installation/{id}/source-streams/{streamId}`

**Domain Structure:**
- Installation holds UNLOCODE, lat/lon, authorized rep, accredited verifier details, up to **10 goods** (`slot_number` 1..10), up to **10 production processes** (`P1`..`P10` with `DIRECT` or `INDIRECT_WITH_PRECURSORS` boundary), and up to **20 purchased precursors** (`PP1`..`PP20`).
- Source Streams grid supports **75 slots**, `Combustion` vs `Mass Balance` methods, units `t` or `1000 Nm3`, emission factor units `tCO2/TJ`, `tCO2/t`, `tCO2/1000Nm3`, biomass fraction, NCV, oxidation factor, carbon content, and outputs fossil vs biomass CO2 and energy TJ.

---

### 6.10 Leather Working Group — LWG (`/lwg/*`)
**Files:**
- Layout & Pages: `app/(tenant)/lwg/layout.tsx` (`ProtectedRoute feature="lwg"`), `page.tsx`, `onboarding/page.tsx`, `production/page.tsx`, `energy/page.tsx`, `water/page.tsx`, `evidence/page.tsx`, `audit-simulation/page.tsx`, `departments/page.tsx`, `excel-tools/page.tsx`.
- Data Layer: `lib/lwg/api.ts`, `lib/lwg/hooks.ts`, `lib/lwg/types.ts`, `lib/lwg/utils.ts`.
- Components (`components/lwg/`): `LwgProfileGuard.tsx`, `LwgMasterHeader.tsx`, `LwgOnboardingWizard.tsx`, `LwgProfileSettingsCard.tsx`, `LwgDepartmentsTable.tsx`, `LwgDepartmentModal.tsx`, `LwgExcelQuickUploadModal.tsx`, `dashboard/*` (`LwgReadinessGaugeCard`, `LwgIntensityKpiCards`, `LwgMonthMatrixGrid`, `LwgActionableGapsCard`, `LwgMedalStandingCard`, `LwgProtocolSectionsTable`), `production/*`, `energy/*`, `water/*`, `evidence/*`, `simulation/LwgMedalSimulatorView.tsx`, `excel/LwgExcelToolsView.tsx`.

**API Endpoints:**
- `GET/POST/PUT /tenant/lwg/profile`
- `GET /tenant/lwg/departments?active_only=true`, `POST /tenant/lwg/departments`, `PUT/DELETE /tenant/lwg/departments/{id}`
- `GET/POST /tenant/lwg/production`, `DELETE /tenant/lwg/production/{id}`
- `GET/POST /tenant/lwg/energy`, `DELETE /tenant/lwg/energy/{id}`
- `GET/POST /tenant/lwg/water`, `DELETE /tenant/lwg/water/{id}`
- `GET/POST /tenant/lwg/evidence`, `DELETE /tenant/lwg/evidence/{id}`
- `GET/POST /tenant/lwg/audit-result`
- `GET /tenant/lwg/dashboard`
- `GET /tenant/lwg/excel/template`, `POST /tenant/lwg/excel/upload`, `GET /tenant/lwg/excel/export` (`LWG_Auditor_Data_Pack.xlsx`)
- `POST /tenant/upload/s3`

**Core Domain Rules (`lib/lwg/types.ts`, `lib/lwg/utils.ts`):**
- **Profile Guard:** `LwgProfileGuard` redirects to `/lwg/onboarding` if no tannery profile exists (`mode="operational"`), or to `/lwg` if profile already exists (`mode="onboarding"`).
- **24-Month Audit Window:** Split into `P12` (months 1–12) and `L12` (months 13–24) for YoY intensity comparisons (`MJ/m²` and `L/m²`).
- **Tannery Stages:** `stage_1_raw_to_wetblue`, `stage_2_wetblue_to_crust`, `stage_3_crust_to_finish`, `stage_1_to_3_raw_to_finish`, `stage_2_to_3_wetblue_to_finish`.
- **Area Conversions:** `1 sq ft = 0.092903 m²`; `1 m² = 10.7639 sq ft`.
- **Energy GJ Factors (`ENERGY_GJ_FACTORS`):**
  - `grid_electricity`, `purchased_renewable_electricity`, `solar_onsite`: `kwh = 0.0036`, `mwh = 3.6`
  - `diesel_hsd`: `litres = 0.0386`
  - `furnace_oil`: `litres = 0.0418`
  - `natural_gas_png`: `scm = 0.0385`
  - `lpg`: `kg = 0.0461`, `litres = 0.026`
  - `coal`: `tonnes = 20.0`
  - `biomass_or_briquettes`: `tonnes = 15.0`
- **Mandatory Evidence & Meter Enforcement:**
  - `borewell` and `municipal_supply` water entries require `meter_id`.
  - `borewell` water entries additionally require `meter_photo_file_key`.
  - `purchased_renewable_electricity` requires `bill_proof_file_key`.
  - `consent_to_operate` and `hazardous_waste_authorisation` evidence items require `expiry_date` (`getExpiryStatus` flags `"expired"` if `< 0` days, `"warning"` if `<= 60` days).
- **Medal Scoring & Holding-Down Rule (LWG Issue 7):**
  - Thresholds: `gold >= 85`, `silver >= 75`, `bronze >= 65`, `audited >= 50`, `fail < 50`.
  - Critical Sections (13): `2, 4, 5, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17`. Non-critical (4): `1, 3, 6, 7`. MVP Operational Sections (4): `4, 5, 10, 11`.
  - Overall medal cannot exceed the lowest medal achieved among Critical Sections.

---

### 6.11 Climate Risk Assessment (`/risk-assessment`, `/risk-assessment/[id]`, `/risk-assessment/config`)
**Files:**
- Pages: `app/(tenant)/risk-assessment/page.tsx`, `[id]/page.tsx`, `config/page.tsx`.
- Data Layer: `lib/climateRisk/api.ts`, `lib/climateRisk/hooks.ts`, `lib/climateRisk/types.ts`, `lib/climateRisk/engine.ts`, `lib/climateRisk/constants.ts`, `lib/climateRisk/report-text.ts`.
- Components (`components/climateRisk/`): `AssessmentListView.tsx`, `AssessmentDetailView.tsx`, `ConfigView.tsx`, `SetupTab.tsx`, `PhysicalTab.tsx`, `TransitionTab.tsx`, `ReportTab.tsx`, `RiskUi.tsx`.

**API Endpoints (`/tenant/climate-risk/*`):**
- Access Check: `GET /user/auth/permissions` (`effective_permissions.climate_risk`)
- `GET /tenant/climate-risk/assessments?page_size=200`
- `POST /tenant/climate-risk/assessments` (`{ reporting_year, revenue_inr }`)
- `GET /tenant/climate-risk/assessments/{id}`
- `PATCH /tenant/climate-risk/assessments/{id}` (setup patch, `120s` timeout)
- `POST /tenant/climate-risk/assessments/{id}/physical/run` (`120s` timeout)
- `POST /tenant/climate-risk/assessments/{id}/transition/run` (`120s` timeout)
- `POST /tenant/climate-risk/assessments/{id}/score`
- `PATCH /tenant/climate-risk/assessments/{id}/flags/{facilityId}` (`{ ccts_covered?, cbam_exporter? }`, values: `yes|no|unknown`)
- `PATCH /tenant/climate-risk/ratings/{ratingId}` (`{ final_rating, reason }`) & `DELETE /tenant/climate-risk/ratings/{ratingId}/override`
- `POST /tenant/climate-risk/assessments/{id}/submit`, `.../reopen`, `.../approve`, `.../versions`
- `GET /tenant/climate-risk/assessments/{id}/export?format=csv` (downloaded with UTF-8 BOM for ₹ symbol)
- `PATCH /tenant/climate-risk/company/sasb` (`{ sasb_industry_code }`: `EM-IS` Iron & Steel, `EM-CM` Construction Materials, `EM-MM` Metals & Mining)
- `GET /tenant/climate-risk/locations/thinkhazard-search?q=...` (`45s` timeout)
- `PUT /tenant/climate-risk/facilities/{facilityId}/location` (`thinkhazard_code`, `admin0`, `admin1`, `admin2`, `mismatch_reason`)
- `GET /tenant/climate-risk/rulesets`

**Scoring & Workflow Rules (`lib/climateRisk/engine.ts`):**
- **Status Lifecycle:** `draft` -> `submit` -> `in_review` -> `approve` -> `approved` (with `reopen` back to `draft`, and `createNewVersion` superseding an approved version). Read-only (`read`) users only see the `Summary & report` tab.
- **Submission Gate:** Requires both `physical_run_at` and `transition_run_at` completed AND `company.sasb_industry_code` set.
- **Physical Risk:** Uses ThinkHazard district hazard levels (`VLO=0`, `LOW=1`, `MED=2`, `HIG=3`, `no-data=null`; `>=3` High, `2` Medium, `0–1` Low). Only hazards flagged `counts_in_rating` in the ruleset count. Company rating = worst facility rating (if any facility is unrated and worst rated is not High, company becomes `not_rated`).
- **Transition Risk:** Evaluates 3 NGFS scenarios (`net_zero_2050`, `delayed_transition`, `current_policies`) across horizon years. Carbon cost share = `(scope1_tco2e * price_inr / revenue_inr) * 100`, rated against ruleset thresholds (`< a_pct` = `low`, `a_pct..b_pct` = `medium`, `> b_pct` = `high`).
- **Ruleset Config (`/risk-assessment/config`):** Read-only view of `DEV`/`LIVE` ruleset versions, thresholds `a_pct`/`b_pct`, USD-to-INR conversion rate, NGFS carbon price tables, and hazard classification mappings.

---

### 6.12 Team Members & Granular RBAC Management (`/team-members`, `/team-members/create`)
**Files:**
- Pages: `app/(tenant)/team-members/page.tsx`, `app/(tenant)/team-members/create/page.tsx`
- Data Layer: `lib/teamMembers/api.ts`, `lib/teamMembers/hooks.ts`, `lib/teamMembers/types.ts`
- Components (`components/teamMembers/`): `TeamMembersSummary.tsx`, `TeamMembersTable.tsx`, `CreateTeamMemberForm.tsx`, `ManagePermissionsDrawer.tsx`.

**API Endpoints:**
- `GET /tenant/user?page=1&page_size=200`
- `POST /tenant/user/invite` (`first_name`, `last_name`, `email`, `password`, `role`, optional `phone_number`, `job_title`, `custom_permissions`)
- `GET /tenant/user/{userId}/permissions`
- `PATCH /tenant/user/{userId}/permissions` (`{ custom_permissions }`)
- `POST /tenant/user/{userId}/activate`
- `POST /tenant/user/{userId}/deactivate`
- `DELETE /tenant/user/{userId}`
- `POST /tenant/user/{userId}/mfa/totp/reset` (Admin recovery if user lost phone & backup codes)

**UI Features:** Search by name/email, filter by role, slide-over `ManagePermissionsDrawer` grouped by the 5 `FEATURE_CATEGORIES` with per-feature `None`/`Read`/`Write`/`Admin` toggles and "Reset to Role Defaults" (`TENANT_OWNER`/`TENANT_ADMIN` cannot be downgraded).

---

### 6.13 Tenant Profile (`/tenant`) & User Profile / MFA Security (`/user`)
**Files:**
- Pages: `app/(tenant)/tenant/page.tsx`, `app/(tenant)/user/page.tsx`
- Data Layer: `lib/tenantProfile/api.ts`, `lib/tenantProfile/hooks.ts`, `lib/tenantProfile/types.ts`, `lib/user/api.ts`, `lib/user/hooks.ts`, `lib/user/types.ts`
- Components: `components/tenantProfile/TenantProfileSummary.tsx`, `components/user/MfaSecuritySection.tsx`, `TotpSetupWizardModal.tsx`, `TotpManageModals.tsx`, `RecoveryCodesPanel.tsx`, `PasswordInput.tsx`.

**API Endpoints:**
- **Tenant Profile:** `GET /tenant/profile` — Returns `company_name`, `legal_company_name`, `company_email`, `company_phone`, `website`, address, `industry_type`, `sector`, `organization_size`, `consolidation_approach` (`operational_control`, `financial_control`, `equity_share`), `tenant_code`, `slug`, `max_users`, `max_facilities`, `tenant_status`, `is_verified`, `onboarding_completed`, `is_active`, `logo_url`, `banner_image_url`.
- **User Profile:** `GET /user/auth/me`, `PATCH /user/auth/me` (updates `first_name`, `last_name`, `phone_number`, `job_title`, `bio` [max 500 chars], `background`, `logo`).
- **MFA Management:**
  - `GET /user/auth/mfa/status` — Returns `email_mfa_enabled`, `totp_enabled`, `any_mfa_enabled`, `available_mfa_methods`, `preferred_mfa_method`, `recovery_codes_remaining`, `is_locked`, `locked_until`.
  - `POST /user/auth/mfa/toggle` — Enable/disable Email OTP MFA (requires password).
  - `POST /user/auth/mfa/totp/setup` — Step 1 TOTP enrollment (requires password; returns `qr_code_data_url`, `otpauth_uri`, `manual_entry_key`, `expires_in_seconds`).
  - `POST /user/auth/mfa/totp/confirm` — Step 2 TOTP enrollment (6-digit code; enables TOTP and returns 10 single-use backup `recovery_codes`).
  - `POST /user/auth/mfa/totp/recovery-codes/regenerate` — Regenerates 10 backup codes (requires password + live 6-digit TOTP code).
  - `POST /user/auth/mfa/totp/disable` — Self-service disable TOTP (requires password + TOTP or recovery code).

---

### 6.14 Compliance Audit Trails (`/audit-logs`)
**Files:**
- Page: `app/(tenant)/audit-logs/page.tsx` (`ProtectedRoute feature="audit_trails"`)
- Data Layer: `lib/audit-logs/api.ts`, `lib/audit-logs/hooks.ts`, `lib/audit-logs/types.ts`, `lib/audit-logs/formatters.ts`
- Components (`components/audit-logs/`): `AuditLogsMainView.tsx`, `AuditLogsHeader.tsx`, `AuditLogsFilterBar.tsx`, `AuditLogsFilters.tsx`, `AuditTimelineView.tsx`, `AuditLogsTimeline.tsx`, `AuditLogTimelineItem.tsx`, `AuditForensicTableView.tsx`, `AuditForensicDiffModal.tsx`, `AuditLogItem.tsx`, `AuditLogsView.tsx`.

**API Endpoints:**
- `GET /tenant/audit/trails` — Lightweight activity timeline feed.
- `GET /tenant/audit/logs` — Deep forensic logs with `old_values`, `new_values`, `changes` (field-level `{ old, new }`), `metadata_json`, `error_code`, `error_message`.
- `GET /tenant/audit/trails/{auditId}` & `GET /tenant/audit/logs/{auditId}`.
- **Query Filters:** `module` (`fuel_activity`, `electricity_activity`, `brsr_air`, `brsr_energy`, `brsr_water`, `brsr_waste`, `scope_3_cat1..5`, `scope_3_travel`, `auth`, `tenant_config`, `facility_management`), `category` (`data_action`, `auth`, `system_event`, `compliance`, `security`), `event_type`, `has_changes`, `error_code`, `actor_email`, `actor_user_id`, `actor_type` (`user|system|admin`), `resource_type`, `resource_id`, `status` (`success|failure|partial|pending`), `severity` (`info|warning|critical`), `search`, `start_date`, `end_date`, `page`, `page_size`, `sort_by`, `sort_order`.
- **UI Features:** Toggle between `Timeline` and `Forensic` table views, inspect diff modal, and export current filtered records as JSON (`greenledger-audit-<view>-<date>.json`).

---

### 6.15 Real-Time Notifications & Preferences (`/notifications`, `/settings/notifications`)
**Files:**
- Pages: `app/(tenant)/notifications/page.tsx`, `app/(tenant)/settings/notifications/page.tsx`
- Data Layer: `lib/notifications/api.ts`, `lib/notifications/hooks.ts`, `lib/notifications/types.ts`, `lib/notifications/constants.ts`, `lib/notifications/sse-client.ts`, `lib/notifications/sound.ts`
- Store & Provider: `stores/notification-store.ts`, `components/providers/NotificationProvider.tsx`
- Components (`components/notifications/`): `NotificationBell.tsx`, `NotificationPopover.tsx`, `NotificationItem.tsx`, `NotificationToast.tsx`, `NotificationDeliveriesModal.tsx`.

**API Endpoints (`/tenant/notifications/*`):**
- `POST /tenant/notifications/stream-ticket` — Step 1: mints single-use 30-second SSE ticket & `stream_path`.
- SSE `EventSource` on `stream_path?ticket=...&last_event_id=...` — Step 2: real-time events `connected`, `notification`, `sync_required`, `session_revoked`.
- `GET /tenant/notifications` (filters: `is_read`, `is_archived`, `category`, `severity`, `event_type`, `facility_id`, `search`, `from_date`, `to_date`, `page`, `page_size`)
- `GET /tenant/notifications/unread-count`
- `GET /tenant/notifications/{id}`
- `PATCH /tenant/notifications/{id}/read` & `.../unread` & `.../archive`
- `POST /tenant/notifications/mark-all-read` (`{ category?, before? }`)
- `DELETE /tenant/notifications/{id}` (soft delete)
- `GET /tenant/notifications/preferences` & `PUT /tenant/notifications/preferences`
- `GET /tenant/notifications/{id}/deliveries` (Owner & Admin delivery audit ledger)

**SSE & Preference Behavior:**
- Exponential backoff reconnection (`[1000, 2000, 5000, 15000, 30000]` ms + 20% jitter). Stops reconnecting on 401/403 or `session_revoked` (which clears auth token and redirects to `/login?revoked=<reason>`).
- Web Audio API chime (`playNotificationBellSound`) unlocked on first user gesture.
- **14 Categories:** `approval`, `activity`, `scope_3`, `security`, `user_rbac`, `facility`, `reporting_period`, `climate_risk`, `lwg`, `cbam`, `brsr`, `eia`, `system`, `digest`.
- **5 Severities:** `critical`, `action_required`, `warning`, `success`, `info`.
- **Security-Locked Events (cannot be disabled, ignore quiet hours & snooze):** `user_deactivated`, `user_deleted`, `user_mfa_enabled`, `user_mfa_disabled`, `user_password_changed`, `user_security_alert`.
- **Quiet-Hours Bypass Events:** Above 6 + `user_role_changed`, `user_permissions_modified`.
- **Preferences UI (`/settings/notifications`):** Global in-app & email toggles, digest frequency (`immediate`, `hourly`, `daily`, `weekly`, `none`), IANA timezone, Quiet Hours window (`start`/`end`), temporary Snooze (`1h`, `8h`, `24h`, or Cancel), 14-category override matrix, and searchable Effective Event Rules table.

---

## 7. Master Backend API Reference (Authenticated Tenant Endpoints)

| Domain | Method & Path | Purpose |
|---|---|---|
| Auth & Profile | `POST /user/auth/login` | Email + password sign-in (or MFA challenge initiation) |
| Auth & Profile | `POST /user/auth/mfa/verify` | Verify TOTP, Email OTP, or backup recovery code |
| Auth & Profile | `POST /user/auth/mfa/challenge` | Switch login MFA method (`totp` / `email_otp`) |
| Auth & Profile | `POST /user/auth/mfa/resend` | Resend Email OTP during login |
| Auth & Profile | `POST /user/auth/logout` | Invalidate backend session |
| Auth & Profile | `GET /user/auth/me` & `PATCH /user/auth/me` | Get/update current user profile, permissions & `ui_navigation` |
| Auth & Profile | `GET /user/auth/permissions` | Lightweight permissions & `climate_risk` access check |
| Auth & Profile | `GET /user/auth/mfa/status` | Check Email OTP, TOTP, recovery codes & lock status |
| Auth & Profile | `POST /user/auth/mfa/toggle` | Toggle Email OTP MFA |
| Auth & Profile | `POST /user/auth/mfa/totp/setup`, `.../confirm`, `.../disable`, `.../recovery-codes/regenerate` | Full TOTP authenticator lifecycle |
| Tenant & Team | `GET /tenant/profile` | Organization corporate profile, consolidation approach & limits |
| Tenant & Team | `GET /tenant/user`, `POST /tenant/user/invite`, `DELETE /tenant/user/{id}` | List, invite, and delete team members |
| Tenant & Team | `GET /tenant/user/{id}/permissions`, `PATCH /tenant/user/{id}/permissions` | View and update custom RBAC overrides |
| Tenant & Team | `POST /tenant/user/{id}/activate`, `.../deactivate`, `.../mfa/totp/reset` | User activation & admin TOTP reset |
| Dashboards | `GET /tenant/ghg/dashboard` | Executive GHG dashboard analytics |
| Dashboards | `GET /tenant/energy/dashboard` | Captive vs Grid energy analytics |
| Facilities | `GET/POST /tenant/facility`, `GET /tenant/facility/{id}` | Facilities CRUD |
| Facilities | `GET/POST /tenant/facility/{id}/sub-units`, `GET/PATCH/DELETE .../sub-units/{subId}` | Facility industrial sub-units CRUD |
| Periods | `GET/POST /tenant/reporting-periods` | Accounting periods & Scope 1/2 rollups |
| Lookups | `GET /user/emission-factor-sources/active` | Active emission factor standards (`fuel`, `supply_chain`, etc.) |
| Lookups | `GET /user/fuel-categories`, `GET /user/fuels`, `GET /user/fuels/{id}/units` | Fuel/refrigerant categories, fuels & units |
| Custom Fuels | `GET/POST /tenant/custom-fuels`, `PUT /tenant/custom-fuels/{id}`, `GET /user/custom-fuels/units` | Custom fuel lab specs & units |
| Scope 1 Fuel | `GET/POST /tenant/activity/fuel`, `GET/PATCH/DELETE .../fuel/{id}` | Fuel activity CRUD |
| Scope 1 Fuel | `POST /tenant/activity/fuel/{id}/{submit\|approve\|reject\|amend}` | Approval workflow & amendments |
| Scope 1 Fuel | `GET /tenant/activity/fuel/excel/template`, `POST .../bulk/excel` | Bulk Excel import |
| Scope 1 Fuel | `GET/POST /tenant/activity/fuel/{id}/documents`, `POST .../presign`, `DELETE .../{docId}` | Supporting documents |
| Scope 1 Fuel | `GET /tenant/ghg/scope-1/report` | Scope 1 Excel report export |
| Scope 2 Elec | `GET/POST /tenant/activity/electricity`, `GET/PATCH/DELETE .../electricity/{id}` | Electricity activity CRUD |
| Scope 2 Elec | `POST /tenant/activity/electricity/{id}/{submit\|approve\|reject\|amend}`, `POST .../bulk` | Workflow, amendments & bulk create |
| Scope 2 Elec | `GET/POST /tenant/activity/electricity/{id}/documents`, `DELETE .../{docId}` | Supporting documents |
| Scope 2 Elec | `GET /tenant/reports/scope2/excel`, `GET /tenant/ghg/scope-2/report` | Scope 2 Excel report export |
| File Storage | `POST /tenant/upload/s3` | Multipart S3 upload returning file URL/key |
| Scope 3 | `/tenant/scope3/category1/{naics_sector\|factors\|spend...}` | Cat 1 USEEIO spend-based + workflow |
| Scope 3 | `/tenant/scope3/category2/{naics_sector\|factors\|spend...}` | Cat 2 USEEIO capital goods + workflow |
| Scope 3 | `/tenant/scope3/category3/{wtt-fuels\|fuel\|electricity...}` | Cat 3 WTT fuels & Grid T&D losses + workflow |
| Scope 3 | `/tenant/scope3/category4/transport-activities...` | Cat 4 Upstream freight + summary + workflow |
| Scope 3 | `/tenant/scope3/category5/{waste-types\|waste...}` | Cat 5 Operational waste + workflow |
| Scope 3 | `/tenant/scope3/travel...` & `/tenant/emission-factors/{car-types\|air-travel\|sea-travel}` | Cat 6 & Cat 7 Business travel & commuting |
| Scope 3 | `/tenant/scope3/category9/transport-activities...` | Cat 9 Downstream freight + summary + workflow |
| Scope 3 | `/tenant/scope3/category15/{asset-classes\|investments...}` | Cat 15 PCAF financed emissions + workflow |
| Scope 3 | `/tenant/emission-factors/{scope3/spend-factors\|freighting-goods...}` | Scope 3 spend & freighting factor catalogs |
| Scope 3 | `/tenant/scope3/{category}/{activityId}/documents...` | Cross-category document vault & presign |
| SEBI BRSR | `GET /tenant/brsr/consolidated/dashboard` | BRSR completion & P6 totals |
| SEBI BRSR | `GET/PUT /tenant/brsr/{section-a\|section-b\|section-c\|statutory-disclosure}` | Sections A, B, C & statutory disclosures |
| SEBI BRSR | `POST /tenant/brsr/energy-consumption`, `.../energy-consumption/report` | P6 Energy calculation & Excel export |
| SEBI BRSR | `GET/PUT /tenant/brsr/water-disclosure`, `POST .../water-disclosure/report` | P6 Water disclosure & Excel export |
| SEBI BRSR | `GET/PUT /tenant/brsr/waste-disclosure`, `POST .../waste-disclosure-report/export` | P6 Waste disclosure & Excel export |
| SEBI BRSR | `GET/PUT /tenant/brsr/air-disclosure`, `GET .../air/stack-presets`, `POST .../air/report` | P6 Air disclosure & Excel export |
| SEBI BRSR | `GET/POST /tenant/brsr/full-report/pdf`, `GET /tenant/brsr/principle-6/pdf` | Master & Principle 6 statutory PDFs |
| EIA / NIPL | `GET /tenant/eia/air-emissions/presets`, `POST .../compute`, `GET/PUT /tenant/eia/air-emissions`, `POST .../export/excel` | Chimney stack presets, compute, save & Excel |
| EU CBAM | `GET /tenant/cbam/catalog/{categories\|cn-codes\|countries\|ipcc-fuels}` | CBAM regulatory catalog & CN codes |
| EU CBAM | `GET/POST /tenant/cbam/installation`, `GET/PUT .../installation/{id}`, `GET .../export-excel` | Installation `A_InstData` & SEE Excel |
| EU CBAM | `GET/POST .../source-streams`, `.../bulk`, `.../calculate-preview`, `.../summary`, `GET/PUT/DELETE .../{streamId}` | Source streams `B_EmInst` & live preview |
| LWG | `GET/POST/PUT /tenant/lwg/profile`, `/tenant/lwg/departments...` | Tannery profile & factory departments |
| LWG | `/tenant/lwg/{production\|energy\|water\|evidence\|audit-result}` | Monthly ledgers, evidence vault & audit results |
| LWG | `GET /tenant/lwg/dashboard`, `GET /tenant/lwg/excel/template`, `POST .../upload`, `GET .../export` | LWG dashboard & Excel tools |
| Climate Risk | `GET/POST /tenant/climate-risk/assessments`, `GET/PATCH .../assessments/{id}` | Assessment lifecycle & setup |
| Climate Risk | `POST .../physical/run`, `POST .../transition/run`, `POST .../score`, `PATCH .../flags/{facId}` | Risk runs, scoring & CCTS/CBAM flags |
| Climate Risk | `PATCH /tenant/climate-risk/ratings/{id}`, `DELETE .../override` | Rating overrides |
| Climate Risk | `POST .../assessments/{id}/{submit\|reopen\|approve\|versions}`, `GET .../export?format=csv` | Approval workflow & CSV export |
| Climate Risk | `PATCH .../company/sasb`, `GET .../locations/thinkhazard-search`, `PUT .../facilities/{id}/location`, `GET .../rulesets` | SASB, ThinkHazard mapping & rulesets |
| Audit Logs | `GET /tenant/audit/{trails\|logs}`, `GET /tenant/audit/{trails\|logs}/{id}` | Timeline & forensic diff audit logs |
| Notifications | `POST .../stream-ticket`, `GET /tenant/notifications...`, `PATCH .../{read\|unread\|archive}`, `POST .../mark-all-read`, `DELETE .../{id}`, `GET/PUT .../preferences`, `GET .../{id}/deliveries` | Real-time SSE, inbox, preferences & delivery ledger |

---

## 8. Chatbot Operational Guidelines (How to Answer Tenant Questions)

1. **Permission-Aware Guidance:** Always remind users if an action is gated by RBAC (e.g., only `TENANT_OWNER` / `TENANT_ADMIN` have `team_members:admin` by default; `AUDITOR` is strictly read-only; `CUSTOM` only sees Scope 1, Scope 2, Facilities, Reporting Periods, and Analytics unless granted overrides). If a user sees "Access Restricted (HTTP 403)" and gets redirected after 5 seconds, their role lacks the required level (`read`, `write`, or `admin`).
2. **Exact Navigation Paths:** Direct tenants using exact sidebar labels and URLs:
   - Sidebar -> `Dashboard` (`/dashboard` -> toggle `Emissions` / `Energy` in TopBar)
   - Sidebar -> `EU CBAM` (`/tenant-cbam` -> sub-tabs `Installation`, `Source Streams`, `Catalog`)
   - Sidebar -> `Risk Assessment` (`/risk-assessment` -> `Ruleset config` or specific FY assessment -> `Setup`, `Physical risk`, `Transition risk`, `Summary & report`)
   - Sidebar -> `Leather` (`/lwg` -> `Onboarding`, `Production`, `Energy`, `Water`, `Evidence Vault`, `Medal Simulator`, `Departments`, `Excel Tools`)
   - Sidebar -> `Activities` -> `Fuel` (`/activities/fuel`), `Electricity` (`/activities/electricity`), `Value Chain` (`/scope-3`)
   - Sidebar -> `BRSR` -> `BRSR Reporting` (`/brsr`)
   - Sidebar -> `EIA/NIPL` -> `Air Emissions` (`/brsr/air`)
   - Sidebar -> `Team Members` (`/team-members`)
   - Sidebar -> `Audit Logs` (`/audit-logs`)
   - Top-Right User Avatar Menu -> `User Profile` (`/user`), `Tenant Profile` (`/tenant`), `Facilities` (`/facilities`), `Reporting Period` (`/reporting-period`), `Notification Settings` (`/settings/notifications`), `Log out`
   - Top-Right Bell Icon -> Notification Popover -> `Notification Center` (`/notifications`)
3. **Approval & Amendment Model:** Across Fuel, Electricity, and Scope 3, entries start as `draft`, move to `submitted`/`pending`, and become `approved`/`verified` (or `rejected` with a reason). Once verified/approved, users cannot edit in place—they must use **Amend** (`is_amendment = true`, linking back via `amended_from_id`) to preserve audit integrity.
4. **Security & MFA:** Users can enable Email OTP MFA and/or TOTP Authenticator App MFA (with 10 one-time backup recovery codes) under `/user`. If locked out of TOTP + backup codes, a `TENANT_OWNER` or `TENANT_ADMIN` can reset their TOTP from `/team-members`. Security-critical notifications (`user_deactivated`, `user_deleted`, `user_mfa_enabled`, `user_mfa_disabled`, `user_password_changed`, `user_security_alert`) cannot be muted or turned off.
