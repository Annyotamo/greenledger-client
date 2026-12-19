"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import {
    LuArrowLeft,
    LuCheck,
    LuCircleCheck,
    LuClock,
    LuEye,
    LuEyeOff,
    LuKeyRound,
    LuLock,
    LuMail,
    LuRefreshCw,
    LuShieldAlert,
    LuShieldCheck,
    LuSmartphone,
    LuTriangleAlert,
} from "react-icons/lu";
import { OtpInput } from "@/components/ui/otp-input";
import {
    forgotPassword,
    requestPasswordResetMfaChallenge,
    resetPassword,
    verifyPasswordResetCode,
    type PasswordResetChallengeMethod,
    type PasswordResetVerifyMethod,
    type ResetPasswordResponse,
} from "@/lib/auth/passwordReset";
import { clearAuthToken } from "@/lib/auth/token";
import { ApiRequestError, getApiErrorCode, getErrorMessage } from "@/lib/utils/error";

type FlowStep = "email" | "verify_email" | "reset" | "success";

type FeedbackTone = "error" | "warning" | "info";
interface FeedbackState {
    tone: FeedbackTone;
    text: string;
}

interface ResetSessionState {
    email: string;
    resetToken: string;
    mfaRequired: boolean;
    mfaMethods: PasswordResetChallengeMethod[];
    activeMfaMethod: PasswordResetChallengeMethod | null;
    recoveryCodesAvailable: boolean;
    expiresAtMs: number;
}

const RESEND_COOLDOWN_SECONDS = 60;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

// ----------------------------------------------------------------------------
// Shared Local UI Helpers (mirrors LoginForm styling)
// ----------------------------------------------------------------------------
function useSecondsRemaining(targetMs: number | null): number {
    const [nowMs, setNowMs] = useState(() => Date.now());

    useEffect(() => {
        if (!targetMs) return;
        const interval = setInterval(() => {
            setNowMs(Date.now());
        }, 1000);
        return () => clearInterval(interval);
    }, [targetMs]);

    return targetMs ? Math.max(0, Math.ceil((targetMs - nowMs) / 1000)) : 0;
}

