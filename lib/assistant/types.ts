export type AssistantMessageRole = "user" | "assistant";

export type AssistantLimitLightStatus = "green" | "amber" | "red";

export type AssistantRejectionReason =
    | "off_topic"
    | "policy_refusal"
    | "prompt_injection"
    | "gibberish"
    | "length_exceeded"
    | "empty_input"
    | "strike_cooldown"
    | (string & {});

export type AssistantErrorCode =
    | "ASSISTANT_EMPTY_INPUT"
    | "ASSISTANT_INPUT_TOO_LONG"
    | "ASSISTANT_GIBBERISH_REJECTED"
    | "ASSISTANT_POLICY_BLOCKED"
    | "ASSISTANT_SESSION_LIMIT_REACHED"
    | "ASSISTANT_SESSION_NOT_FOUND"
    | "ASSISTANT_RATE_LIMIT_EXCEEDED"
    | "ASSISTANT_DAILY_QUOTA_EXCEEDED"
    | "ASSISTANT_DISABLED"
    | "ASSISTANT_PROVIDER_UNAVAILABLE"
    | "VALIDATION_ERROR";

export interface AssistantChatRequest {
    session_id?: string | null;
    message: string;
}

export interface AssistantQuotaResponse {
    enabled: boolean;
    limit_light: AssistantLimitLightStatus;
    user_daily_messages_used: number;
    user_daily_messages_limit: number;
    user_daily_messages_remaining: number;
    tenant_daily_messages_used: number;
    tenant_daily_messages_limit: number;
    tenant_daily_messages_remaining: number;
    user_daily_tokens_used: number;
    user_daily_tokens_limit: number;
    user_rpm_limit: number;
    max_turns_per_session: number;
    max_input_chars: number;
    cooldown_seconds_remaining: number;
}

export interface AssistantChatResponse {
    session_id: string;
    title: string;
    user_message_id: string;
    assistant_message_id: string;
    answer: string;
    in_scope: boolean;
    rejection_reason: AssistantRejectionReason | null;
    turns_used: number;
    turns_remaining: number;
    prompt_tokens: number;
    output_tokens: number;
    quota: AssistantQuotaResponse;
}

export interface AssistantMessageResponse {
    id: string;
    role: AssistantMessageRole;
    content: string;
    is_in_scope: boolean;
    rejection_reason: AssistantRejectionReason | null;
    prompt_tokens: number;
    output_tokens: number;
    created_at: string;
}

export interface AssistantSessionSummaryResponse {
    id: string;
    title: string;
    user_turn_count: number;
    max_turns: number;
    turns_remaining: number;
    total_prompt_tokens: number;
    total_output_tokens: number;
    is_closed: boolean;
    last_message_at: string | null;
    created_at: string;
}

export interface AssistantSessionDetailResponse extends AssistantSessionSummaryResponse {
    messages: AssistantMessageResponse[];
}

export interface AssistantSessionListResponse {
    items: AssistantSessionSummaryResponse[];
    pagination: {
        total: number;
        page: number;
        page_size: number;
        total_pages: number;
    };
}
