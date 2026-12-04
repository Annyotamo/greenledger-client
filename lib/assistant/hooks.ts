"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePermission } from "@/lib/rbac/hooks";
import { ApiRequestError } from "@/lib/utils/error";
import {
    deleteAssistantSession,
    getAssistantQuota,
    getAssistantSession,
    listAssistantSessions,
    sendAssistantMessage,
} from "./api";
import type {
    AssistantChatRequest,
    AssistantChatResponse,
    AssistantQuotaResponse,
    AssistantSessionDetailResponse,
    AssistantSessionListResponse,
} from "./types";

export const ASSISTANT_QUERY_KEYS = {
    all: ["assistant"] as const,
    quota: ["assistant", "quota"] as const,
    sessions: () => ["assistant", "sessions"] as const,
    sessionsList: (page: number, pageSize: number) => ["assistant", "sessions", page, pageSize] as const,
    sessionDetail: (sessionId: string) => ["assistant", "session", sessionId] as const,
};

export function useAssistantQuota(enabled = true) {
    return useQuery<AssistantQuotaResponse, ApiRequestError>({
        queryKey: ASSISTANT_QUERY_KEYS.quota,
        queryFn: getAssistantQuota,
        enabled,
        staleTime: 30 * 1000,
        retry: false,
    });
}

export function useAssistantSessions(page = 1, pageSize = 20, enabled = true) {
    return useQuery<AssistantSessionListResponse, ApiRequestError>({
        queryKey: ASSISTANT_QUERY_KEYS.sessionsList(page, pageSize),
        queryFn: () => listAssistantSessions(page, pageSize),
        enabled,
        staleTime: 30 * 1000,
        retry: 1,
    });
}

export function useAssistantSession(sessionId: string | null, enabled = true) {
    return useQuery<AssistantSessionDetailResponse, ApiRequestError>({
        queryKey: ASSISTANT_QUERY_KEYS.sessionDetail(sessionId ?? ""),
        queryFn: () => getAssistantSession(sessionId!),
        enabled: enabled && Boolean(sessionId),
        staleTime: 15 * 1000,
        retry: false,
    });
}

export function useSendAssistantMessage() {
    const queryClient = useQueryClient();

    return useMutation<AssistantChatResponse, ApiRequestError, AssistantChatRequest>({
        mutationFn: sendAssistantMessage,
        onSuccess: (chatResponse, variables) => {
            queryClient.setQueryData<AssistantQuotaResponse>(
                ASSISTANT_QUERY_KEYS.quota,
                chatResponse.quota,
            );

            const nowIso = new Date().toISOString();
            const trimmedQuestion = variables.message.trim();
            const newMessages = [
                {
                    id: chatResponse.user_message_id,
                    role: "user" as const,
                    content: trimmedQuestion,
                    is_in_scope: true,
                    rejection_reason: null,
                    prompt_tokens: 0,
                    output_tokens: 0,
                    created_at: nowIso,
                },
                {
                    id: chatResponse.assistant_message_id,
                    role: "assistant" as const,
                    content: chatResponse.answer,
                    is_in_scope: chatResponse.in_scope,
                    rejection_reason: chatResponse.rejection_reason,
                    prompt_tokens: chatResponse.prompt_tokens,
                    output_tokens: chatResponse.output_tokens,
                    created_at: nowIso,
                },
            ];

            queryClient.setQueryData<AssistantSessionDetailResponse>(
                ASSISTANT_QUERY_KEYS.sessionDetail(chatResponse.session_id),
                (existing) => {
                    const maxTurns = chatResponse.quota.max_turns_per_session;
                    const isClosed = chatResponse.turns_remaining <= 0;
                    if (!existing) {
                        return {
                            id: chatResponse.session_id,
                            title: chatResponse.title,
                            user_turn_count: chatResponse.turns_used,
                            max_turns: maxTurns,
                            turns_remaining: chatResponse.turns_remaining,
                            total_prompt_tokens: chatResponse.prompt_tokens,
                            total_output_tokens: chatResponse.output_tokens,
                            is_closed: isClosed,
                            last_message_at: nowIso,
                            created_at: nowIso,
                            messages: newMessages,
                        };
                    }

                    const alreadyIncluded = existing.messages.some(
                        (msg) => msg.id === chatResponse.assistant_message_id,
                    );
                    if (alreadyIncluded) {
                        return existing;
                    }

                    return {
                        ...existing,
                        title: chatResponse.title || existing.title,
                        user_turn_count: chatResponse.turns_used,
                        max_turns: maxTurns || existing.max_turns,
                        turns_remaining: chatResponse.turns_remaining,
                        total_prompt_tokens: existing.total_prompt_tokens + chatResponse.prompt_tokens,
                        total_output_tokens: existing.total_output_tokens + chatResponse.output_tokens,
                        is_closed: isClosed,
                        last_message_at: nowIso,
                        messages: [...existing.messages, ...newMessages],
                    };
                },
            );

            queryClient.invalidateQueries({ queryKey: ASSISTANT_QUERY_KEYS.sessions() });
        },
        onError: (error) => {
            if (error.statusCode === 429 || error.errorCode === "ASSISTANT_POLICY_BLOCKED") {
                queryClient.invalidateQueries({ queryKey: ASSISTANT_QUERY_KEYS.quota });
            }
        },
    });
}

export function useDeleteAssistantSession() {
    const queryClient = useQueryClient();

    return useMutation<void, ApiRequestError, string>({
        mutationFn: deleteAssistantSession,
        onSuccess: (_data, deletedSessionId) => {
            queryClient.removeQueries({
                queryKey: ASSISTANT_QUERY_KEYS.sessionDetail(deletedSessionId),
            });
            queryClient.invalidateQueries({ queryKey: ASSISTANT_QUERY_KEYS.sessions() });
        },
    });
}

export function useCanUseAiAssistant() {
    const { allowed, user, isLoading } = usePermission("ai_assistant", "read");
    return {
        canUseAssistant: allowed && user?.ui_navigation?.ai_assistant !== false,
        isLoading,
    };
}
