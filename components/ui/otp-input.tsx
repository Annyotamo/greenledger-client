"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils/cn";

interface OtpInputProps {
    value: string;
    onChange: (value: string) => void;
    onComplete?: (code: string) => void;
    length?: number;
    disabled?: boolean;
    autoFocus?: boolean;
    variant?: "emerald" | "clarity";
    className?: string;
}

export function OtpInput({
    value,
    onChange,
    onComplete,
    length = 6,
    disabled = false,
    autoFocus = false,
    variant = "clarity",
    className,
}: OtpInputProps) {
    const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
    const digits = Array.from({ length }, (_, idx) => value[idx] ?? "");

    useEffect(() => {
        if (autoFocus) {
            inputRefs.current[0]?.focus();
        }
    }, [autoFocus]);

    const handleDigitChange = (index: number, raw: string) => {
        const clean = raw.replace(/\D/g, "");
        if (!clean) {
            const next = [...digits];
            next[index] = "";
            onChange(next.join(""));
            return;
        }

        const digit = clean.slice(-1);
        const next = [...digits];
        next[index] = digit;
        const joined = next.join("");
        onChange(joined);

        if (index < length - 1) {
            inputRefs.current[index + 1]?.focus();
        }

        if (next.every((d) => d.length === 1) && joined.length === length) {
            onComplete?.(joined);
        }
    };

    const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Backspace" && !digits[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
        } else if (e.key === "ArrowLeft" && index > 0) {
            e.preventDefault();
            inputRefs.current[index - 1]?.focus();
        } else if (e.key === "ArrowRight" && index < length - 1) {
            e.preventDefault();
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handlePaste = (e: React.ClipboardEvent) => {
        e.preventDefault();
        const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
        if (!pasted) return;

        onChange(pasted);
        const focusIndex = Math.min(pasted.length, length - 1);
        inputRefs.current[focusIndex]?.focus();

        if (pasted.length === length) {
            onComplete?.(pasted);
        }
    };

    const boxClass =
        variant === "emerald"
            ? "h-14 w-12 sm:w-14 text-center font-mono text-2xl font-bold text-slate-900 rounded-xl border border-emerald-900/15 bg-white/90 shadow-sm outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100 disabled:opacity-60"
            : "h-12 w-10 sm:h-12 sm:w-11 text-center font-mono text-xl font-bold text-on-surface rounded-lg border border-outline-variant bg-surface-container-lowest shadow-2xs outline-none transition focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50";

    return (
        <div
            className={cn("flex items-center justify-between gap-2 sm:gap-2.5", className)}
            onPaste={handlePaste}>
            {digits.map((digit, idx) => (
                <input
                    key={idx}
                    ref={(el) => {
                        inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]*"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    disabled={disabled}
                    aria-label={`Digit ${idx + 1}`}
                    className={boxClass}
                />
            ))}
        </div>
    );
}
