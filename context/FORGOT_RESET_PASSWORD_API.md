# Forgot Password & Reset Password API — Frontend Integration Guide

> **Audience:** Frontend Engineers & Frontend AI Agents  
> **Base Path:** `/api/v1/user/auth/password`  
> **Auth Required:** None (all 4 endpoints are public)  
> **Response Envelope:** Standard GreenLedger `APIResponse<T>`  
> **Database Migration:** `t5i6j7k8l9m0` (`user_password_reset_sessions`) — already applied.

---

## 1. Summary of Backend Changes

A dedicated, production-grade **Forgot Password & Reset Password** flow has been added to `/api/v1/user/auth/password`. It is designed to mirror the existing Login + MFA/TOTP experience while strictly preventing account enumeration.

### What Was Added
- **New table & model:** `user_password_reset_sessions` (`app/models/user/user_password_reset_session_model.py`, migration `t5i6j7k8l9m0`), intentionally separate from `user_auth_sessions` so a reset token can never be confused with or used as a JWT auth session.
- **4 new endpoints** (mounted with and without trailing slashes in `app/api/v1/user/password_reset_routes.py`, registered in `app/api/v1/user/routes.py`):
  1. `POST /api/v1/user/auth/password/forgot`
  2. `POST /api/v1/user/auth/password/forgot/verify-code`
  3. `POST /api/v1/user/auth/password/forgot/challenge`
  4. `POST /api/v1/user/auth/password/reset`
- **Full MFA parity with Login:**
  - **No MFA:** Resets directly after email ownership is verified.
  - **Email OTP only (`mfa_enabled = true`):** Sends a *separate* 6-digit MFA code to the user's email after `verify-code` succeeds.
  - **TOTP / Authenticator App only (`totp_enabled = true`):** Requires a live 6-digit TOTP code **or** a single-use backup recovery code (`method: "recovery_code"`).
  - **Both TOTP and Email OTP enabled:** Defaults `active_mfa_method` to `"totp"` and exposes `mfa_methods: ["totp", "email_otp"]` so the user can choose either method (switching via `/forgot/challenge`) or use a recovery code.
- **Security guarantees:**
  - **Anti-enumeration:** `POST /forgot` always returns the exact same `200` response for unknown, inactive, or deleted emails and never reveals MFA status before email ownership is proven.
  - **Hashing & constant-time compare:** Email OTPs, MFA OTPs, and opaque `reset_token` values are stored as SHA-256 digests and compared using `hmac.compare_digest`.
  - **Attempt limits & lockout:** Max `5` failed email code attempts or `5` failed MFA attempts revokes the reset session. TOTP verification reuses `TotpMfaService.verify_login_factor()` (replay protection + cross-session 15-minute lockout).
  - **Single-use tokens & full session revocation:** Completing `/reset` marks the reset session used/revoked, updates `password_hash` (Argon2) + `password_changed_at`, revokes **every** active `UserAuthSession` (all devices signed out), logs `USER_PASSWORD_RESET_COMPLETED`, emits `USER_PASSWORD_CHANGED`, and sends a password-changed confirmation email.
- **New email templates:** `app/services/email/password_reset_template_builder.py` for the initial reset OTP email and the post-reset confirmation email. MFA Email OTP reuses `build_mfa_email_html`.
- **New repository helper:** `UserAuthSessionRepository.revoke_all_sessions_for_user()`.
- **No breaking changes** to existing login, signup, refresh, logout, or MFA/TOTP endpoints.

---

## 2. End-to-End Flow Diagram

```mermaid
flowchart TD
    A["Step 1: Forgot Password Screen<br/>User enters email"] --> B["POST /password/forgot<br/>{ email }"]
    B --> C["Always 200 OK (generic message)<br/>expires_in_seconds: 900"]
    C --> D["Step 2: Enter 6-digit Email Code<br/>(Optional: Resend calls POST /forgot again)"]
    D --> E["POST /password/forgot/verify-code<br/>{ email, code }"]
    E --> F{"mfa_required?"}
    F -- "false" --> G["Step 3A: New Password Form<br/>(No MFA input needed)"]
    F -- "true" --> H["Step 3B: MFA + New Password<br/>mfa_methods returned:<br/>['totp'], ['email_otp'], or ['totp','email_otp']"]
    H --> I{"User wants to switch method<br/>or resend Email OTP?"}
    I -- "Yes" --> J["POST /password/forgot/challenge<br/>{ reset_token, method: 'totp' | 'email_otp' }"]
    J --> H
    I -- "No" --> K["User enters new_password,<br/>confirm_password, and mfa_code<br/>(totp / email_otp / recovery_code)"]
    G --> L["POST /password/reset"]
    K --> L
    L --> M["200 OK: Password updated<br/>All sessions revoked (sessions_revoked)"]
    M --> N["Clear local auth tokens<br/>Redirect to /login"]
```

