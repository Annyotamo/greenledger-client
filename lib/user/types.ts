import type { AccessLevel, FeatureKey, UINavigationManifest, UserProfile, UserRole } from "@/lib/rbac/types";

export type { UserProfile, UserRole, AccessLevel, FeatureKey, UINavigationManifest };

export type MfaMethod = "totp" | "email_otp";
export type MfaVerifyMethod = "totp" | "email_otp" | "recovery_code";

export interface UserProfileUpdateRequest {
    first_name?: string | null;
    last_name?: string | null;
    phone_number?: string | null;
    job_title?: string | null;
    bio?: string | null;
    background?: string | null;
    logo?: string | null;
}

export interface UserMfaToggleRequest {
    password: string;
    mfa_enabled: boolean;
}

export interface UserMfaStatusResponse {
    mfa_enabled: boolean;
    message: string;
}

export interface UserLoginRequest {
    email: string;
    password: string;
}

export interface UserAuthResponse {
    access_token: string | null;
    refresh_token: string | null;
    expires_in: number | null;
    refresh_expires_in: number | null;
    mfa_required: boolean;
    session_identifier: string | null;
    mfa_methods: MfaMethod[] | null;
    active_mfa_method: MfaMethod | null;
    recovery_codes_available: boolean;
}

export interface UserMfaVerifyRequest {
    session_identifier: string;
    code: string;
    method?: MfaVerifyMethod | null;
}

export interface UserMfaChallengeRequest {
    session_identifier: string;
    method: MfaMethod;
}

export interface MfaChallengeResponse {
    session_identifier: string;
    active_mfa_method: MfaMethod;
    mfa_methods: MfaMethod[];
    message: string;
}

export interface UserMfaResendRequest {
    session_identifier: string;
}

export interface MfaStatusResponse {
    email_mfa_enabled: boolean;
    totp_enabled: boolean;
    any_mfa_enabled: boolean;
    available_mfa_methods: MfaMethod[];
    preferred_mfa_method: MfaMethod | null;
    totp_verified_at: string | null;
    recovery_codes_remaining: number;
    is_locked: boolean;
    locked_until: string | null;
}

export interface TotpSetupRequest {
    password: string;
}

export interface TotpSetupResponse {
    qr_code_data_url: string;
    otpauth_uri: string;
    manual_entry_key: string;
    issuer: string;
    account_name: string;
    expires_in_seconds: number;
}

export interface TotpConfirmRequest {
    code: string;
}

export interface TotpConfirmResponse {
    totp_enabled: boolean;
    recovery_codes: string[];
}

export interface TotpDisableRequest {
    password: string;
    code: string;
}

export interface TotpDisableResponse {
    totp_enabled: boolean;
    message: string;
}

export interface TotpRegenerateRecoveryCodesRequest {
    password: string;
    code: string;
}

export interface RecoveryCodesResponse {
    recovery_codes: string[];
    remaining_count: number;
}
