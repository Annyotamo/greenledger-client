import type { ApiRequestError } from "@/lib/utils/error";

export const STARTER_PROMPTS: readonly string[] = [
    "What does GreenLedger™ ESG do?",
    "How do I log Scope 1 fuel or custom fuel lab data?",
    "Explain Scope 2 captive power and double-counting rules.",
    "How do I amend an approved activity?",
    "What are the LWG medal thresholds and critical sections?",
    "How does Climate Risk physical & transition scoring work?",
];

export type AssistantBannerTone = "error" | "warning" | "info";
export type AssistantBannerAction = "none" | "new_chat" | "retry";

export interface ParsedAssistantError {
    title: string;
    message: string;
    tone: AssistantBannerTone;
    action: AssistantBannerAction;
    preserveDraft: boolean;
    clearActiveSession: boolean;
    errorCode: string | null;
}

export function parseAssistantError(err: ApiRequestError): ParsedAssistantError {
    const code = err.errorCode ?? null;
    const detail = err.detail || err.message || "Something went wrong. Please try again.";

    switch (code) {
        case "ASSISTANT_EMPTY_INPUT":
            return {
                title: "Message Too Short",
                message: detail || "Please enter at least 2 characters before sending.",
                tone: "info",
                action: "none",
                preserveDraft: true,
                clearActiveSession: false,
                errorCode: code,
            };
        case "ASSISTANT_INPUT_TOO_LONG":
            return {
                title: "Character Limit Exceeded",
                message: detail,
                tone: "warning",
                action: "none",
                preserveDraft: true,
                clearActiveSession: false,
                errorCode: code,
            };
        case "ASSISTANT_GIBBERISH_REJECTED":
            return {
                title: "Clarify Your Question",
                message: detail,
                tone: "info",
                action: "none",
                preserveDraft: true,
                clearActiveSession: false,
                errorCode: code,
            };
        case "ASSISTANT_POLICY_BLOCKED":
            return {
                title: "Policy Notice",
                message: `${detail} Repeated policy or off-topic attempts trigger a temporary 10-minute cooldown.`,
                tone: "warning",
                action: "none",
                preserveDraft: false,
                clearActiveSession: false,
                errorCode: code,
            };
        case "ASSISTANT_SESSION_LIMIT_REACHED":
            return {
                title: "Session Turn Limit Reached",
                message: detail,
                tone: "info",
                action: "new_chat",
                preserveDraft: true,
                clearActiveSession: false,
                errorCode: code,
            };
        case "ASSISTANT_SESSION_NOT_FOUND":
            return {
                title: "Conversation Not Found",
                message: "This chat session is no longer available or was deleted. Start a new conversation to continue.",
                tone: "warning",
                action: "new_chat",
                preserveDraft: true,
                clearActiveSession: true,
                errorCode: code,
            };
        case "ASSISTANT_RATE_LIMIT_EXCEEDED":
            return {
                title: "Rate Limit Reached",
                message: detail,
                tone: "warning",
                action: "none",
                preserveDraft: true,
                clearActiveSession: false,
                errorCode: code,
            };
        case "ASSISTANT_DAILY_QUOTA_EXCEEDED":
            return {
                title: "Daily Quota Reached",
                message: detail,
                tone: "error",
                action: "none",
                preserveDraft: true,
                clearActiveSession: false,
                errorCode: code,
            };
        case "ASSISTANT_DISABLED":
            return {
                title: "AI Assistant Disabled",
                message: "The AI Assistant is currently not enabled on this server.",
                tone: "error",
                action: "none",
                preserveDraft: true,
                clearActiveSession: false,
                errorCode: code,
            };
        case "ASSISTANT_PROVIDER_UNAVAILABLE":
            return {
                title: "Assistant Temporarily Unavailable",
                message: detail || "The AI service timed out or is temporarily unavailable. Your question has been kept below.",
                tone: "warning",
                action: "retry",
                preserveDraft: true,
                clearActiveSession: false,
                errorCode: code,
            };
        case "AUTH_PERMISSION_DENIED":
            return {
                title: "Access Denied",
                message: "You do not have permission to use the AI Assistant.",
                tone: "error",
                action: "none",
                preserveDraft: true,
                clearActiveSession: false,
                errorCode: code,
            };
        case "VALIDATION_ERROR":
            return {
                title: "Invalid Request",
                message: detail,
                tone: "error",
                action: "none",
                preserveDraft: true,
                clearActiveSession: false,
                errorCode: code,
            };
        default:
            return {
                title: "Request Failed",
                message: detail,
                tone: err.statusCode === 429 || err.statusCode === 503 ? "warning" : "error",
                action: err.statusCode === 503 ? "retry" : "none",
                preserveDraft: true,
                clearActiveSession: false,
                errorCode: code,
            };
    }
}