---

## 3. Standard Response Envelope & TypeScript Types

Every endpoint wraps responses in `APIResponse<T>`:

```ts
export interface APIError {
  error_code: string;
  detail: string | null;
  validation: Array<{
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
  success: boolean;
  status_code: number;
  message: string;
  data: T | null;
  error: APIError | null;
  method: string;
  path: string;
  timestamp: string; // ISO-8601 UTC
}

// ── Shared MFA Method Types ──────────────────────────────────────────────
export type PasswordResetChallengeMethod = "totp" | "email_otp";
export type PasswordResetVerifyMethod = "totp" | "email_otp" | "recovery_code";

// ── Step 1: POST /user/auth/password/forgot ──────────────────────────────
export interface ForgotPasswordRequest {
  email: string; // min 3, max 255; trimmed & lowercased server-side
}

export interface ForgotPasswordResponse {
  message: string;
  expires_in_seconds: number; // 900 (15 minutes)
}

// ── Step 2: POST /user/auth/password/forgot/verify-code ──────────────────
export interface ForgotPasswordVerifyCodeRequest {
  email: string; // min 3, max 255; trimmed & lowercased server-side
  code: string;  // min 6, max 12; trimmed server-side
}

export interface ForgotPasswordVerifyCodeResponse {
  reset_token: string;
  mfa_required: boolean;
  mfa_methods: PasswordResetChallengeMethod[] | null; // null when mfa_required=false
  active_mfa_method: PasswordResetChallengeMethod | null; // defaults to mfa_methods[0] ("totp" preferred)
  recovery_codes_available: boolean; // true only when TOTP is enabled & unused recovery codes exist
  expires_in_seconds: number; // 600 (10 minutes)
}

// ── Step 3 (Optional): POST /user/auth/password/forgot/challenge ─────────
export interface PasswordResetMfaChallengeRequest {
  reset_token: string; // min 16
  method: PasswordResetChallengeMethod; // "totp" | "email_otp"
}

export interface PasswordResetMfaChallengeResponse {
  active_mfa_method: PasswordResetChallengeMethod;
  mfa_methods: PasswordResetChallengeMethod[];
  message: string;
}

// ── Step 4: POST /user/auth/password/reset ───────────────────────────────
export interface ResetPasswordRequest {
  reset_token: string;      // min 16
  new_password: string;     // min 8, max 128
  confirm_password: string; // min 8, max 128 (must equal new_password)
  mfa_code?: string | null; // min 4, max 32; REQUIRED when mfa_required=true
  mfa_method?: PasswordResetVerifyMethod | null; // optional override; defaults to session active_mfa_method
}

export interface ResetPasswordResponse {
  message: string;
  sessions_revoked: number; // count of active auth sessions invalidated
}
```

> **Strict schemas (`extra="forbid"`):** Do **not** send unknown/extra fields in any request body or the server will return `422 VALIDATION_ERROR`.

---

## 4. Endpoint Specifications

### 4.1 `POST /api/v1/user/auth/password/forgot`
Starts the password reset flow (also used to **resend** the initial 6-digit email verification code — calling it again revokes the previous unused session and issues a new code).

**Headers:** `Content-Type: application/json`

**Request Body:**
```json
{
  "email": "alice@example.com"
}
```

**Success Response — `200 OK` (identical for known and unknown emails):**
```json
{
  "success": true,
  "status_code": 200,
  "message": "If an active account exists for this email address, a verification code has been sent.",
  "data": {
    "message": "If an active account exists for this email address, a verification code has been sent.",
    "expires_in_seconds": 900
  },
  "error": null,
  "method": "POST",
  "path": "/api/v1/user/auth/password/forgot",
  "timestamp": "2026-12-19T06:21:19.805000Z"
}
```

**Notes:**
- Always advance the UI to the "Enter 6-digit verification code" screen on `200 OK`.
- Show a note such as: *"If an account exists for alice@example.com, we sent a 6-digit code. It expires in 15 minutes."*
- Consider a 30–60s client-side cooldown on the **Resend code** button.

---

