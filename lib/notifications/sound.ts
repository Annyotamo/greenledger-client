"use client";

import type { NotificationSeverity } from "./types";

let sharedAudioContext: AudioContext | null = null;
let lastPlayedAt = 0;
let isUnlockRegistered = false;

const MIN_CHIME_INTERVAL_MS = 600;

function getAudioContext(): AudioContext | null {
    if (typeof window === "undefined") return null;

    const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioCtx) return null;

    if (!sharedAudioContext || sharedAudioContext.state === "closed") {
        sharedAudioContext = new AudioCtx();
    }

    return sharedAudioContext;
}

/**
 * Registers one-time passive user gesture listeners to unlock Web Audio playback
 * so subsequent real-time SSE notifications can play sound reliably.
 */
export function initNotificationAudioUnlock(): () => void {
    if (typeof window === "undefined" || isUnlockRegistered) {
        return () => {};
    }

    isUnlockRegistered = true;

    const unlock = () => {
        const ctx = getAudioContext();
        if (ctx && ctx.state === "suspended") {
            ctx.resume().catch(() => {});
        }
        cleanup();
    };

    const cleanup = () => {
        window.removeEventListener("pointerdown", unlock);
        window.removeEventListener("keydown", unlock);
        isUnlockRegistered = false;
    };

    window.addEventListener("pointerdown", unlock, { passive: true, once: true });
    window.addEventListener("keydown", unlock, { passive: true, once: true });

    return cleanup;
}

function scheduleBellPartial(
    ctx: AudioContext,
    frequency: number,
    startTime: number,
    duration: number,
    peakGain: number,
) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
}

/**
 * Plays a gentle two-note harmonic bell chime for incoming real-time notifications.
 * Respects a cooldown interval so batched/replayed notifications never overlap harshly.
 */
export function playNotificationBellSound(severity: NotificationSeverity = "info"): void {
    if (typeof window === "undefined") return;

    const nowMs = Date.now();
    if (nowMs - lastPlayedAt < MIN_CHIME_INTERVAL_MS) {
        return;
    }

    const ctx = getAudioContext();
    if (!ctx) return;

    const triggerChime = () => {
        lastPlayedAt = Date.now();
        const t = ctx.currentTime + 0.01;
        const isUrgent = severity === "critical" || severity === "action_required";

        if (isUrgent) {
            // Crisp ascending alert bell (C6 -> G6 with soft harmonic overtone)
            scheduleBellPartial(ctx, 1046.5, t, 0.45, 0.11);
            scheduleBellPartial(ctx, 2093.0, t, 0.3, 0.035);
            scheduleBellPartial(ctx, 1567.98, t + 0.11, 0.55, 0.12);
            scheduleBellPartial(ctx, 3135.96, t + 0.11, 0.35, 0.03);
        } else {
            // Subtle executive chime (A5 -> E6 with soft harmonic overtone)
            scheduleBellPartial(ctx, 880.0, t, 0.42, 0.09);
            scheduleBellPartial(ctx, 1760.0, t, 0.28, 0.025);
            scheduleBellPartial(ctx, 1318.51, t + 0.1, 0.52, 0.095);
            scheduleBellPartial(ctx, 2637.02, t + 0.1, 0.32, 0.02);
        }
    };

    if (ctx.state === "suspended") {
        ctx.resume()
            .then(triggerChime)
            .catch(() => {
                // Browser blocked autoplay before user interaction; fail silently.
            });
        return;
    }

    try {
        triggerChime();
    } catch {
        // Ignore audio scheduling errors safely.
    }
}
