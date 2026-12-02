import { privateApi } from "@/lib/http/client";
import type { UserPermissionsPayload, UserProfile } from "@/lib/rbac/types";
import { buildUINavigationManifest, resolveEffectivePermissions } from "@/lib/rbac/utils";
import { unwrapApiResponse, type APIResponseEnvelope } from "@/lib/utils/error";
import type {
    MfaStatusResponse,
    RecoveryCodesResponse,
    TotpConfirmRequest,
    TotpConfirmResponse,
    TotpDisableRequest,
    TotpDisableResponse,
    TotpRegenerateRecoveryCodesRequest,
    TotpSetupRequest,
    TotpSetupResponse,
    UserMfaStatusResponse,
    UserMfaToggleRequest,
    UserProfileUpdateRequest,
} from "./types";

export type { UserProfile, UserPermissionsPayload };

export type ApiResponse<T> = APIResponseEnvelope<T>;

function normalizeUserProfile(raw: UserProfile): UserProfile {
    const role = raw.role || "CUSTOM";
    const effective = raw.permissions || resolveEffectivePermissions(role, raw.custom_permissions);
    const nav = raw.ui_navigation || buildUINavigationManifest(effective, role);
    const logo = raw.logo || raw.avatar || null;

    return {
        ...raw,
        logo,
        avatar: logo,
        role,
        mfa_enabled: Boolean(raw.mfa_enabled),
        totp_enabled: Boolean(raw.totp_enabled),
        permissions: effective,
        ui_navigation: nav,
    };
}

/**
 * Fetch authenticated user's profile and permissions (GET /api/v1/user/auth/me)
 */
export async function getCurrentUser(): Promise<UserProfile> {
    const raw = await unwrapApiResponse<UserProfile>(
        privateApi.get<APIResponseEnvelope<UserProfile>>("/user/auth/me"),
        "Failed to load current user.",
    );
    return normalizeUserProfile(raw);
}

/**
 * Update authenticated user's profile (PATCH /api/v1/user/auth/me)
 */
export async function updateCurrentUserProfile(payload: UserProfileUpdateRequest): Promise<UserProfile> {
    const raw = await unwrapApiResponse<UserProfile>(
        privateApi.patch<APIResponseEnvelope<UserProfile>>("/user/auth/me", payload),
        "Failed to update profile.",
    );
    return normalizeUserProfile(raw);
}

/**
 * Toggle Email OTP MFA on authenticated user's account (POST /api/v1/user/auth/mfa/toggle)
 */
export async function toggleMfa(payload: UserMfaToggleRequest): Promise<UserMfaStatusResponse> {
    return unwrapApiResponse<UserMfaStatusResponse>(
        privateApi.post<APIResponseEnvelope<UserMfaStatusResponse>>("/user/auth/mfa/toggle", {
            password: payload.password,
            mfa_enabled: payload.mfa_enabled,
        }),
        "Failed to update MFA settings.",
    );
}

/**
 * Fetch full MFA configuration status for the authenticated user (GET /api/v1/user/auth/mfa/status)
 */
export async function getMfaStatus(): Promise<MfaStatusResponse> {
    return unwrapApiResponse<MfaStatusResponse>(
        privateApi.get<APIResponseEnvelope<MfaStatusResponse>>("/user/auth/mfa/status"),
        "Failed to load MFA security status.",
    );
}

/**
 * Start TOTP enrollment (Step 1: verify password and generate QR code)
 */
export async function setupTotp(payload: TotpSetupRequest): Promise<TotpSetupResponse> {
    return unwrapApiResponse<TotpSetupResponse>(
        privateApi.post<APIResponseEnvelope<TotpSetupResponse>>("/user/auth/mfa/totp/setup", {
            password: payload.password,
        }),
        "Failed to start authenticator setup.",
    );
}

/**
 * Confirm TOTP enrollment (Step 2: verify 6-digit code and activate + receive 10 recovery codes)
 */
export async function confirmTotp(payload: TotpConfirmRequest): Promise<TotpConfirmResponse> {
    return unwrapApiResponse<TotpConfirmResponse>(
        privateApi.post<APIResponseEnvelope<TotpConfirmResponse>>("/user/auth/mfa/totp/confirm", {
            code: payload.code.trim(),
        }),
        "Failed to verify authenticator code.",
    );
}

/**
 * Self-service disable Authenticator App MFA (requires password + 6-digit TOTP or recovery code)
 */
export async function disableTotp(payload: TotpDisableRequest): Promise<TotpDisableResponse> {
    return unwrapApiResponse<TotpDisableResponse>(
        privateApi.post<APIResponseEnvelope<TotpDisableResponse>>("/user/auth/mfa/totp/disable", {
            password: payload.password,
            code: payload.code.trim(),
        }),
        "Failed to disable authenticator MFA.",
    );
}

/**
 * Regenerate 10 backup recovery codes (requires password + live 6-digit TOTP code)
 */
export async function regenerateTotpRecoveryCodes(
    payload: TotpRegenerateRecoveryCodesRequest,
): Promise<RecoveryCodesResponse> {
    return unwrapApiResponse<RecoveryCodesResponse>(
        privateApi.post<APIResponseEnvelope<RecoveryCodesResponse>>("/user/auth/mfa/totp/recovery-codes/regenerate", {
            password: payload.password,
            code: payload.code.trim(),
        }),
        "Failed to regenerate backup recovery codes.",
    );
}

/**
 * Fetch lightweight authenticated user permissions (GET /api/v1/user/auth/permissions)
 */
export async function getUserAuthPermissions(): Promise<UserPermissionsPayload> {
    return unwrapApiResponse<UserPermissionsPayload>(
        privateApi.get<APIResponseEnvelope<UserPermissionsPayload>>("/user/auth/permissions"),
        "Failed to load user permissions.",
    );
}