### 4.2 `POST /api/v1/user/auth/password/forgot/verify-code`
Verifies mailbox ownership using the 6-digit email code from Step 1. On success, returns an opaque single-use `reset_token` and reveals the account's enabled MFA options (exact same contract as Login).

**Headers:** `Content-Type: application/json`

**Request Body:**
```json
{
  "email": "alice@example.com",
  "code": "112233"
}
```

**Response Case A — No MFA Enabled (`200 OK`):**
```json
{
  "success": true,
  "status_code": 200,
  "message": "Verification code confirmed. Proceed to reset your password.",
  "data": {
    "reset_token": "8dK3x...[opaque urlsafe token]",
    "mfa_required": false,
    "mfa_methods": null,
    "active_mfa_method": null,
    "recovery_codes_available": false,
    "expires_in_seconds": 600
  },
  "error": null,
  "method": "POST",
  "path": "/api/v1/user/auth/password/forgot/verify-code",
  "timestamp": "2026-12-19T06:21:19.874000Z"
}
```

**Response Case B — Both TOTP & Email OTP Enabled (`200 OK`):**
```json
{
  "success": true,
  "status_code": 200,
  "message": "Verification code confirmed. Proceed to reset your password.",
  "data": {
    "reset_token": "8dK3x...[opaque urlsafe token]",
    "mfa_required": true,
    "mfa_methods": ["totp", "email_otp"],
    "active_mfa_method": "totp",
    "recovery_codes_available": true,
    "expires_in_seconds": 600
  },
  "error": null,
  "method": "POST",
  "path": "/api/v1/user/auth/password/forgot/verify-code",
  "timestamp": "2026-12-19T06:21:19.874000Z"
}
```

**Response Case C — TOTP Only (`200 OK`):**
- `mfa_required: true`, `mfa_methods: ["totp"]`, `active_mfa_method: "totp"`, `recovery_codes_available: true | false`.
- No second email is sent.

**Response Case D — Email OTP Only (`200 OK`):**
- `mfa_required: true`, `mfa_methods: ["email_otp"]`, `active_mfa_method: "email_otp"`, `recovery_codes_available: false`.
- **Important:** The backend automatically sends a **new, separate** 6-digit MFA code to the user's email during this call (10 min TTL). Do **not** reuse the Step 1 code!

**Security / Storage Note:**
- Store `reset_token` **in memory only** (React state / Zustand / component state), never in `localStorage` or URL query params.

---

### 4.3 `POST /api/v1/user/auth/password/forgot/challenge`
Switches the active MFA method during password reset (when both are enabled) **or** resends the Email OTP MFA code. Mirrors `POST /api/v1/user/auth/mfa/challenge`.

**Headers:** `Content-Type: application/json`

**Request Body:**
```json
{
  "reset_token": "8dK3x...[opaque urlsafe token]",
  "method": "email_otp"
}
```

**Success Response — Switching to Email OTP / Resending (`200 OK`):**
```json
{
  "success": true,
  "status_code": 200,
  "message": "Verification code has been sent to your registered email address.",
  "data": {
    "active_mfa_method": "email_otp",
    "mfa_methods": ["totp", "email_otp"],
    "message": "Verification code has been sent to your registered email address."
  },
  "error": null,
  "method": "POST",
  "path": "/api/v1/user/auth/password/forgot/challenge",
  "timestamp": "2026-12-19T06:21:19.880000Z"
}
```

**Success Response — Switching to TOTP (`200 OK`):**
```json
{
  "success": true,
  "status_code": 200,
  "message": "Switched verification method to authenticator app.",
  "data": {
    "active_mfa_method": "totp",
    "mfa_methods": ["totp", "email_otp"],
    "message": "Switched verification method to authenticator app."
  },
  "error": null,
  "method": "POST",
  "path": "/api/v1/user/auth/password/forgot/challenge",
  "timestamp": "2026-12-19T06:21:19.880000Z"
}
```

**Notes:**
- Calling with `method: "email_otp"` resets `mfa_attempts` to `0`, generates a new 6-digit code (10 min TTL), and emails it immediately.
- Calling with a method not in `mfa_methods` returns `400 AUTH_INVALID_MFA_METHOD`.

---

### 4.4 `POST /api/v1/user/auth/password/reset`
Verifies MFA (if enabled), validates password rules, updates the password, invalidates the reset token, revokes **all** active sessions, and sends a confirmation email.

**Headers:** `Content-Type: application/json`

