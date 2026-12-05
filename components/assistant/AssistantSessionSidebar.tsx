"use client";

import { useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import type { AssistantSessionSummaryResponse } from "@/lib/assistant/types";
import { cn } from "@/lib/utils/cn";

interface AssistantSessionSidebarProps {
    sessions: AssistantSessionSummaryResponse[];
    activeSessionId: string | null;
    isLoading: boolean;
    isDeleting: boolean;
    deletingId: string | null;
    page: number;
    totalPages: number;
    onSelectSession: (sessionId: string) => void;
    onNewChat: () => void;
    onDeleteSession: (sessionId: string) => void;
    onPageChange: (nextPage: number) => void;
}

function formatSessionTimestamp(iso: string | null): string {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
    });
}

export function AssistantSessionSidebar({
    sessions,
    activeSessionId,
    isLoading,
    isDeleting,
    deletingId,
    page,
    totalPages,
    onSelectSession,
    onNewChat,
    onDeleteSession,
    onPageChange,
}: AssistantSessionSidebarProps) {
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

    return (
        <aside className="flex h-full w-64 shrink-0 flex-col border-r border-outline-variant/40 bg-surface-container-low/70">
            <div className="p-3 border-b border-outline-variant/30">
                <button
                    type="button"
                    onClick={() => {
                        setConfirmDeleteId(null);
                        onNewChat();
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary/90"
                >
                    <MaterialIcon name="add_comment" size="sm" />
                    New Chat
                </button>
            </div>

            <div className="flex-1 overflow-y-auto gl-dashboard-scroll p-2 space-y-1">
                {isLoading ? (
                    <div className="space-y-2 p-1">
                        {[0, 1, 2, 3].map((item) => (
                            <div
                                key={item}
                                className="h-14 animate-pulse rounded-lg bg-surface-container-high/60"
                            />
                        ))}
                    </div>
                ) : sessions.length === 0 ? (
                    <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
                        <MaterialIcon
                            name="history"
                            size="lg"
                            className="mb-2 text-on-surface-variant/50"
                        />
                        <p className="text-xs font-medium text-on-surface-variant">
                            No saved conversations yet
                        </p>
                        <p className="mt-1 text-[11px] text-on-surface-variant/70">
                            Ask a GreenLedger™ question to start your first thread.
                        </p>
                    </div>
                ) : (
                    sessions.map((session) => {
                        const isActive = session.id === activeSessionId;
                        const isConfirming = confirmDeleteId === session.id;
                        const isThisDeleting = isDeleting && deletingId === session.id;

                        return (
                            <div
                                key={session.id}
                                className={cn(
                                    "group relative rounded-lg border transition-colors",
                                    isActive
                                        ? "border-primary/30 bg-primary/10"
                                        : "border-transparent hover:border-outline-variant/40 hover:bg-white/80",
                                )}
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        setConfirmDeleteId(null);
                                        onSelectSession(session.id);
                                    }}
                                    className="w-full px-2.5 py-2 pr-8 text-left"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <p
                                            className={cn(
                                                "truncate text-xs font-medium",
                                                isActive ? "text-primary" : "text-on-surface",
                                            )}
                                        >
                                            {session.title || "Untitled conversation"}
                                        </p>
                                    </div>
                                    <div className="mt-1 flex items-center gap-1.5 text-[10px] text-on-surface-variant">
                                        <span>
                                            {session.user_turn_count}/{session.max_turns} turns
                                        </span>
                                        {session.is_closed && (
                                            <span className="rounded bg-slate-200 px-1 py-0.2 text-[9px] font-semibold uppercase text-slate-700">
                                                Closed
                                            </span>
                                        )}
                                        <span className="ml-auto">
                                            {formatSessionTimestamp(session.last_message_at || session.created_at)}
                                        </span>
                                    </div>
                                </button>

                                {isConfirming ? (
                                    <div className="flex items-center justify-end gap-1 px-2 pb-2">
                                        <button
                                            type="button"
                                            disabled={isThisDeleting}
                                            onClick={() => {
                                                onDeleteSession(session.id);
                                                setConfirmDeleteId(null);
                                            }}
                                            className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                                        >
                                            {isThisDeleting ? "Deleting..." : "Confirm"}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setConfirmDeleteId(null)}
                                            className="rounded border border-outline-variant px-2 py-0.5 text-[10px] font-medium text-on-surface-variant hover:bg-white"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        aria-label="Delete conversation"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setConfirmDeleteId(session.id);
                                        }}
                                        className="absolute right-1.5 top-2 rounded p-1 text-on-surface-variant/60 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 focus:opacity-100"
                                    >
                                        <MaterialIcon name="delete_outline" size="sm" />
                                    </button>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-outline-variant/30 px-3 py-2 text-[11px] text-on-surface-variant">
                    <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => onPageChange(page - 1)}
                        className="rounded px-2 py-1 font-medium hover:bg-white disabled:opacity-40"
                    >
                        Prev
                    </button>
                    <span>
                        Page {page} / {totalPages}
                    </span>
                    <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => onPageChange(page + 1)}
                        className="rounded px-2 py-1 font-medium hover:bg-white disabled:opacity-40"
                    >
                        Next
                    </button>
                </div>
            )}
        </aside>
    );
}
