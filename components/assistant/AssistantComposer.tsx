"use client";

import type { KeyboardEvent } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { cn } from "@/lib/utils/cn";

interface AssistantComposerProps {
    value: string;
    onChange: (value: string) => void;
    onSubmit: () => void;
    maxInputChars: number;
    isSending: boolean;
    disabledReason: string | null;
}

export function AssistantComposer({
    value,
    onChange,
    onSubmit,
    maxInputChars,
    isSending,
    disabledReason,
}: AssistantComposerProps) {
    const trimmedLength = value.trim().length;
    const isTooShort = trimmedLength > 0 && trimmedLength < 2;
    const isTooLong = trimmedLength > maxInputChars;
    const isNearingLimit = !isTooLong && trimmedLength >= Math.floor(maxInputChars * 0.9);
    const isBlocked = Boolean(disabledReason);

    const canSubmit = !isBlocked && !isSending && trimmedLength >= 2 && !isTooLong;

    const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            if (canSubmit) {
                onSubmit();
            }
        }
    };

    return (
        <div className="border-t border-outline-variant/40 bg-white px-4 py-3">
            <div
                className={cn(
                    "flex items-end gap-2 rounded-xl border bg-surface-container-low/50 p-2 transition-colors",
                    isTooLong
                        ? "border-red-400 focus-within:border-red-500"
                        : "border-outline-variant/60 focus-within:border-primary",
                    isBlocked && "opacity-65",
                )}
            >
                <textarea
                    rows={2}
                    value={value}
                    disabled={isBlocked || isSending}
                    onChange={(e) => onChange(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                        disabledReason
                            ? disabledReason
                            : "Ask about GreenLedger™ ESG scopes, disclosures, facilities, or workflows..."
                    }
                    aria-label="Ask GreenLedger ESG Assistant"
                    className="max-h-32 min-h-[44px] flex-1 resize-none bg-transparent px-1.5 py-1 text-[13px] text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none disabled:cursor-not-allowed"
                />

                <button
                    type="button"
                    disabled={!canSubmit}
                    onClick={onSubmit}
                    aria-label="Send message"
                    className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-all",
                        canSubmit
                            ? "bg-primary text-on-primary shadow-sm hover:bg-primary/90 active:scale-95"
                            : "cursor-not-allowed bg-surface-container-high text-on-surface-variant/50",
                    )}
                >
                    {isSending ? (
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    ) : (
                        <MaterialIcon name="send" size="md" />
                    )}
                </button>
            </div>

            <div className="mt-1.5 flex items-center justify-between gap-2 px-1 text-[11px]">
                <span className={cn(isTooShort || isTooLong ? "text-red-600 font-medium" : "text-on-surface-variant/70")}>
                    {isTooLong
                        ? `Question exceeds ${maxInputChars} characters — shorten it to send.`
                        : isTooShort
                          ? "Enter at least 2 characters."
                          : "Press Enter to send, Shift+Enter for a new line"}
                </span>
                <span
                    className={cn(
                        "font-mono tabular-nums",
                        isTooLong
                            ? "font-semibold text-red-600"
                            : isNearingLimit
                              ? "font-medium text-amber-600"
                              : "text-on-surface-variant/70",
                    )}
                >
                    {trimmedLength} / {maxInputChars}
                </span>
            </div>
        </div>
    );
}
