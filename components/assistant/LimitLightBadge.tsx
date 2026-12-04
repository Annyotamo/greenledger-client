"use client";

import { useEffect, useState } from "react";
import type { AssistantQuotaResponse } from "@/lib/assistant/types";
import { cn } from "@/lib/utils/cn";

interface LimitLightBadgeProps {
    quota?: AssistantQuotaResponse;
    isLoading?: boolean;
    onCooldownExpired?: () => void;
}

export function useCooldownCountdown(
    serverCooldownSeconds: number,
    onCooldownExpired?: () => void,
): number {
    const [secondsLeft, setSecondsLeft] = useState(serverCooldownSeconds);

    useEffect(() => {
        setSecondsLeft(Math.max(0, serverCooldownSeconds));
    }, [serverCooldownSeconds]);

    useEffect(() => {
        if (secondsLeft <= 0) return;

        const timer = window.setInterval(() => {
            setSecondsLeft((prev) => {
                if (prev <= 1) {
                    window.clearInterval(timer);
                    onCooldownExpired?.();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => window.clearInterval(timer);
    }, [secondsLeft > 0, onCooldownExpired]); // eslint-disable-line react-hooks/exhaustive-deps

    return secondsLeft;
}

export function LimitLightBadge({ quota, isLoading, onCooldownExpired }: LimitLightBadgeProps) {
    const cooldownLeft = useCooldownCountdown(
        quota?.cooldown_seconds_remaining ?? 0,
        onCooldownExpired,
    );

    if (isLoading && !quota) {
        return (
            <span className="inline-flex items-center gap-2 rounded-full border border-outline-variant/40 bg-surface-container-low px-2.5 py-1 text-[11px] font-medium text-on-surface-variant">
                <span className="h-2 w-2 animate-pulse rounded-full bg-slate-300" />
                Checking quota...
            </span>
        );
    }

    if (!quota) {
        return null;
    }

    const effectiveLight =
        !quota.enabled || cooldownLeft > 0 || quota.user_daily_messages_remaining <= 0 || quota.tenant_daily_messages_remaining <= 0
            ? "red"
            : quota.limit_light;

    const dotClass =
        effectiveLight === "green"
            ? "bg-[#10b981] shadow-[0_0_0_3px_rgba(16,185,129,0.18)]"
            : effectiveLight === "amber"
              ? "bg-[#f59e0b] shadow-[0_0_0_3px_rgba(245,158,11,0.2)]"
              : "bg-[#ef4444] shadow-[0_0_0_3px_rgba(239,68,68,0.2)]";

    const pillClass =
        effectiveLight === "green"
            ? "border-emerald-200 bg-emerald-50/80 text-emerald-800"
            : effectiveLight === "amber"
              ? "border-amber-200 bg-amber-50/90 text-amber-800"
              : "border-red-200 bg-red-50/90 text-red-800";

    let label: string;
    if (effectiveLight === "green") {
        label = `Ready — ${quota.user_daily_messages_remaining}/${quota.user_daily_messages_limit} daily questions left`;
    } else if (effectiveLight === "amber") {
        label = `Nearing daily limit — ${quota.user_daily_messages_remaining}/${quota.user_daily_messages_limit} left`;
    } else if (!quota.enabled) {
        label = "Assistant unavailable";
    } else if (cooldownLeft > 0) {
        label = `Paused for ${cooldownLeft}s due to off-topic/rate limit`;
    } else {
        label = "Daily quota reached";
    }

    const tooltip = [
        `User daily: ${quota.user_daily_messages_used}/${quota.user_daily_messages_limit} msgs`,
        `Org daily: ${quota.tenant_daily_messages_used}/${quota.tenant_daily_messages_limit} msgs`,
        `Tokens today: ${quota.user_daily_tokens_used.toLocaleString()}/${quota.user_daily_tokens_limit.toLocaleString()}`,
        `Rate cap: ${quota.user_rpm_limit} req/min`,
    ].join(" • ");

    return (
        <span
            title={tooltip}
            className={cn(
                "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                pillClass,
            )}
        >
            <span className={cn("h-2 w-2 shrink-0 rounded-full", dotClass)} />
            <span className="max-w-[230px] truncate">{label}</span>
        </span>
    );
}
