import { publicApi } from "@/lib/http/client";
import { unwrapApiResponse, type APIResponseEnvelope } from "@/lib/utils/error";

// ── Shared MFA Method Types ──────────────────────────────────────────────
export type PasswordResetChallengeMethod = "totp" | "email_otp";
export type PasswordResetVerifyMethod = "totp" | "email_otp" | "recovery_code";

// ── Step 1: POST /user/auth/password/forgot ──────────────────────────────
export interface ForgotPasswordRequest {
    email: string;
}

export interface ForgotPasswordResponse {
    message: string;
    expires_in_seconds: number;
}

// ── Step 2: POST /user/auth/password/forgot/verify-code ──────────────────
export interface ForgotPasswordVerifyCodeRequest {
    email: string;
    code: string;
}

export interface ForgotPasswordVerifyCodeResponse {
    reset_token: string;
    mfa_required: boolean;
    mfa_methods: PasswordResetChallengeMethod[] | null;
    active_mfa_method: PasswordResetChallengeMethod | null;
    recovery_codes_available: boolean;
    expires_in_seconds: number;
}

// ── Step 3 (Optional): POST /user/auth/password/forgot/challenge ─────────
export interface PasswordResetMfaChallengeRequest {
    reset_token: string;
    method: PasswordResetChallengeMethod;
}

export interface PasswordResetMfaChallengeResponse {
    active_mfa_method: PasswordResetChallengeMethod;
    mfa_methods: PasswordResetChallengeMethod[];
    message: string;
}

// ── Step 4: POST /user/auth/password/reset ───────────────────────────────
export interface ResetPasswordRequest {
    reset_token: string;
    new_password: string;
    confirm_password: string;
    mfa_code?: string | null;
    mfa_method?: PasswordResetVerifyMethod | null;
}

export interface ResetPasswordResponse {
    message: string;
    sessions_revoked: number;
}

const PASSWORD_RESET_BASE = "/user/auth/password";

/**
 * Step 1: Request a 6-digit password reset verification code via email.
 * Also used to resend the initial verification code.
 * Sends strictly { email } to satisfy backend extra="forbid" validation.
 */
export async function forgotPassword(
    payload: ForgotPasswordRequest,
): Promise<ForgotPasswordResponse> {
    const body: ForgotPasswordRequest = {
        email: payload.email.trim().toLowerCase(),
    };

    return unwrapApiResponse<ForgotPasswordResponse>(
        publicApi.post<APIResponseEnvelope<ForgotPasswordResponse>>(
            `${PASSWORD_RESET_BASE}/forgot`,
            body,
        ),
        "Unable to send verification code. Please try again.",
    );
}

/**
 * Step 2: Verify mailbox ownership with the 6-digit email code from Step 1.
 * Returns an opaque single-use reset_token (in-memory only!) and MFA status.
 * Sends strictly { email, code } to satisfy backend extra="forbid" validation.
 */
export async function verifyPasswordResetCode(
    payload: ForgotPasswordVerifyCodeRequest,
): Promise<ForgotPasswordVerifyCodeResponse> {
    const body: ForgotPasswordVerifyCodeRequest = {
        email: payload.email.trim().toLowerCase(),
        code: payload.code.trim(),
    };

    return unwrapApiResponse<ForgotPasswordVerifyCodeResponse>(
        publicApi.post<APIResponseEnvelope<ForgotPasswordVerifyCodeResponse>>(
            `${PASSWORD_RESET_BASE}/forgot/verify-code`,
            body,
        ),
        "Invalid verification code. Please try again.",
    );
}

/**
 * Step 3 (Optional): Switch active MFA method (totp <-> email_otp) or resend MFA email OTP.
 * Sends strictly { reset_token, method } to satisfy backend extra="forbid" validation.
 */
export async function requestPasswordResetMfaChallenge(
    payload: PasswordResetMfaChallengeRequest,
): Promise<PasswordResetMfaChallengeResponse> {
    const body: PasswordResetMfaChallengeRequest = {
        reset_token: payload.reset_token,
        method: payload.method,
    };

    return unwrapApiResponse<PasswordResetMfaChallengeResponse>(
        publicApi.post<APIResponseEnvelope<PasswordResetMfaChallengeResponse>>(
            `${PASSWORD_RESET_BASE}/forgot/challenge`,
            body,
        ),
        "Unable to switch verification method. Please try again.",
    );
}

/**
 * Step 4: Complete password reset (with optional MFA code & method when mfa_required=true).
 * Sends strictly allowed fields to satisfy backend extra="forbid" validation.
 */
export async function resetPassword(
    payload: ResetPasswordRequest,
): Promise<ResetPasswordResponse> {
    const body: ResetPasswordRequest = {
        reset_token: payload.reset_token,
        new_password: payload.new_password,
        confirm_password: payload.confirm_password,
    };

    if (payload.mfa_code !== undefined && payload.mfa_code !== null) {
        body.mfa_code = payload.mfa_code.trim();
    }
    if (payload.mfa_method !== undefined && payload.mfa_method !== null) {
        body.mfa_method = payload.mfa_method;
    }

    return unwrapApiResponse<ResetPasswordResponse>(
        publicApi.post<APIResponseEnvelope<ResetPasswordResponse>>(
            `${PASSWORD_RESET_BASE}/reset`,
            body,
        ),
        "Failed to reset password. Please try again.",
    );
}
