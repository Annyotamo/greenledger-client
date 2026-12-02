import axios from "axios";
import { clearAuthToken, getAuthToken } from "@/lib/auth/token";

const baseURL = process.env.NEXT_PUBLIC_BASE_URL || "https://dev.greenledgeresg.com/api/v1";

const defaultConfig = {
    baseURL,
    timeout: 15000,
    headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
    },
};

export const publicApi = axios.create(defaultConfig);

export const privateApi = axios.create(defaultConfig);

privateApi.interceptors.request.use((config) => {
    const token = getAuthToken();

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

// Error codes on 401 that represent inline credential/MFA code failures rather than an expired/invalid session
const NON_SESSION_401_ERROR_CODES = new Set([
    "AUTH_INVALID_CREDENTIALS",
    "AUTH_TOTP_CODE_ALREADY_USED",
]);

privateApi.interceptors.response.use(
    (response) => response,
    (error) => {
        if (axios.isAxiosError(error)) {
            const errorData = error.response?.data as
                | {
                      message?: string;
                      error?: { error_code?: string; detail?: string };
                  }
                | undefined;
            const errorCode = errorData?.error?.error_code;

            if (error.response?.status === 401) {
                if (!errorCode || !NON_SESSION_401_ERROR_CODES.has(errorCode)) {
                    clearAuthToken();
                    if (typeof window !== "undefined") {
                        window.location.replace("/login");
                    }
                }
            } else if (error.response?.status === 403) {
                const message = errorData?.message || "You do not have permission to perform this action.";

                if (errorCode === "AUTH_PERMISSION_DENIED" && typeof window !== "undefined") {
                    console.warn(`[RBAC] Access denied: ${message}`);
                    window.dispatchEvent(
                        new CustomEvent("app:access-denied", {
                            detail: { message, detail: errorData?.error?.detail },
                        }),
                    );
                }
            }
        }
        return Promise.reject(error);
    },
);