**Request Body — No MFA:**
```json
{
  "reset_token": "8dK3x...[opaque urlsafe token]",
  "new_password": "NewStrongPassword#2026",
  "confirm_password": "NewStrongPassword#2026"
}
```

**Request Body — With TOTP / Email OTP / Recovery Code:**
```json
{
  "reset_token": "8dK3x...[opaque urlsafe token]",
  "new_password": "NewStrongPassword#2026",
  "confirm_password": "NewStrongPassword#2026",
  "mfa_code": "654321",
  "mfa_method": "totp"
}
```

> **Tip for `mfa_method`:** Pass `"totp"`, `"email_otp"`, or `"recovery_code"` explicitly based on which tab/input the user is submitting. For `"recovery_code"`, the backend allows it whenever `"totp"` is in `mfa_methods`.

**Success Response — `200 OK`:**
```json
{
  "success": true,
  "status_code": 200,
  "message": "Your password has been reset successfully. Please sign in with your new password.",
  "data": {
    "message": "Your password has been reset successfully. Please sign in with your new password.",
    "sessions_revoked": 3
  },
  "error": null,
  "method": "POST",
  "path": "/api/v1/user/auth/password/reset",
  "timestamp": "2026-12-19T06:21:20.214000Z"
}
```

**Post-Success Frontend Action:**
1. Clear `reset_token` from state.
2. Clear any stored `access_token` / `refresh_token` in the browser (all sessions are already revoked server-side).
3. Show a success toast/banner confirming the password was reset and redirect to `/login`.

---

## 5. Complete Error Code Catalog

All error responses use the standard `APIResponse` envelope with `success: false`, `data: null`, and `error: { error_code, detail, validation }`.

| HTTP | `error_code` | Endpoint(s) | Cause | Recommended Frontend Action |
|---|---|---|---|---|
| `400` | `AUTH_INVALID_PASSWORD_RESET_CODE` | `/forgot/verify-code` | Wrong 6-digit email code, unknown email, or code already verified. | Show inline error on OTP input; allow retry or resend via `/forgot`. |
| `400` | `AUTH_PASSWORD_RESET_EXPIRED` | `/forgot/verify-code`, `/forgot/challenge`, `/reset` | Email code expired (>15m), reset token expired (>10m), MFA email code expired (>10m), or exceeded 5 email code attempts. | If MFA email code expired → offer **Resend email code** (`/forgot/challenge`). If reset session expired → restart at Step 1 (`/forgot`). |
| `400` | `AUTH_PASSWORD_RESET_TOKEN_INVALID` | `/forgot/challenge`, `/reset` | Token unknown, already used, revoked, email not verified, or account inactive/deleted. | Clear `reset_token` and redirect back to Step 1 (`/forgot`). |
| `400` | `AUTH_PASSWORD_MISMATCH` | `/reset` | `new_password !== confirm_password`. | Highlight confirm password field inline. |
| `400` | `AUTH_PASSWORD_REUSE_NOT_ALLOWED` | `/reset` | `new_password` matches the user's current password. | Show inline error asking for a different password (keep `reset_token`!). |
| `400` | `AUTH_MFA_CODE_REQUIRED` | `/reset` | `mfa_required` is `true` on the session, but `mfa_code` was omitted. | Prompt user for their MFA code. |
| `400` | `AUTH_INVALID_MFA_METHOD` | `/forgot/challenge`, `/reset` | Requested method is not enabled for this session, or `email_otp` code hasn't been dispatched yet. | Fall back to an allowed method from `mfa_methods` or trigger `/forgot/challenge`. |
| `401` | `AUTH_INVALID_CREDENTIALS` | `/reset` | Incorrect `email_otp`, `totp`, or `recovery_code` (attempt counter incremented). | Show inline error on MFA code field; allow retry. |
| `401` | `AUTH_TOTP_CODE_ALREADY_USED` | `/reset` | Same 6-digit TOTP code was already used in the current 30s window. | Show *"Wait for the next 30-second code in your authenticator app."* |
| `429` | `AUTH_MFA_LOCKED` | `/reset` | 5 failed MFA attempts (session revoked) or TOTP credential in 15-minute cooldown. | Disable submit, display `error.detail` (includes remaining minutes for TOTP lockout), prompt user to restart later. |
| `422` | `VALIDATION_ERROR` | All | Missing field, password `< 8` or `> 128` chars, invalid code length, or unexpected extra field. | Render validation messages from `error.validation`. |

