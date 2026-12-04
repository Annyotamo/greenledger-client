import { privateApi } from "@/lib/http/client";
import {
    ApiRequestError,
    toApiRequestError,
    unwrapApiResponse,
    type APIResponseEnvelope,
} from "@/lib/utils/error";
import type {
    AssistantChatRequest,
    AssistantChatResponse,
    AssistantQuotaResponse,
    AssistantSessionDetailResponse,
    AssistantSessionListResponse,
} from "./types";

/**
 * Gemini 2.5 Flash server timeout is 30s, so chat requests must exceed 30s
 * rather than relying on privateApi's 15s default.
 */
const ASSISTANT_CHAT_TIMEOUT_MS = 35_000;

/**
 * Fetch the authenticated user's current AI assistant quota, limits, and Limit Light status.
 */
export async function getAssistantQuota(): Promise<AssistantQuotaResponse> {
    return unwrapApiResponse<AssistantQuotaResponse>(
        privateApi.get<APIResponseEnvelope<AssistantQuotaResponse>>("/tenant/assistant/quota"),
        "Failed to load assistant quota.",
    );
}

/**
 * Send a chat question to the AI assistant.
 * Sends strictly { session_id, message } to satisfy backend extra="forbid" validation.
 */
export async function sendAssistantMessage(payload: AssistantChatRequest): Promise<AssistantChatResponse> {
    const requestBody: AssistantChatRequest = {
        session_id: payload.session_id ?? null,
        message: payload.message,
    };

    return unwrapApiResponse<AssistantChatResponse>(
        privateApi.post<APIResponseEnvelope<AssistantChatResponse>>("/tenant/assistant/chat", requestBody, {
            timeout: ASSISTANT_CHAT_TIMEOUT_MS,
        }),
        "Failed to generate assistant response.",
    );
}

/**
 * Fetch paginated non-deleted assistant chat sessions owned by the current user.
 */
export async function listAssistantSessions(page = 1, pageSize = 20): Promise<AssistantSessionListResponse> {
    return unwrapApiResponse<AssistantSessionListResponse>(
        privateApi.get<APIResponseEnvelope<AssistantSessionListResponse>>("/tenant/assistant/sessions", {
            params: { page, page_size: pageSize },
        }),
        "Failed to load assistant chat sessions.",
    );
}

/**
 * Retrieve a single chat session and its chronological message history.
 */
export async function getAssistantSession(sessionId: string): Promise<AssistantSessionDetailResponse> {
    return unwrapApiResponse<AssistantSessionDetailResponse>(
        privateApi.get<APIResponseEnvelope<AssistantSessionDetailResponse>>(
            `/tenant/assistant/sessions/${encodeURIComponent(sessionId)}`,
        ),
        "Failed to load chat session.",
    );
}

/**
 * Soft-delete an assistant chat session owned by the current user.
 * Note: DELETE returns { success: true, data: null }, so unwrapApiResponse cannot be used directly.
 */
export async function deleteAssistantSession(sessionId: string): Promise<void> {
    try {
        const response = await privateApi.delete<APIResponseEnvelope<null>>(
            `/tenant/assistant/sessions/${encodeURIComponent(sessionId)}`,
        );
        const envelope = response?.data;
        if (!envelope?.success) {
            throw new ApiRequestError(
                envelope?.message || envelope?.error?.detail || "Failed to delete chat session.",
                {
                    statusCode: envelope?.status_code ?? response?.status ?? null,
                    errorCode: envelope?.error?.error_code ?? null,
                    detail: envelope?.error?.detail ?? null,
                    validation: envelope?.error?.validation ?? null,
                },
            );
        }
    } catch (err) {
        throw toApiRequestError(err, "Failed to delete chat session.");
    }
}