function formatCountdown(totalSeconds: number): string {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function ButtonSpinner() {
    return (
        <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
        </svg>
    );
}

function FeedbackBanner({ feedback }: { feedback: FeedbackState }) {
    const classes =
        feedback.tone === "warning"
            ? "border-amber-300 bg-amber-50 text-amber-900"
            : feedback.tone === "info"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700";

    return (
        <div
            role="alert"
            className={`flex items-start gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${classes}`}>
            {feedback.tone === "warning" ? (
                <LuTriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            ) : feedback.tone === "info" ? (
                <LuCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
                <LuShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            )}
            <span>{feedback.text}</span>
        </div>
    );
}

function ExpiryBadge({ seconds }: { seconds: number }) {
    const expired = seconds <= 0;
    return (
        <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                expired
                    ? "border-red-200 bg-red-50 text-red-700"
                    : seconds <= 60
                      ? "border-amber-300 bg-amber-50 text-amber-800"
                      : "border-emerald-900/10 bg-emerald-50/70 text-emerald-800"
            }`}>
            <LuClock className="h-3 w-3" />
            {expired ? "Expired" : formatCountdown(seconds)}
        </span>
    );
}

// ----------------------------------------------------------------------------
// Step 1: Enter Email
// ----------------------------------------------------------------------------
function EmailStep({
    initialEmail,
    initialNotice,
    onCodeSent,
}: {
    initialEmail: string;
    initialNotice: FeedbackState | null;
    onCodeSent: (email: string, expiresInSeconds: number) => void;
}) {
    const formId = useId();
    const [email, setEmail] = useState(initialEmail);
    const [feedback, setFeedback] = useState<FeedbackState | null>(initialNotice);
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (isSubmitting) return;
        setFeedback(null);

        const trimmed = email.trim().toLowerCase();
        if (!trimmed || trimmed.length < 3 || !trimmed.includes("@")) {
            setFeedback({ tone: "error", text: "Please enter a valid email address." });
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await forgotPassword({ email: trimmed });
            onCodeSent(trimmed, res.expires_in_seconds || 900);
        } catch (err) {
            setFeedback({
                tone: "error",
                text: getErrorMessage(err, "Unable to send verification code. Please try again."),
            });
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <>
            <header className="mb-8">
                <Link
                    href="/login"
                    className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 transition hover:text-emerald-950">
                    <LuArrowLeft className="h-3.5 w-3.5" />
                    Back to Sign in
                </Link>

                <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-900/10 bg-emerald-50 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-emerald-800">
                    <LuShieldCheck className="h-3 w-3" />
                    Account Recovery
                </p>
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-emerald-950 font-display">
                    Forgot your password?
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 font-sans">
                    Enter your registered email address and we&apos;ll send you a 6-digit verification code to reset
                    your password.
                </p>
            </header>

            <form className="grid gap-5" onSubmit={handleSubmit} aria-labelledby={`${formId}-title`}>
                <span id={`${formId}-title`} className="sr-only">
                    Forgot password form
                </span>

                <div className="grid gap-2">
                    <label htmlFor={`${formId}-email`} className="text-xs font-semibold text-emerald-950 font-sans">
                        Email address
                    </label>
                    <div className="relative">
                        <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-900/40">
                            <LuMail className="h-4 w-4" />
                        </div>
                        <input
                            id={`${formId}-email`}
                            type="email"
                            name="email"
                            value={email}
                            onChange={(e) => {
                                setEmail(e.target.value);
                                setFeedback(null);
                            }}
                            autoComplete="email"
                            autoFocus
                            placeholder="name@company.com"
                            disabled={isSubmitting}
                            className="h-12 w-full rounded-2xl border border-emerald-900/12 bg-white/90 pl-10 pr-4 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500/50 focus:ring-4 focus:ring-emerald-100 disabled:opacity-60"
                        />
                    </div>
                </div>

                {feedback && <FeedbackBanner feedback={feedback} />}

                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-md shadow-emerald-900/20 transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200/60 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer">
                    {isSubmitting ? (
                        <span className="inline-flex items-center gap-2">
                            <ButtonSpinner />
                            Sending code…
                        </span>
                    ) : (
                        "Send verification code"
                    )}
                </button>
            </form>
        </>
    );
}

// ----------------------------------------------------------------------------
// Step 2: Verify 6-digit Email Code
// ----------------------------------------------------------------------------
function VerifyEmailStep({
    email,
    initialExpiresAtMs,
    onVerified,
    onChangeEmail,
}: {
    email: string;
    initialExpiresAtMs: number;
    onVerified: (session: ResetSessionState) => void;
    onChangeEmail: (notice?: FeedbackState) => void;
}) {
    const [otpCode, setOtpCode] = useState("");
    const [expiresAtMs, setExpiresAtMs] = useState(initialExpiresAtMs);
    const [resendTargetMs, setResendTargetMs] = useState(() => Date.now() + RESEND_COOLDOWN_SECONDS * 1000);
    const [isVerifying, setIsVerifying] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [isExpired, setIsExpired] = useState(false);
    const [feedback, setFeedback] = useState<FeedbackState | null>({
        tone: "info",
        text: `If an account exists for ${email}, we sent a 6-digit code. It expires in 15 minutes.`,
    });

    const expiryRemaining = useSecondsRemaining(expiresAtMs);
    const resendCooldown = useSecondsRemaining(resendTargetMs);

    const isSessionExpired = isExpired || expiryRemaining <= 0;
    const isBusy = isVerifying || isResending;

    async function submitCode(rawCode: string) {
        const normalized = rawCode.trim();
        if (normalized.length < 6 || isBusy || isSessionExpired) return;

        setIsVerifying(true);
        setFeedback(null);

        try {
            const res = await verifyPasswordResetCode({
                email,
                code: normalized,
            });

            const mfaMethods: PasswordResetChallengeMethod[] =
                res.mfa_required && Array.isArray(res.mfa_methods) && res.mfa_methods.length > 0
                    ? res.mfa_methods
                    : [];

            onVerified({
                email,
                resetToken: res.reset_token,
                mfaRequired: Boolean(res.mfa_required),
                mfaMethods,
                activeMfaMethod: res.mfa_required ? (res.active_mfa_method ?? mfaMethods[0] ?? null) : null,
                recoveryCodesAvailable: Boolean(res.recovery_codes_available),
                expiresAtMs: Date.now() + (res.expires_in_seconds || 600) * 1000,
            });
        } catch (err) {
            const code = getApiErrorCode(err);
            const msg = getErrorMessage(err, "Invalid verification code. Please try again.");

            if (code === "AUTH_PASSWORD_RESET_EXPIRED") {
                setIsExpired(true);
                setOtpCode("");
                setFeedback({
                    tone: "error",
                    text: msg || "Your verification code has expired or reached the maximum attempts. Please request a new code.",
                });
                return;
            }

            if (code === "AUTH_INVALID_PASSWORD_RESET_CODE") {
                setOtpCode("");
                setFeedback({
                    tone: "error",
                    text: msg || "Invalid verification code. Please check the 6-digit code and try again.",
                });
                return;
            }

            setFeedback({ tone: "error", text: msg });
        } finally {
            setIsVerifying(false);
        }
    }

    async function handleResend() {
        if (resendCooldown > 0 || isBusy) return;
        setIsResending(true);
        setFeedback(null);

        try {
            const res = await forgotPassword({ email });
            setExpiresAtMs(Date.now() + (res.expires_in_seconds || 900) * 1000);
            setResendTargetMs(Date.now() + RESEND_COOLDOWN_SECONDS * 1000);
            setIsExpired(false);
            setOtpCode("");
            setFeedback({
                tone: "info",
                text: `A new 6-digit code has been sent to ${email} if an active account exists.`,
            });
        } catch (err) {
            setFeedback({
                tone: "error",
                text: getErrorMessage(err, "Failed to resend verification code. Please try again."),
            });
        } finally {
            setIsResending(false);
        }
    }

    return (
        <>
            <header className="mb-6">
                <button
                    type="button"
                    onClick={() => onChangeEmail()}
                    className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 transition hover:text-emerald-950 cursor-pointer">
                    <LuArrowLeft className="h-3.5 w-3.5" />
                    Change email address
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-900/10 bg-emerald-50 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-emerald-800">
                        <LuMail className="h-3 w-3" />
                        Verify Email
                    </p>
                    <ExpiryBadge seconds={expiryRemaining} />
                </div>

                <h2 className="mt-3 text-2xl font-bold tracking-tight text-emerald-950 font-display">
                    Check your inbox
                </h2>
                <p className="mt-1 text-sm text-slate-600 font-sans">
                    Enter the 6-digit verification code sent to{" "}
                    <strong className="font-medium text-slate-900">{email}</strong>.
                </p>
            </header>

            <div className="grid gap-5">
                <OtpInput
                    value={otpCode}
                    onChange={(next) => {
                        setOtpCode(next);
                        if (feedback?.tone === "error") setFeedback(null);
                    }}
                    onComplete={(completeCode) => submitCode(completeCode)}
                    disabled={isBusy || isSessionExpired}
                    autoFocus
                    variant="emerald"
                />

                <button
                    type="button"
                    onClick={() => submitCode(otpCode)}
                    disabled={otpCode.length < 6 || isBusy || isSessionExpired}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-md shadow-emerald-900/20 transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200/60 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer">
                    {isVerifying ? (
                        <span className="inline-flex items-center gap-2">
                            <ButtonSpinner />
                            Verifying code…
                        </span>
                    ) : (
                        "Verify code"
                    )}
                </button>

                {feedback && <FeedbackBanner feedback={feedback} />}

                {isSessionExpired && (
                    <button
                        type="button"
                        onClick={handleResend}
                        disabled={isBusy || resendCooldown > 0}
                        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-900/15 bg-white text-xs font-semibold text-emerald-900 transition hover:bg-emerald-50 disabled:opacity-60 cursor-pointer">
                        <LuRefreshCw className={`h-3.5 w-3.5 ${isResending ? "animate-spin" : ""}`} />
                        {resendCooldown > 0 ? `Request new code in ${resendCooldown}s` : "Request a new code"}
                    </button>
                )}

                <div className="flex flex-col items-center gap-2 pt-1 text-xs font-sans text-slate-600">
                    {resendCooldown > 0 ? (
                        <span className="text-slate-500">
                            Resend code in{" "}
                            <strong className="font-mono font-semibold text-slate-700">{resendCooldown}s</strong>
                        </span>
                    ) : (
                        <button
                            type="button"
                            onClick={handleResend}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 transition hover:text-emerald-900 underline underline-offset-4 cursor-pointer disabled:opacity-60">
                            <LuRefreshCw className={`h-3.5 w-3.5 ${isResending ? "animate-spin" : ""}`} />
                            {isResending ? "Resending…" : "Resend 6-digit code"}
                        </button>
                    )}
                </div>
            </div>
        </>
    );
}

// ----------------------------------------------------------------------------
// Step 3: Set New Password (+ MFA Challenge when required)
// ----------------------------------------------------------------------------
function ResetStep({
    session,
    onSuccess,
    onRestart,
}: {
    session: ResetSessionState;
    onSuccess: (response: ResetPasswordResponse) => void;
    onRestart: (notice: FeedbackState) => void;
}) {
    const formId = useId();
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [availableMethods, setAvailableMethods] = useState<PasswordResetChallengeMethod[]>(session.mfaMethods);
    const [activeMethod, setActiveMethod] = useState<PasswordResetChallengeMethod | null>(session.activeMfaMethod);
    const [submitMethod, setSubmitMethod] = useState<PasswordResetVerifyMethod | null>(session.activeMfaMethod);

    const [mfaCode, setMfaCode] = useState("");
    const [recoveryCode, setRecoveryCode] = useState("");
    const [resendTargetMs, setResendTargetMs] = useState<number | null>(() =>
        session.mfaRequired && session.activeMfaMethod === "email_otp"
            ? Date.now() + RESEND_COOLDOWN_SECONDS * 1000
            : null,
    );

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSwitching, setIsSwitching] = useState(false);
    const [isLockedOut, setIsLockedOut] = useState(false);
    const [mfaEmailExpired, setMfaEmailExpired] = useState(false);

    const [fieldError, setFieldError] = useState<{
        newPassword?: string;
        confirmPassword?: string;
        mfaCode?: string;
    }>({});
    const [feedback, setFeedback] = useState<FeedbackState | null>(() =>
        session.mfaRequired && session.activeMfaMethod === "email_otp"
            ? {
                  tone: "info",
                  text: `We sent a new 6-digit security code to ${session.email}. Do not reuse the first email code.`,
              }
            : null,
    );

    const expiryRemaining = useSecondsRemaining(session.expiresAtMs);
    const resendCooldown = useSecondsRemaining(resendTargetMs);

    const hasTotp = availableMethods.includes("totp");
    const hasEmailOtp = availableMethods.includes("email_otp");
    const isTokenExpired = expiryRemaining <= 0;
    const isBusy = isSubmitting || isSwitching;

    async function handleSwitchMethod(targetMethod: PasswordResetChallengeMethod) {
        if (isBusy || isLockedOut || isTokenExpired) return;
        setIsSwitching(true);
        setFeedback(null);
        setFieldError((prev) => ({ ...prev, mfaCode: undefined }));

        try {
            const res = await requestPasswordResetMfaChallenge({
                reset_token: session.resetToken,
                method: targetMethod,
            });
            if (Array.isArray(res.mfa_methods) && res.mfa_methods.length > 0) {
                setAvailableMethods(res.mfa_methods);
            }
            const nextMethod = res.active_mfa_method ?? targetMethod;
            setActiveMethod(nextMethod);
            setSubmitMethod(nextMethod);
            setMfaCode("");
            setRecoveryCode("");
            setMfaEmailExpired(false);

            if (nextMethod === "email_otp") {
                setResendTargetMs(Date.now() + RESEND_COOLDOWN_SECONDS * 1000);
                setFeedback({
                    tone: "info",
                    text: `A new 6-digit security code has been sent to ${session.email}. Do not reuse the previous code.`,
                });
            } else {
                setFeedback({
                    tone: "info",
                    text: res.message || "Switched verification method to authenticator app.",
                });
            }
        } catch (err) {
            const code = getApiErrorCode(err);
            const msg = getErrorMessage(err, "Unable to switch verification method. Please try again.");
            if (code === "AUTH_PASSWORD_RESET_TOKEN_INVALID" || code === "AUTH_PASSWORD_RESET_EXPIRED") {
                onRestart({ tone: "error", text: msg || "Your reset session has expired. Please start again." });
                return;
            }
            setFeedback({ tone: "error", text: msg });
        } finally {
            setIsSwitching(false);
        }
    }

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (isBusy || isLockedOut || isTokenExpired) return;

        setFeedback(null);
        setFieldError({});

        const nextFieldErrors: typeof fieldError = {};
        if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH) {
            nextFieldErrors.newPassword = `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`;
        }
        if (confirmPassword !== newPassword) {
            nextFieldErrors.confirmPassword = "Passwords do not match.";
        }

        const effectiveMethod = session.mfaRequired ? (submitMethod ?? activeMethod) : null;
        const activeCode = effectiveMethod === "recovery_code" ? recoveryCode.trim() : mfaCode.trim();

        if (session.mfaRequired && !activeCode) {
            nextFieldErrors.mfaCode = "Please enter your verification code.";
        }

        if (Object.keys(nextFieldErrors).length > 0) {
            setFieldError(nextFieldErrors);
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await resetPassword({
                reset_token: session.resetToken,
                new_password: newPassword,
                confirm_password: confirmPassword,
                ...(session.mfaRequired
                    ? {
                          mfa_code: activeCode,
                          ...(effectiveMethod ? { mfa_method: effectiveMethod } : {}),
                      }
                    : {}),
            });

            // All active sessions are revoked server-side; clear local auth tokens immediately.
            clearAuthToken();
            onSuccess(res);
        } catch (err) {
            const code = getApiErrorCode(err);
            const detail = err instanceof ApiRequestError ? err.detail : null;
            const msg = getErrorMessage(err, "Failed to reset password. Please try again.");

            switch (code) {
                case "AUTH_PASSWORD_RESET_TOKEN_INVALID":
                    onRestart({
                        tone: "error",
                        text: msg || "Your password reset session is no longer valid. Please start over.",
                    });
                    return;

                case "AUTH_PASSWORD_RESET_EXPIRED":
                    if (session.mfaRequired && effectiveMethod === "email_otp") {
                        setMfaEmailExpired(true);
                        setMfaCode("");
                        setFeedback({
                            tone: "error",
                            text: msg || "Your MFA email code has expired. Request a new code below or restart.",
                        });
                    } else {
                        onRestart({
                            tone: "error",
                            text: msg || "Your password reset session has expired. Please start over.",
                        });
                    }
                    return;

                case "AUTH_MFA_LOCKED":
                    setIsLockedOut(true);
                    setMfaCode("");
                    setRecoveryCode("");
                    setFeedback({
                        tone: "error",
                        text: detail || msg || "Too many failed verification attempts. Please try again later.",
                    });
                    return;

                case "AUTH_PASSWORD_MISMATCH":
                    setFieldError({ confirmPassword: msg || "Passwords do not match." });
                    return;

                case "AUTH_PASSWORD_REUSE_NOT_ALLOWED":
                    setFieldError({
                        newPassword: msg || "Please choose a different password from your current one.",
                    });
                    return;

                case "AUTH_MFA_CODE_REQUIRED":
                    setFieldError({ mfaCode: msg || "Verification code is required." });
                    return;

                case "AUTH_TOTP_CODE_ALREADY_USED":
                    setMfaCode("");
                    setFeedback({
                        tone: "warning",
                        text: "Wait for the next 30-second code in your authenticator app and try again.",
                    });
                    return;

                case "AUTH_INVALID_CREDENTIALS":
                    setMfaCode("");
                    setRecoveryCode("");
                    setFieldError({ mfaCode: msg || "Incorrect verification code. Please try again." });
                    return;

                case "AUTH_INVALID_MFA_METHOD": {
                    const fallbackMethod = availableMethods[0] ?? null;
                    if (fallbackMethod) {
                        setActiveMethod(fallbackMethod);
                        setSubmitMethod(fallbackMethod);
                    }
                    setFeedback({
                        tone: "error",
                        text: msg || "That verification method is not available. Please try another method.",
                    });
                    return;
                }

                default:
                    setFeedback({ tone: "error", text: msg });
                    return;
            }
        } finally {
            setIsSubmitting(false);
        }
    }

    const inputBase =
        "h-12 w-full rounded-2xl border bg-white/90 pl-10 pr-12 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:ring-4 disabled:opacity-60";

    return (
        <>
            <header className="mb-6">
                <button
                    type="button"
                    onClick={() => onRestart({ tone: "info", text: "Enter your email to start a new password reset." })}
                    className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 transition hover:text-emerald-950 cursor-pointer">
                    <LuArrowLeft className="h-3.5 w-3.5" />
                    Start over
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-900/10 bg-emerald-50 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-emerald-800">
                        <LuLock className="h-3 w-3" />
                        Set New Password
                    </p>
                    <ExpiryBadge seconds={expiryRemaining} />
                </div>

                <h2 className="mt-3 text-2xl font-bold tracking-tight text-emerald-950 font-display">
                    Create a new password
                </h2>
                <p className="mt-1 text-sm text-slate-600 font-sans">
                    Choose a strong password of at least {MIN_PASSWORD_LENGTH} characters for{" "}
                    <strong className="font-medium text-slate-900">{session.email}</strong>.
                </p>
            </header>

            <form className="grid gap-4" onSubmit={handleSubmit} aria-labelledby={`${formId}-title`}>
                <span id={`${formId}-title`} className="sr-only">
                    Reset password form
                </span>

                {/* New Password */}
                <div className="grid gap-1.5">
                    <label htmlFor={`${formId}-new-password`} className="text-xs font-semibold text-emerald-950 font-sans">
                        New password
                    </label>
                    <div className="relative">
                        <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-900/40">
                            <LuLock className="h-4 w-4" />
                        </div>
                        <input
                            id={`${formId}-new-password`}
                            type={showNewPassword ? "text" : "password"}
                            value={newPassword}
                            onChange={(e) => {
                                setNewPassword(e.target.value);
                                setFieldError((prev) => ({ ...prev, newPassword: undefined }));
                            }}
                            autoComplete="new-password"
                            placeholder="Minimum 8 characters"
                            disabled={isBusy || isLockedOut || isTokenExpired}
                            className={`${inputBase} ${
                                fieldError.newPassword
                                    ? "border-red-300 focus:border-red-500 focus:ring-red-100"
                                    : "border-emerald-900/12 focus:border-emerald-500/50 focus:ring-emerald-100"
                            }`}
                        />
                        <button
                            type="button"
                            onClick={() => setShowNewPassword((v) => !v)}
                            disabled={isBusy || isLockedOut || isTokenExpired}
                            aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                            className="absolute right-2 top-1/2 inline-flex h-9 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-emerald-900/50 transition hover:bg-emerald-50 hover:text-emerald-950 cursor-pointer">
                            {showNewPassword ? <LuEyeOff className="h-4 w-4" /> : <LuEye className="h-4 w-4" />}
                        </button>
                    </div>
                    {fieldError.newPassword && (
                        <p className="text-xs font-semibold text-red-600">{fieldError.newPassword}</p>
                    )}
                </div>

                {/* Confirm Password */}
                <div className="grid gap-1.5">
                    <label
                        htmlFor={`${formId}-confirm-password`}
                        className="text-xs font-semibold text-emerald-950 font-sans">
                        Confirm new password
                    </label>
                    <div className="relative">
                        <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-900/40">
                            <LuLock className="h-4 w-4" />
                        </div>
                        <input
                            id={`${formId}-confirm-password`}
                            type={showConfirmPassword ? "text" : "password"}
                            value={confirmPassword}
                            onChange={(e) => {
                                setConfirmPassword(e.target.value);
                                setFieldError((prev) => ({ ...prev, confirmPassword: undefined }));
                            }}
                            autoComplete="new-password"
                            placeholder="Re-enter your new password"
                            disabled={isBusy || isLockedOut || isTokenExpired}
                            className={`${inputBase} ${
                                fieldError.confirmPassword
                                    ? "border-red-300 focus:border-red-500 focus:ring-red-100"
                                    : "border-emerald-900/12 focus:border-emerald-500/50 focus:ring-emerald-100"
                            }`}
                        />
                        <button
                            type="button"
                            onClick={() => setShowConfirmPassword((v) => !v)}
                            disabled={isBusy || isLockedOut || isTokenExpired}
                            aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                            className="absolute right-2 top-1/2 inline-flex h-9 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-emerald-900/50 transition hover:bg-emerald-50 hover:text-emerald-950 cursor-pointer">
                            {showConfirmPassword ? <LuEyeOff className="h-4 w-4" /> : <LuEye className="h-4 w-4" />}
                        </button>
                    </div>
                    {fieldError.confirmPassword && (
                        <p className="text-xs font-semibold text-red-600">{fieldError.confirmPassword}</p>
                    )}
                </div>

                {/* MFA Section (when account has MFA enabled) */}
                {session.mfaRequired && (
                    <div className="mt-1 grid gap-3 rounded-2xl border border-emerald-900/10 bg-emerald-50/40 p-4">
                        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-950">
                            {submitMethod === "recovery_code" ? (
                                <>
                                    <LuKeyRound className="h-4 w-4 text-emerald-700" />
                                    <span>Enter a backup recovery code</span>
                                </>
                            ) : submitMethod === "email_otp" ? (
                                <>
                                    <LuMail className="h-4 w-4 text-emerald-700" />
                                    <span>Enter the new 6-digit security code sent to {session.email}</span>
                                </>
                            ) : (
                                <>
                                    <LuSmartphone className="h-4 w-4 text-emerald-700" />
                                    <span>Enter the 6-digit code from your authenticator app</span>
                                </>
                            )}
                        </div>

                        {submitMethod === "recovery_code" ? (
                            <input
                                id={`${formId}-recovery-code`}
                                type="text"
                                value={recoveryCode}
                                onChange={(e) => {
                                    setRecoveryCode(e.target.value.toUpperCase());
                                    setFieldError((prev) => ({ ...prev, mfaCode: undefined }));
                                }}
                                placeholder="ABCD-EFGH-JKLM"
                                autoComplete="off"
                                spellCheck={false}
                                disabled={isBusy || isLockedOut || isTokenExpired}
                                className="h-12 w-full rounded-2xl border border-emerald-900/15 bg-white/90 px-4 text-center font-mono text-base font-bold tracking-widest text-slate-900 shadow-sm outline-none transition placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100 disabled:opacity-60"
                            />
                        ) : (
                            <OtpInput
                                key={submitMethod ?? "otp"}
                                value={mfaCode}
                                onChange={(next) => {
                                    setMfaCode(next);
                                    setFieldError((prev) => ({ ...prev, mfaCode: undefined }));
                                }}
                                disabled={isBusy || isLockedOut || isTokenExpired}
                                variant="emerald"
                            />
                        )}

                        {fieldError.mfaCode && (
                            <p className="text-xs font-semibold text-red-600">{fieldError.mfaCode}</p>
                        )}

                        {/* MFA Switching & Resend Controls */}
                        <div className="flex flex-col items-center gap-2 pt-1 text-xs font-sans text-slate-600">
                            {submitMethod === "email_otp" && (
                                <>
                                    {resendCooldown > 0 && !mfaEmailExpired ? (
                                        <span className="text-slate-500">
                                            Resend MFA code in{" "}
                                            <strong className="font-mono font-semibold text-slate-700">
                                                {resendCooldown}s
                                            </strong>
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => handleSwitchMethod("email_otp")}
                                            disabled={isBusy || isLockedOut || isTokenExpired}
                                            className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 transition hover:text-emerald-900 underline underline-offset-4 cursor-pointer disabled:opacity-60">
                                            <LuRefreshCw className={`h-3.5 w-3.5 ${isSwitching ? "animate-spin" : ""}`} />
                                            {isSwitching ? "Sending code…" : "Resend MFA code"}
                                        </button>
                                    )}

                                    {hasTotp && (
                                        <button
                                            type="button"
                                            onClick={() => handleSwitchMethod("totp")}
                                            disabled={isBusy || isLockedOut || isTokenExpired}
                                            className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 transition hover:text-emerald-900 underline underline-offset-4 cursor-pointer disabled:opacity-60">
                                            <LuSmartphone className="h-3.5 w-3.5" />
                                            Use authenticator app instead
                                        </button>
                                    )}
                                </>
                            )}

                            {submitMethod === "totp" && (
                                <>
                                    {hasEmailOtp && (
                                        <button
                                            type="button"
                                            onClick={() => handleSwitchMethod("email_otp")}
                                            disabled={isBusy || isLockedOut || isTokenExpired}
                                            className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 transition hover:text-emerald-900 underline underline-offset-4 cursor-pointer disabled:opacity-60">
                                            <LuMail className="h-3.5 w-3.5" />
                                            Verify with Email OTP instead
                                        </button>
                                    )}
                                    {session.recoveryCodesAvailable && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFeedback(null);
                                                setFieldError((prev) => ({ ...prev, mfaCode: undefined }));
                                                setMfaCode("");
                                                setSubmitMethod("recovery_code");
                                            }}
                                            disabled={isBusy || isLockedOut || isTokenExpired}
                                            className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition hover:text-emerald-900 underline underline-offset-4 cursor-pointer disabled:opacity-60">
                                            <LuKeyRound className="h-3.5 w-3.5" />
                                            Use a backup recovery code
                                        </button>
                                    )}
                                </>
                            )}

                            {submitMethod === "recovery_code" && (
                                <>
                                    {hasTotp && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFeedback(null);
                                                setFieldError((prev) => ({ ...prev, mfaCode: undefined }));
                                                setRecoveryCode("");
                                                setSubmitMethod("totp");
                                            }}
                                            disabled={isBusy || isLockedOut || isTokenExpired}
                                            className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 transition hover:text-emerald-900 underline underline-offset-4 cursor-pointer disabled:opacity-60">
                                            <LuSmartphone className="h-3.5 w-3.5" />
                                            Back to authenticator app
                                        </button>
                                    )}
                                    {hasEmailOtp && (
                                        <button
                                            type="button"
                                            onClick={() => handleSwitchMethod("email_otp")}
                                            disabled={isBusy || isLockedOut || isTokenExpired}
                                            className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition hover:text-emerald-900 underline underline-offset-4 cursor-pointer disabled:opacity-60">
                                            <LuMail className="h-3.5 w-3.5" />
                                            Verify with Email OTP instead
                                        </button>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                )}

                {feedback && <FeedbackBanner feedback={feedback} />}

                {isTokenExpired && (
                    <button
                        type="button"
                        onClick={() =>
                            onRestart({
                                tone: "error",
                                text: "Your password reset session expired. Please request a new verification code.",
                            })
                        }
                        className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-emerald-900/15 bg-white text-xs font-semibold text-emerald-900 transition hover:bg-emerald-50 cursor-pointer">
                        Restart password reset
                    </button>
                )}

                {isLockedOut && (
                    <button
                        type="button"
                        onClick={() =>
                            onRestart({
                                tone: "error",
                                text: "Please wait before starting a new password reset attempt.",
                            })
                        }
                        className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-emerald-900/15 bg-white text-xs font-semibold text-emerald-900 transition hover:bg-emerald-50 cursor-pointer">
                        Return to start
                    </button>
                )}

                <button
                    type="submit"
                    disabled={isBusy || isLockedOut || isTokenExpired}
                    className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-md shadow-emerald-900/20 transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200/60 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer">
                    {isSubmitting ? (
                        <span className="inline-flex items-center gap-2">
                            <ButtonSpinner />
                            Resetting password…
                        </span>
                    ) : (
                        "Reset password"
                    )}
                </button>
            </form>
        </>
    );
}

// ----------------------------------------------------------------------------
// Step 4: Success Confirmation
// ----------------------------------------------------------------------------
function SuccessStep({ result }: { result: ResetPasswordResponse }) {
    return (
        <div className="flex flex-col items-center py-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600 shadow-sm">
                <LuCircleCheck className="h-9 w-9" />
            </div>

            <h2 className="mt-6 text-2xl font-bold tracking-tight text-emerald-950 font-display">
                Password updated
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-600 font-sans">
                {result.message || "Your password has been reset successfully. Please sign in with your new password."}
            </p>

            {result.sessions_revoked > 0 && (
                <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-900/10 bg-emerald-50/70 px-3.5 py-1 text-xs font-medium text-emerald-800">
                    <LuShieldCheck className="h-3.5 w-3.5" />
                    {result.sessions_revoked} active session{result.sessions_revoked === 1 ? "" : "s"} signed out for security
                </p>
            )}

            <Link
                href="/login"
                className="mt-8 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-md shadow-emerald-900/20 transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200/60">
                Continue to Sign in
            </Link>
        </div>
    );
}

// ----------------------------------------------------------------------------
// Main Exported State Machine Component
// ----------------------------------------------------------------------------
export default function ForgotPasswordForm({ initialEmail = "" }: { initialEmail?: string }) {
    const [step, setStep] = useState<FlowStep>("email");
    const [email, setEmail] = useState(initialEmail.trim().toLowerCase());
    const [emailExpiresAtMs, setEmailExpiresAtMs] = useState(0);
    const [emailNotice, setEmailNotice] = useState<FeedbackState | null>(null);
    const [resetSession, setResetSession] = useState<ResetSessionState | null>(null);
    const [resetResult, setResetResult] = useState<ResetPasswordResponse | null>(null);

    function handleRestart(notice?: FeedbackState) {
        setResetSession(null);
        setEmailNotice(notice ?? null);
        setStep("email");
    }

    return (
        <div className="animate-fade-up">
            {step === "email" && (
                <EmailStep
                    key={emailNotice?.text ?? "email"}
                    initialEmail={email}
                    initialNotice={emailNotice}
                    onCodeSent={(normalizedEmail, expiresInSeconds) => {
                        setEmail(normalizedEmail);
                        setEmailNotice(null);
                        setEmailExpiresAtMs(Date.now() + expiresInSeconds * 1000);
                        setStep("verify_email");
                    }}
                />
            )}

            {step === "verify_email" && (
                <VerifyEmailStep
                    email={email}
                    initialExpiresAtMs={emailExpiresAtMs}
                    onVerified={(session) => {
                        setResetSession(session);
                        setStep("reset");
                    }}
                    onChangeEmail={handleRestart}
                />
            )}

            {step === "reset" && resetSession && (
                <ResetStep
                    session={resetSession}
                    onSuccess={(result) => {
                        // Clear sensitive in-memory reset_token immediately.
                        setResetSession(null);
                        setResetResult(result);
                        setStep("success");
                    }}
                    onRestart={handleRestart}
                />
            )}

            {step === "success" && resetResult && <SuccessStep result={resetResult} />}

            <p className="mt-8 text-center text-xs text-slate-500 font-sans">
                Remember your password?{" "}
                <Link href="/login" className="font-semibold text-emerald-800 hover:text-emerald-950 hover:underline">
                    Sign in
                </Link>
            </p>
        </div>
    );
}
