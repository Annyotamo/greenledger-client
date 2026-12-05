"use client";

import { useEffect, useRef } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import type { AssistantMessageResponse } from "@/lib/assistant/types";
import { cn } from "@/lib/utils/cn";
import { STARTER_PROMPTS } from "./constants";
import { SafeMarkdown } from "./SafeMarkdown";

interface AssistantMessageListProps {
    messages: AssistantMessageResponse[];
    isLoadingSession: boolean;
    isSending: boolean;
    pendingUserMessage: string | null;
    isSessionClosed: boolean;
    turnsUsed: number;
    maxTurns: number;
    starterDisabled: boolean;
    onSelectStarterPrompt: (prompt: string) => void;
    onStartNewChat: () => void;
}

function formatMessageTime(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
    });
}

function formatRejectionTag(reason: string | null): string {
    if (!reason || reason === "off_topic") return "Outside GreenLedger™ Scope";
    if (reason === "policy_refusal" || reason === "prompt_injection") return "Policy Guardrail";
    return "Outside GreenLedger™ Scope";
}

export function AssistantMessageList({
    messages,
    isLoadingSession,
    isSending,
    pendingUserMessage,
    isSessionClosed,
    turnsUsed,
    maxTurns,
    starterDisabled,
    onSelectStarterPrompt,
    onStartNewChat,
}: AssistantMessageListProps) {
    const bottomRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, [messages.length, isSending, pendingUserMessage]);

    if (isLoadingSession) {
        return (
            <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5 gl-dashboard-scroll">
                <div className="ml-auto h-14 w-2/3 animate-pulse rounded-2xl bg-surface-container-high/70" />
                <div className="h-28 w-4/5 animate-pulse rounded-2xl bg-surface-container-high/50" />
                <div className="ml-auto h-12 w-1/2 animate-pulse rounded-2xl bg-surface-container-high/70" />
            </div>
        );
    }

    const isEmptyThread = messages.length === 0 && !pendingUserMessage && !isSending;

    if (isEmptyThread) {
        return (
            <div className="flex flex-1 flex-col justify-center overflow-y-auto px-6 py-8 gl-dashboard-scroll">
                <div className="mx-auto max-w-xl text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <MaterialIcon name="smart_toy" size="lg" />
                    </div>
                    <h3 className="text-base font-semibold text-on-surface">
                        GreenLedger™ ESG AI Assistant
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-on-surface-variant">
                        Ask questions about Scope 1–3 emission workflows, BRSR, EU CBAM, EIA monitoring,
                        LWG audit thresholds, facilities, approvals, and platform features.
                    </p>
                </div>

                <div className="mx-auto mt-6 w-full max-w-xl">
                    <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                        Suggested Questions
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {STARTER_PROMPTS.map((prompt) => (
                            <button
                                key={prompt}
                                type="button"
                                disabled={starterDisabled}
                                onClick={() => onSelectStarterPrompt(prompt)}
                                className={cn(
                                    "group flex items-start gap-2 rounded-xl border border-outline-variant/50 bg-white px-3 py-2.5 text-left text-xs text-on-surface shadow-xs transition-all",
                                    starterDisabled
                                        ? "cursor-not-allowed opacity-50"
                                        : "hover:border-primary/40 hover:bg-primary/[0.03] hover:shadow-sm",
                                )}
                            >
                                <MaterialIcon
                                    name="help_outline"
                                    size="sm"
                                    className="mt-0.5 shrink-0 text-primary/70 group-hover:text-primary"
                                />
                                <span className="leading-snug">{prompt}</span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 gl-dashboard-scroll">
            {messages.map((msg) => {
                const isUser = msg.role === "user";
                const isOffTopic = !isUser && msg.is_in_scope === false;

                return (
                    <div
                        key={msg.id}
                        className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}
                    >
                        <div
                            className={cn(
                                "max-w-[85%] rounded-2xl px-4 py-3 text-[13px] shadow-xs",
                                isUser
                                    ? "rounded-br-sm bg-primary text-on-primary"
                                    : isOffTopic
                                      ? "rounded-bl-sm border border-amber-300/80 bg-amber-50/75 text-on-surface"
                                      : "rounded-bl-sm border border-outline-variant/40 bg-white text-on-surface",
                            )}
                        >
                            {isOffTopic && (
                                <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100/80 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                                    <MaterialIcon name="info" size="xs" />
                                    <span>{formatRejectionTag(msg.rejection_reason)}</span>
                                </div>
                            )}

                            {isUser ? (
                                <p className="whitespace-pre-wrap break-words leading-relaxed">
                                    {msg.content}
                                </p>
                            ) : (
                                <SafeMarkdown content={msg.content} />
                            )}

                            <div
                                className={cn(
                                    "mt-1.5 flex items-center gap-2 text-[10px]",
                                    isUser ? "justify-end text-on-primary/75" : "text-on-surface-variant/75",
                                )}
                            >
                                <span>{formatMessageTime(msg.created_at)}</span>
                                {!isUser && msg.prompt_tokens + msg.output_tokens > 0 && (
                                    <span title={`Prompt: ${msg.prompt_tokens} • Output: ${msg.output_tokens}`}>
                                        • {(msg.prompt_tokens + msg.output_tokens).toLocaleString()} tokens
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })}

            {isSending && pendingUserMessage && (
                <div className="flex w-full justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary/90 px-4 py-3 text-[13px] text-on-primary shadow-xs">
                        <p className="whitespace-pre-wrap break-words leading-relaxed">
                            {pendingUserMessage}
                        </p>
                    </div>
                </div>
            )}

            {isSending && (
                <div className="flex w-full justify-start">
                    <div className="flex items-center gap-2.5 rounded-2xl rounded-bl-sm border border-outline-variant/40 bg-white px-4 py-3 text-xs text-on-surface-variant shadow-xs">
                        <span className="flex gap-1">
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
                        </span>
                        <span>Searching GreenLedger™ knowledge base...</span>
                    </div>
                </div>
            )}

            {isSessionClosed && (
                <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center">
                    <div className="flex items-start gap-2.5">
                        <MaterialIcon name="lock_clock" size="md" className="mt-0.5 text-slate-600" />
                        <div>
                            <p className="text-xs font-semibold text-slate-900">
                                Conversation Turn Limit Reached ({turnsUsed}/{maxTurns})
                            </p>
                            <p className="text-[11px] text-slate-600">
                                Start a new conversation to continue asking questions.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onStartNewChat}
                        className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary hover:bg-primary/90"
                    >
                        Start New Conversation
                    </button>
                </div>
            )}

            <div ref={bottomRef} />
        </div>
    );
}
