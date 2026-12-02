import { AxiosError } from "axios";

export interface APIErrorValidationItem {
    location: string;
    location_parts: Array<string | number>;
    position: number | null;
    message: string;
    type: string;
    expected: string | null;
    context: Record<string, unknown>;
    body_snippet?: string;
}

export interface APIErrorBody {
    error_code?: string;
    detail?: string | null;
    validation?: APIErrorValidationItem[] | null;
}

export interface APIResponseEnvelope<T> {
    success: boolean;
    status_code: number;
    message: string;
    data: T | null;
    error: APIErrorBody | null;
    method?: string;
    path?: string;
    timestamp?: string;
}

interface RawApiErrorPayload {
    message?: string;
    response?: string;
    detail?: string;
    error?: APIErrorBody | null;
}

export class ApiRequestError extends Error {
    public readonly statusCode: number | null;
    public readonly errorCode: string | null;
    public readonly detail: string | null;
    public readonly validation: APIErrorValidationItem[] | null;

    constructor(
        message: string,
        options?: {
            statusCode?: number | null;
            errorCode?: string | null;
            detail?: string | null;
            validation?: APIErrorValidationItem[] | null;
        },
    ) {
        super(message);
        this.name = "ApiRequestError";
        this.statusCode = options?.statusCode ?? null;
        this.errorCode = options?.errorCode ?? null;
        this.detail = options?.detail ?? null;
        this.validation = options?.validation ?? null;
    }
}

export function getApiErrorCode(err: unknown): string | null {
    if (err instanceof ApiRequestError) {
        return err.errorCode;
    }
    if (err && typeof err === "object" && "isAxiosError" in err) {
        const axiosErr = err as AxiosError<RawApiErrorPayload>;
        return axiosErr.response?.data?.error?.error_code ?? null;
    }
    return null;
}

/**
 * Converts any thrown Axios/API/runtime error into a structured ApiRequestError
 * preserving statusCode, error.error_code, detail, and 422 validation messages.
 */
export function toApiRequestError(
    err: unknown,
    defaultMessage = "An unexpected error occurred. Please try again.",
): ApiRequestError {
    if (err instanceof ApiRequestError) {
        return err;
    }

    if (err && typeof err === "object") {
        const axiosErr = err as AxiosError<RawApiErrorPayload>;
        if (axiosErr.isAxiosError) {
            const statusCode = axiosErr.response?.status ?? null;
            const body = axiosErr.response?.data;
            const apiError = body?.error;
            const validation = apiError?.validation ?? null;
            const firstValidationMsg = validation?.[0]?.message?.replace(/^Value error,\s*/i, "");
            const detail = apiError?.detail ?? body?.detail ?? null;
            const message =
                firstValidationMsg ||
                (apiError?.error_code === "VALIDATION_ERROR" ? detail : null) ||
                body?.message ||
                detail ||
                body?.response ||
                defaultMessage;

            return new ApiRequestError(message, {
                statusCode,
                errorCode: apiError?.error_code ?? null,
                detail,
                validation,
            });
        }
    }

    if (err instanceof Error) {
        return new ApiRequestError(err.message || defaultMessage);
    }

    if (typeof err === "string" && err.trim()) {
        return new ApiRequestError(err);
    }

    return new ApiRequestError(defaultMessage);
}

/**
 * Unwraps the backend's standard APIResponse<T> envelope and normalizes errors into ApiRequestError.
 */
export async function unwrapApiResponse<T>(
    request: Promise<{ data: APIResponseEnvelope<T> }>,
    fallbackMessage = "Request failed. Please try again.",
): Promise<T> {
    try {
        const response = await request;
        const envelope = response?.data;
        if (!envelope?.success || envelope.data === null || envelope.data === undefined) {
            throw new ApiRequestError(envelope?.message || envelope?.error?.detail || fallbackMessage, {
                statusCode: envelope?.status_code ?? null,
                errorCode: envelope?.error?.error_code ?? null,
                detail: envelope?.error?.detail ?? null,
                validation: envelope?.error?.validation ?? null,
            });
        }
        return envelope.data;
    } catch (err) {
        throw toApiRequestError(err, fallbackMessage);
    }
}

/**
 * Extracts a user-friendly error message from any error object,
 * specifically handling Axios response bodies and ApiRequestError instances.
 */
export function getErrorMessage(err: unknown, defaultMessage = "An unexpected error occurred. Please try again."): string {
    if (err instanceof ApiRequestError) {
        return err.message || defaultMessage;
    }
    if (err && typeof err === "object") {
        const axiosErr = err as AxiosError<RawApiErrorPayload>;
        // Check if it is an Axios error and has a response body
        if (axiosErr.isAxiosError && axiosErr.response?.data) {
            const data = axiosErr.response.data;
            if (data && typeof data === "object") {
                const firstValidation = data.error?.validation?.[0]?.message;
                return firstValidation || data.message || data.error?.detail || data.response || data.detail || defaultMessage;
            }
        }
    }
    if (err instanceof Error) {
        return err.message;
    }
    if (typeof err === "string") {
        return err;
    }
    return defaultMessage;
}
