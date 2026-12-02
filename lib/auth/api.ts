import { privateApi, publicApi } from "@/lib/http/client";
import { clearAuthToken } from "@/lib/auth/token";
import { unwrapApiResponse, type APIResponseEnvelope } from "@/lib/utils/error";
import type {
    MfaChallengeResponse,
    MfaMethod,
    MfaVerifyMethod,
    UserAuthResponse,
    UserLoginRequest,
    UserMfaChallengeRequest,
    UserMfaResendRequest,
    UserMfaVerifyRequest,
} from "@/lib/user/types";

export type {
    MfaChallengeResponse,
    MfaMethod,
    MfaVerifyMethod,
    UserAuthResponse,
    UserLoginRequest,
    UserMfaChallengeRequest,
    UserMfaResendRequest,
    UserMfaVerifyRequest,
};

export type RegisterTenantPayload = {
    companyName: string;
    legalCompanyName: string;
    companyEmail: string;
    companyPhone: string;
    website: string;
    industryType: string;
    sector: string;
    organizationSize: string;
    country: string;
    state: string;
    city: string;
    addressLine1: string;
    addressLine2?: string;
    postalCode: string;
    adminFirstName: string;
    adminLastName: string;
    adminEmail: string;
    adminPassword: string;
    adminJobTitle?: string;
    adminPhoneNumber?: string;
    createReportingPeriod?: boolean;
    reportingPeriodName?: string;
    reportingYear?: number;
    reportingPeriodStart?: string;
    reportingPeriodEnd?: string;
    createFacility?: boolean;
    facilityName?: string;
    facilityCode?: string;
    facilityDescription?: string;
    facilityCountry?: string;
    facilityState?: string;
    facilityCity?: string;
    facilityAddressLine1?: string;
    facilityAddressLine2?: string;
    facilityPostalCode?: string;
    facilityTimezone?: string;
};

type AuthApiResponse = {
    success: boolean;
    message?: string;
    data?: Record<string, unknown>;
    status_code?: number;
    error?: unknown;
};

export async function registerTenant(payload: RegisterTenantPayload): Promise<AuthApiResponse> {
    const body = {
        company_name: payload.companyName,
        legal_company_name: payload.legalCompanyName,
        company_email: payload.companyEmail,
        company_phone: payload.companyPhone,
        website: payload.website,
        industry_type: payload.industryType,
        sector: payload.sector,
        organization_size: payload.organizationSize,
        country: payload.country,
        state: payload.state,
        city: payload.city,
        address_line_1: payload.addressLine1,
        address_line_2: payload.addressLine2,
        postal_code: payload.postalCode,
        admin_user: {
            first_name: payload.adminFirstName,
            last_name: payload.adminLastName,
            email: payload.adminEmail,
            password: payload.adminPassword,
            job_title: payload.adminJobTitle,
            phone_number: payload.adminPhoneNumber,
        },
        onboarding: {
            create_reporting_period: payload.createReportingPeriod,
            reporting_period: payload.createReportingPeriod
                ? {
                      name: payload.reportingPeriodName,
                      reporting_year: payload.reportingYear,
                      period_start: payload.reportingPeriodStart,
                      period_end: payload.reportingPeriodEnd,
                  }
                : undefined,
            create_facility: payload.createFacility,
            facility: payload.createFacility
                ? {
                      name: payload.facilityName,
                      facility_code: payload.facilityCode,
                      description: payload.facilityDescription,
                      country: payload.facilityCountry,
                      state: payload.facilityState,
                      city: payload.facilityCity,
                      address_line_1: payload.facilityAddressLine1,
                      address_line_2: payload.facilityAddressLine2,
                      postal_code: payload.facilityPostalCode,
                      timezone: payload.facilityTimezone,
                  }
                : undefined,
        },
    };

    const response = await publicApi.post<AuthApiResponse>('/user/auth/register', body);
    return response.data;
}

/**
 * Logs out the authenticated user.
 * Attempts to inform the backend session endpoint,
 * cleanses client authentication tokens from storage and cookies,
 * and redirects to the login screen.
 */
export async function logoutUser(redirectTo: string = "/login"): Promise<void> {
    try {
        await privateApi.post("/user/auth/logout");
    } catch {
        // Silently ignore network or API errors to ensure client logout always completes
    } finally {
        clearAuthToken();
        if (typeof window !== "undefined") {
            window.location.replace(redirectTo);
        }
    }
}

/**
 * Authenticates user credentials.
 * If MFA is enabled, returns { mfa_required: true, session_identifier, mfa_methods, active_mfa_method, recovery_codes_available }.
 * If MFA is disabled, returns tokens directly.
 */
export async function loginUser(payload: UserLoginRequest): Promise<UserAuthResponse> {
    return unwrapApiResponse<UserAuthResponse>(
        publicApi.post<APIResponseEnvelope<UserAuthResponse>>("/user/auth/login", {
            email: payload.email,
            password: payload.password,
        }),
        "Login failed. Please check your credentials.",
    );
}

/**
 * Verifies 6-digit TOTP/Email OTP or backup recovery code with backend.
 */
export async function verifyMfa(payload: UserMfaVerifyRequest): Promise<UserAuthResponse> {
    const body: UserMfaVerifyRequest = {
        session_identifier: payload.session_identifier,
        code: payload.code,
    };
    if (payload.method) {
        body.method = payload.method;
    }
    return unwrapApiResponse<UserAuthResponse>(
        publicApi.post<APIResponseEnvelope<UserAuthResponse>>("/user/auth/mfa/verify", body),
        "Invalid verification code.",
    );
}

/**
 * Switches the active MFA challenge method during login (e.g., TOTP <-> Email OTP).
 * Calling with method="email_otp" generates and sends the 6-digit email OTP on demand.
 */
export async function requestMfaChallenge(payload: UserMfaChallengeRequest): Promise<MfaChallengeResponse> {
    return unwrapApiResponse<MfaChallengeResponse>(
        publicApi.post<APIResponseEnvelope<MfaChallengeResponse>>("/user/auth/mfa/challenge", {
            session_identifier: payload.session_identifier,
            method: payload.method,
        }),
        "Failed to switch verification method.",
    );
}

/**
 * Resends 6-digit Email OTP code to registered user's email.
 */
export async function resendMfa(payload: UserMfaResendRequest): Promise<MfaChallengeResponse> {
    return unwrapApiResponse<MfaChallengeResponse>(
        publicApi.post<APIResponseEnvelope<MfaChallengeResponse>>("/user/auth/mfa/resend", {
            session_identifier: payload.session_identifier,
        }),
        "Failed to resend verification code.",
    );
}