> **Important subtle behavior:** When `AUTH_PASSWORD_MISMATCH`, `AUTH_PASSWORD_REUSE_NOT_ALLOWED`, `AUTH_INVALID_CREDENTIALS`, or `AUTH_TOTP_CODE_ALREADY_USED` occurs, the `reset_token` **remains valid** — do **not** discard it or send the user back to Step 1!

---

## 6. TTLs & Attempt Limits Reference

| Item | Value | Notes |
|---|---|---|
| Initial email reset code TTL | `15 minutes` (`900s`) | Returned by `/forgot` |
| Initial email reset code max attempts | `5` | 5th failure revokes the reset session |
| `reset_token` TTL | `10 minutes` (`600s`) | Returned by `/forgot/verify-code` |
| MFA Email OTP TTL | `10 minutes` (`600s`) | Fresh code on each `/forgot/challenge` (`email_otp`) |
| MFA max attempts per reset session | `5` | 5th failure revokes the reset session (`429 AUTH_MFA_LOCKED`) |
| TOTP cross-session lockout | `5` attempts → `15 min` | Shared with Login (`TotpMfaService`) |
| Password length | `8–128` chars | Enforced by Pydantic + cannot match current password |

---

## 7. Recommended Frontend State Machine & Checklist

Use a single route (e.g. `/forgot-password`) with 4 UI steps backed by in-memory state:

1. **Step `"email"`:**
   - Form: `email` input + Submit button → `POST /forgot`.
   - On `200`, save `email`, start resend cooldown (e.g. 60s), move to `"verify_email"`.
2. **Step `"verify_email"`:**
   - Form: 6-digit numeric OTP input + Submit → `POST /forgot/verify-code`.
   - Secondary action: **Resend code** → calls `POST /forgot` again.
   - On `200`, save `reset_token`, `mfa_required`, `mfa_methods`, `active_mfa_method`, `recovery_codes_available`, `expires_in_seconds`.
   - Move to `"reset"` (same screen handles both MFA-less and MFA-protected reset!).
3. **Step `"reset"`:**
   - Always render: `new_password` + `confirm_password` inputs (validate length ≥ 8 and match client-side before submit).
   - If `mfa_required === true`:
     - Show an input for `mfa_code`.
     - If `active_mfa_method === "totp"`:
       - Label: *"Enter the 6-digit code from your authenticator app"*.
       - If `recovery_codes_available === true`: show a toggle link *"Use a backup recovery code"* which switches local `submitMethod` to `"recovery_code"` (no API call needed).
       - If `mfa_methods.includes("email_otp")`: show a link *"Verify with Email OTP instead"* → calls `POST /forgot/challenge` with `{ reset_token, method: "email_otp" }`, updates `active_mfa_method = "email_otp"`, and resets input.
     - If `active_mfa_method === "email_otp"`:
       - Label: *"Enter the 6-digit security code sent to {email}"*.
       - Show **Resend MFA code** link → calls `POST /forgot/challenge` with `{ reset_token, method: "email_otp" }`.
       - If `mfa_methods.includes("totp")`: show a link *"Use authenticator app instead"* → calls `POST /forgot/challenge` with `{ reset_token, method: "totp" }`, updates `active_mfa_method = "totp"`, and resets input.
   - Submit → `POST /reset` with `{ reset_token, new_password, confirm_password, ...(mfa_required ? { mfa_code, mfa_method: submitMethod } : {}) }`.
4. **Step `"success"` (or redirect to `/login`):**
   - Clear `reset_token` and any cached access/refresh tokens.
   - Display confirmation message and a button to go to `/login`.

### Edge Cases to Handle Gracefully
- **Page refresh mid-flow:** `reset_token` is intentionally in-memory only, so refreshing simply returns the user to `"email"` safely.
- **Countdown timer:** Show remaining time using `expires_in_seconds` returned by `/forgot` (15m) and `/forgot/verify-code` (10m).
- **Double-submit prevention:** Disable submit buttons while requests are in flight (especially `/reset`, since `reset_token` and recovery codes are single-use!).
- **Trailing slashes:** Both `/forgot` and `/forgot/` work identically across all 4 endpoints.
- **CORS:** Already enabled globally, including on all 4xx/5xx error responses.
- **Do NOT reuse the Step 1 code in Step 4:** Users with Email OTP enabled receive **two distinct emails**: (1) Password Reset Verification Code (Step 1) and (2) Security Verification Code for MFA (sent automatically after Step 2 completes, or on `/forgot/challenge`). Make the UI copy clearly tell the user to check for the *new* email code!
