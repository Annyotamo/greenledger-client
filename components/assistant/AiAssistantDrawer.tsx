"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import {
    ASSISTANT_QUERY_KEYS,
    useAssistantQuota,
    useAssistantSession,
    useAssistantSessions,
    useCanUseAiAssistant,
    useDeleteAssistantSession,
    useSendAssistantMessage,
} from "@/lib/assistant/hooks";
import { ApiRequestError } from "@/lib/utils/error";
import { cn } from "@/lib/utils/cn";
import { useAssistantStore } from "@/stores/assistant-store";
import { AssistantComposer } from "./AssistantComposer";
import { AssistantMessageList } from "./AssistantMessageList";
import { AssistantSessionSidebar } from "./AssistantSessionSidebar";
import { LimitLightBadge } from "./LimitLightBadge";
import { parseAssistantError, type ParsedAssistantError } from "./constants";

function emptySubscribe() {
    return () => {};
}

function useIsClient(): boolean {
    return useSyncExternalStore(
        emptySubscribe,
        () => true,
        () => false,
    );
}

export function AiAssistantDrawer() {
    const isClient = useIsClient();
    const queryClient = useQueryClient();

    const {
        isOpen,
        activeSessionId,
        sidebarOpen,
        sessionNotice,
        closeDrawer,
        setActiveSessionId,
        startNewConversation,
        clearMissingSession,
        clearSessionNotice,
        toggleSidebar,
    } = useAssistantStore();

    const [sessionsPage, setSessionsPage] = useState(1);
    const [draft, setDraft] = useState("");
    const [pendingUserMessage, setPendingUserMessage] = useState<string | null>(null);
    const [errorBanner, setErrorBanner] = useState<ParsedAssistantError | null>(null);
    const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
    const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);

    const quotaQuery = useAssistantQuota(isOpen);
    const sessionsQuery = useAssistantSessions(sessionsPage, 20, isOpen);
    const sessionDetailQuery = useAssistantSession(activeSessionId, isOpen);

    const sendMutation = useSendAssistantMessage();
    const deleteMutation = useDeleteAssistantSession();

    const quota = quotaQuery.data;
    const maxInputChars = quota?.max_input_chars ?? 800;
    const maxTurns = sessionDetailQuery.data?.max_turns ?? quota?.max_turns_per_session ?? 20;
    const turnsUsed = sessionDetailQuery.data?.user_turn_count ?? 0;
    const turnsRemaining =
        sessionDetailQuery.data?.turns_remaining ?? Math.max(0, maxTurns - turnsUsed);
    const isSessionClosed =
        Boolean(activeSessionId) &&
        (Boolean(sessionDetailQuery.data?.is_closed) || turnsRemaining <= 0);

    const handleCooldownExpired = useCallback(() => {
        queryClient.invalidateQueries({ queryKey: ASSISTANT_QUERY_KEYS.quota });
    }, [queryClient]);

    // Close drawer with Escape
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                closeDrawer();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isOpen, closeDrawer]);

    // Handle 404 session-not-found cleanly via Zustand store (no synchronous React setState in effect)
    useEffect(() => {
        const sessionErr = sessionDetailQuery.error;
        if (!sessionErr) return;
        const parsed = parseAssistantError(sessionErr);
        if (parsed.clearActiveSession) {
            clearMissingSession(parsed.message);
            queryClient.invalidateQueries({ queryKey: ASSISTANT_QUERY_KEYS.sessions() });
        }
    }, [sessionDetailQuery.error, clearMissingSession, queryClient]);

    const activeBanner: ParsedAssistantError | null =
        errorBanner ??
        (sessionNotice
            ? {
                  title: "Conversation Not Found",
                  message: sessionNotice,
                  tone: "warning",
                  action: "new_chat",
                  preserveDraft: true,
                  clearActiveSession: false,
                  errorCode: "ASSISTANT_SESSION_NOT_FOUND",
              }
            : sessionDetailQuery.error
              ? parseAssistantError(sessionDetailQuery.error)
              : null);

    const handleSendText = (rawText: string) => {
        const trimmed = rawText.trim();
        if (trimmed.length < 2 || trimmed.length > maxInputChars || sendMutation.isPending) {
            return;
        }

        setErrorBanner(null);
        setLastFailedMessage(null);
        setPendingUserMessage(trimmed);

        sendMutation.mutate(
            {
                session_id: activeSessionId,
                message: trimmed,
            },
            {
                onSuccess: (response) => {
                    setPendingUserMessage(null);
                    setDraft("");
                    setActiveSessionId(response.session_id);
                    setSessionsPage(1);
                },
                onError: (err) => {
                    setPendingUserMessage(null);
                    const parsed = parseAssistantError(err);
                    setErrorBanner(parsed);
                    if (parsed.action === "retry") {
                        setLastFailedMessage(trimmed);
                    }
                    if (parsed.clearActiveSession) {
                        setActiveSessionId(null);
                        queryClient.invalidateQueries({ queryKey: ASSISTANT_QUERY_KEYS.sessions() });
                    }
                },
            },
        );
    };

    const handleDeleteSession = (sessionId: string) => {
        setDeletingSessionId(sessionId);
        deleteMutation.mutate(sessionId, {
            onSuccess: () => {
                setDeletingSessionId(null);
                if (activeSessionId === sessionId) {
                    startNewConversation();
                    setErrorBanner(null);
                }
            },
            onError: (err) => {
                setDeletingSessionId(null);
                const parsed = parseAssistantError(err);
                setErrorBanner(parsed);
                if (parsed.clearActiveSession && activeSessionId === sessionId) {
                    setActiveSessionId(null);
                }
            },
        });
    };

    const handleStartNewChat = () => {
        startNewConversation();
        setErrorBanner(null);
        setLastFailedMessage(null);
        setPendingUserMessage(null);
    };

    const handleSelectSession = (sessionId: string) => {
        setActiveSessionId(sessionId);
        setErrorBanner(null);
        setLastFailedMessage(null);
    };

    // Determine if composer should be locked
    let composerDisabledReason: string | null = null;
    if (quota && !quota.enabled) {
        composerDisabledReason = "AI Assistant is not configured or is currently disabled.";
    } else if (
        quotaQuery.error instanceof ApiRequestError &&
        quotaQuery.error.errorCode === "ASSISTANT_DISABLED"
    ) {
        composerDisabledReason = "AI Assistant is not configured or is currently disabled.";
    } else if (quota && quota.cooldown_seconds_remaining > 0) {
        composerDisabledReason = `Paused for ${quota.cooldown_seconds_remaining}s due to cooldown.`;
    } else if (
        quota &&
        (quota.user_daily_messages_remaining <= 0 || quota.tenant_daily_messages_remaining <= 0)
    ) {
        composerDisabledReason = "Daily quota reached. Please try again after daily reset.";
    } else if (isSessionClosed) {
        composerDisabledReason = "This session reached its turn limit. Start a new conversation.";
    }

    if (!isClient) {
        return null;
    }

    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[100] flex justify-end">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        onClick={closeDrawer}
                        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
                    />

                    <motion.section
                        role="dialog"
                        aria-modal="true"
                        aria-label="GreenLedger ESG AI Assistant"
                        initial={{ x: "100%" }}
                        animate={{ x: 0 }}
                        exit={{ x: "100%" }}
                        transition={{ type: "spring", damping: 28, stiffness: 280 }}
                        className="relative z-10 flex h-full w-full max-w-4xl flex-col bg-surface shadow-2xl border-l border-outline-variant/40"
                    >
                        {/* Header */}
                        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/40 bg-white px-4 py-3">
                            <div className="flex items-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={toggleSidebar}
                                    aria-label={sidebarOpen ? "Hide conversations sidebar" : "Show conversations sidebar"}
                                    title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
                                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-outline-variant/40 text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                                >
                                    <MaterialIcon name={sidebarOpen ? "menu_open" : "menu"} size="md" />
                                </button>

                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                    <MaterialIcon name="smart_toy" size="md" />
                                </div>

                                <div>
                                    <h2 className="text-sm font-semibold text-on-surface">
                                        GreenLedger™ ESG Assistant
                                    </h2>
                                    <div className="flex items-center gap-2 text-[11px] text-on-surface-variant">
                                        <span>
                                            {activeSessionId
                                                ? `${turnsUsed} / ${maxTurns} turns`
                                                : `New session • max ${maxTurns} turns`}
                                        </span>
                                        {sessionDetailQuery.data?.title && (
                                            <span className="hidden max-w-[200px] truncate text-on-surface-variant/70 sm:inline">
                                                • {sessionDetailQuery.data.title}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <LimitLightBadge
                                    quota={quota}
                                    isLoading={quotaQuery.isLoading}
                                    onCooldownExpired={handleCooldownExpired}
                                />

                                <button
                                    type="button"
                                    onClick={handleStartNewChat}
                                    title="Start new conversation"
                                    className="hidden items-center gap-1 rounded-lg border border-outline-variant/50 px-2.5 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container-low sm:inline-flex"
                                >
                                    <MaterialIcon name="add" size="sm" />
                                    New Chat
                                </button>

                                <button
                                    type="button"
                                    onClick={closeDrawer}
                                    aria-label="Close AI Assistant"
                                    className="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                                >
                                    <MaterialIcon name="close" size="md" />
                                </button>
                            </div>
                        </header>

                        {/* Body */}
                        <div className="flex min-h-0 flex-1 overflow-hidden">
                            {sidebarOpen && (
                                <AssistantSessionSidebar
                                    sessions={sessionsQuery.data?.items ?? []}
                                    activeSessionId={activeSessionId}
                                    isLoading={sessionsQuery.isLoading}
                                    isDeleting={deleteMutation.isPending}
                                    deletingId={deletingSessionId}
                                    page={sessionsPage}
                                    totalPages={sessionsQuery.data?.pagination.total_pages ?? 1}
                                    onSelectSession={handleSelectSession}
                                    onNewChat={handleStartNewChat}
                                    onDeleteSession={handleDeleteSession}
                                    onPageChange={setSessionsPage}
                                />
                            )}

                            <div className="flex min-w-0 flex-1 flex-col bg-surface-container-lowest/40">
                                {activeBanner && (
                                    <div
                                        role="alert"
                                        className={cn(
                                            "mx-4 mt-3 flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs",
                                            activeBanner.tone === "error"
                                                ? "border-red-200 bg-red-50 text-red-900"
                                                : activeBanner.tone === "warning"
                                                  ? "border-amber-200 bg-amber-50 text-amber-900"
                                                  : "border-sky-200 bg-sky-50 text-sky-900",
                                        )}
                                    >
                                        <div className="flex items-start gap-2">
                                            <MaterialIcon
                                                name={
                                                    activeBanner.tone === "error"
                                                        ? "error_outline"
                                                        : activeBanner.tone === "warning"
                                                          ? "warning"
                                                          : "info"
                                                }
                                                size="sm"
                                                className="mt-0.5 shrink-0"
                                            />
                                            <div>
                                                <p className="font-semibold">{activeBanner.title}</p>
                                                <p className="mt-0.5 opacity-90">{activeBanner.message}</p>
                                            </div>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-1.5">
                                            {activeBanner.action === "retry" && lastFailedMessage && (
                                                <button
                                                    type="button"
                                                    disabled={sendMutation.isPending}
                                                    onClick={() => handleSendText(lastFailedMessage)}
                                                    className="rounded-md bg-white/90 px-2.5 py-1 text-[11px] font-semibold shadow-xs hover:bg-white"
                                                >
                                                    Retry
                                                </button>
                                            )}
                                            {activeBanner.action === "new_chat" && (
                                                <button
                                                    type="button"
                                                    onClick={handleStartNewChat}
                                                    className="rounded-md bg-white/90 px-2.5 py-1 text-[11px] font-semibold shadow-xs hover:bg-white"
                                                >
                                                    Start New Chat
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                aria-label="Dismiss alert"
                                                onClick={() => {
                                                    setErrorBanner(null);
                                                    clearSessionNotice();
                                                }}
                                                className="rounded p-0.5 opacity-70 hover:opacity-100"
                                            >
                                                <MaterialIcon name="close" size="sm" />
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <AssistantMessageList
                                    messages={sessionDetailQuery.data?.messages ?? []}
                                    isLoadingSession={
                                        Boolean(activeSessionId) &&
                                        sessionDetailQuery.isLoading &&
                                        !sessionDetailQuery.data
                                    }
                                    isSending={sendMutation.isPending}
                                    pendingUserMessage={pendingUserMessage}
                                    isSessionClosed={isSessionClosed}
                                    turnsUsed={turnsUsed}
                                    maxTurns={maxTurns}
                                    starterDisabled={Boolean(composerDisabledReason) || sendMutation.isPending}
                                    onSelectStarterPrompt={(prompt) => {
                                        setDraft(prompt);
                                        handleSendText(prompt);
                                    }}
                                    onStartNewChat={handleStartNewChat}
                                />

                                <AssistantComposer
                                    value={draft}
                                    onChange={setDraft}
                                    onSubmit={() => handleSendText(draft)}
                                    maxInputChars={maxInputChars}
                                    isSending={sendMutation.isPending}
                                    disabledReason={composerDisabledReason}
                                />
                            </div>
                        </div>
                    </motion.section>
                </div>
            )}
        </AnimatePresence>,
        document.body,
    );
}

/**
 * RBAC-gated wrapper for mounting inside TenantShell so unauthorized users
 * never mount the assistant drawer or trigger assistant API requests.
 */
export function GatedAiAssistantDrawer() {
    const { canUseAssistant } = useCanUseAiAssistant();
    if (!canUseAssistant) {
        return null;
    }
    return <AiAssistantDrawer />;
}
