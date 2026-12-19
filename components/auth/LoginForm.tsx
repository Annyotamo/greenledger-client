"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
import {
    LuArrowLeft,
    LuCheck,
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
    loginUser,
    requestMfaChallenge,
    resendMfa,
    verifyMfa,
    type MfaMethod,
    type MfaVerifyMethod,
} from "@/lib/auth/api";
import { setAuthToken } from "@/lib/auth/token";
import { getApiErrorCode, getErrorMessage } from "@/lib/utils/error";

interface MfaChallengeState {
    sessionIdentifier: string;
    email: string;
    availableMethods: MfaMethod[];
    activeMethod: MfaMethod;
    recoveryAvailable: boolean;
}

// ----------------------------------------------------------------------------
// Step 1: Credentials Form
// ----------------------------------------------------------------------------
function CredentialsStep({
    initialNotice,
    onSuccess,
    onRequireMfa,
}: {
    initialNotice: string | null;
    onSuccess: () => void;
    onRequireMfa: (challenge: MfaChallengeState) => void;
}) {
    const formId = useId();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState<string | null>(initialNotice);
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(null);
        const trimmed = email.trim();
        if (!trimmed || !password) {
            setError("Please enter your email and password.");
            return;
        }

        setIsSubmitting(true);
        try {
            const data = await loginUser({ email: trimmed, password });

            // If MFA is required on this account, transition to MFA challenge
            if (data.mfa_required && data.session_identifier) {
                const availableMethods: MfaMethod[] =
                    data.mfa_methods && data.mfa_methods.length > 0 ? data.mfa_methods : ["email_otp"];
                const activeMethod: MfaMethod = data.active_mfa_method ?? availableMethods[0];

                onRequireMfa({
                    sessionIdentifier: data.session_identifier,
                    email: trimmed,
                    availableMethods,
                    activeMethod,
                    recoveryAvailable: Boolean(data.recovery_codes_available),
                });
                return;
            }

            // Normal login (MFA not enabled) - proceed directly
            if (data.access_token) {
                setAuthToken(String(data.access_token));
                onSuccess();
            } else {
                throw new Error("Authentication response was invalid.");
            }
        } catch (err) {
            setError(getErrorMessage(err, "Login failed. Please check your credentials."));
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <>
            <header className="mb-8">
                <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-900/10 bg-emerald-50 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-emerald-800">
                    <LuShieldCheck className="h-3 w-3" />
                    Secure Sign-in
                </p>
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-emerald-950 font-display">Welcome back</h2>
                <p className="mt-1.5 text-sm text-slate-600 font-sans">Enter your credentials to access your GreenLedger™ account.</p>
            </header>

            <form className="grid gap-5" onSubmit={handleSubmit} aria-labelledby={`${formId}-title`}>
                <span id={`${formId}-title`} className="sr-only">
                    Sign-in form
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
                            onChange={(e) => setEmail(e.target.value)}
                            autoComplete="email"
                            placeholder="name@company.com"
                            disabled={isSubmitting}
                            className="h-12 w-full rounded-2xl border border-emerald-900/12 bg-white/90 pl-10 pr-4 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500/50 focus:ring-4 focus:ring-emerald-100 disabled:opacity-60"
                        />
                    </div>
                </div>

                <div className="grid gap-2">
                    <div className="flex items-center justify-between gap-2">
                        <label htmlFor={`${formId}-password`} className="text-xs font-semibold text-emerald-950 font-sans">
                            Password
                        </label>
                        <Link
                            href="/forgot-password"
                            className="text-xs font-semibold text-emerald-700 transition hover:text-emerald-950 hover:underline">
                            Forgot password?
                        </Link>
                    </div>
                    <div className="relative">
                        <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-900/40">
                            <LuLock className="h-4 w-4" />
                        </div>
                        <input
                            id={`${formId}-password`}
                            name="password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete="current-password"
                            placeholder="••••••••"
                            disabled={isSubmitting}
                            className="h-12 w-full rounded-2xl border border-emerald-900/12 bg-white/90 pl-10 pr-12 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500/50 focus:ring-4 focus:ring-emerald-100 disabled:opacity-60"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            disabled={isSubmitting}
                            className="absolute right-2 top-1/2 inline-flex h-9 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-emerald-900/50 transition hover:bg-emerald-50 hover:text-emerald-950 cursor-pointer"
                            aria-label={showPassword ? "Hide password" : "Show password"}>
                            {showPassword ? <LuEyeOff className="h-4 w-4" /> : <LuEye className="h-4 w-4" />}
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
                        <LuShieldAlert className="h-4 w-4 shrink-0 text-red-600" />
                        <span>{error}</span>
                    </div>
                )}

                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-md shadow-emerald-900/20 transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200/60 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer">
                    {isSubmitting ? (
                        <span className="inline-flex items-center gap-2">
                            <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                                <circle
                                    className="opacity-25"
                                    cx="12"
                                    cy="12"
                                    r="10"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                />
                                <path
                                    className="opacity-75"
                                    fill="currentColor"
                                    d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                                />
                            </svg>
                            Authenticating…
                        </span>
                    ) : (
                        "Sign in"
                    )}
                </button>
            </form>
        </>
    );
}

// ----------------------------------------------------------------------------
// Step 2: Dual-Method Multi-Factor Authentication Challenge Form
// ----------------------------------------------------------------------------
function MfaStep({
    challenge,
    onSuccess,
    onBackToLogin,
    onSessionExpired,
}: {
    challenge: MfaChallengeState;
    onSuccess: () => void;
    onBackToLogin: () => void;
    onSessionExpired: (message: string) => void;
}) {
    const [currentMode, setCurrentMode] = useState<MfaVerifyMethod>(challenge.activeMethod);
    const [availableMethods, setAvailableMethods] = useState<MfaMethod[]>(challenge.availableMethods);
    const [currentSessionId, setCurrentSessionId] = useState(challenge.sessionIdentifier);

    const [otpCode, setOtpCode] = useState("");
    const [recoveryCode, setRecoveryCode] = useState("");
    const [isVerifying, setIsVerifying] = useState(false);
    const [isSwitchingMethod, setIsSwitchingMethod] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(challenge.activeMethod === "email_otp" ? 60 : 0);
    const [isLockedOut, setIsLockedOut] = useState(false);

    const [feedback, setFeedback] = useState<{ tone: "error" | "warning" | "info"; text: string } | null>(null);

    // Cooldown countdown timer for Email OTP Resend
    useEffect(() => {
        if (resendCooldown <= 0) return;
        const interval = setInterval(() => {
            setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(interval);
    }, [resendCooldown]);

    const hasEmailOtp = availableMethods.includes("email_otp");
    const hasTotp = availableMethods.includes("totp");

    function handleAuthError(err: unknown, fallback: string) {
        const code = getApiErrorCode(err);
        const msg = getErrorMessage(err, fallback);

        if (code === "AUTH_TOKEN_EXPIRED" || code === "AUTH_INVALID_REFRESH_TOKEN" || code === "AUTH_SESSION_REVOKED") {
            onSessionExpired("Verification session expired. Please sign in again.");
            return;
        }

        if (code === "AUTH_TOTP_CODE_ALREADY_USED") {
            setOtpCode("");
            setFeedback({
                tone: "warning",
                text: "This code was already used. Wait a few seconds for the next 30-second code in your authenticator app.",
            });
            return;
        }

        if (code === "AUTH_MFA_LOCKED") {
            setIsLockedOut(true);
            setOtpCode("");
            setRecoveryCode("");
            const fallbackNote = hasEmailOtp
                ? " You can return to sign in and use Email Verification Code instead."
                : "";
            setFeedback({
                tone: "error",
                text: `${msg}${fallbackNote}`,
            });
            return;
        }

        if (code === "AUTH_INVALID_CREDENTIALS") {
            setOtpCode("");
            setRecoveryCode("");
            setFeedback({
                tone: "error",
                text: msg || "Invalid verification code. Please try again.",
            });
            return;
        }

        setFeedback({ tone: "error", text: msg });
    }

    async function submitVerification(codeToVerify: string, method: MfaVerifyMethod) {
        const normalized = codeToVerify.trim();
        if (!normalized || isVerifying || isLockedOut) return;

        setIsVerifying(true);
        setFeedback(null);

        try {
            const data = await verifyMfa({
                session_identifier: currentSessionId,
                code: normalized,
                method,
            });

            if (data.access_token) {
                setAuthToken(String(data.access_token));
                onSuccess();
            } else {
                throw new Error("Verification succeeded but no auth token was issued.");
            }
        } catch (err) {
            handleAuthError(err, "Invalid verification code. Please try again.");
        } finally {
            setIsVerifying(false);
        }
    }

    async function handleSwitchMethod(targetMethod: MfaMethod) {
        if (isSwitchingMethod || isVerifying || isLockedOut) return;
        setIsSwitchingMethod(true);
        setFeedback(null);

        try {
            const res = await requestMfaChallenge({
                session_identifier: currentSessionId,
                method: targetMethod,
            });
            if (res.session_identifier) {
                setCurrentSessionId(res.session_identifier);
            }
            if (Array.isArray(res.mfa_methods) && res.mfa_methods.length > 0) {
                setAvailableMethods(res.mfa_methods);
            }
            setCurrentMode(res.active_mfa_method ?? targetMethod);
            setOtpCode("");
            setRecoveryCode("");

            if (targetMethod === "email_otp") {
                setResendCooldown(60);
                setFeedback({
                    tone: "info",
                    text: "Verification code sent to your email.",
                });
            }
        } catch (err) {
            handleAuthError(err, "Unable to switch verification method. Please try again.");
        } finally {
            setIsSwitchingMethod(false);
        }
    }

    async function handleResendEmailCode() {
        if (resendCooldown > 0 || isResending || isLockedOut) return;
        setIsResending(true);
        setFeedback(null);

        try {
            const res = await resendMfa({ session_identifier: currentSessionId });
            if (res.session_identifier) {
                setCurrentSessionId(res.session_identifier);
            }
            setResendCooldown(60);
            setOtpCode("");
            setFeedback({
                tone: "info",
                text: "A fresh 6-digit code has been sent to your email.",
            });
        } catch (err) {
            handleAuthError(err, "Failed to resend code. Please try again or re-login.");
        } finally {
            setIsResending(false);
        }
    }

    function handleSwitchToRecoveryMode() {
        setFeedback(null);
        setOtpCode("");
        setRecoveryCode("");
        setCurrentMode("recovery_code");
    }

    const headerMeta =
        currentMode === "totp"
            ? {
                  badge: "Two-Factor Authentication",
                  icon: <LuSmartphone className="h-3 w-3" />,
                  title: "Two-Factor Authentication",
                  subtitle: "Enter the 6-digit code from your authenticator app.",
              }
            : currentMode === "email_otp"
              ? {
                    badge: "Email Verification",
                    icon: <LuMail className="h-3 w-3" />,
                    title: "Email Verification",
                    subtitle: (
                        <>
                            Enter the 6-digit verification code sent to{" "}
                            <strong className="text-slate-900 font-medium">{challenge.email}</strong>.
                        </>
                    ),
                }
              : {
                    badge: "Backup Recovery",
                    icon: <LuKeyRound className="h-3 w-3" />,
                    title: "Backup Recovery Code",
                    subtitle: "Enter one of your 12-character backup recovery codes (e.g. ABCD-EFGH-JKLM).",
                };

    const isBusy = isVerifying || isSwitchingMethod || isResending;
    const canSubmitOtp = otpCode.length === 6 && !isBusy && !isLockedOut;
    const canSubmitRecovery = recoveryCode.replace(/[\s-]/g, "").length >= 6 && !isBusy && !isLockedOut;

    return (
        <>
            <header className="mb-6">
                <button
                    type="button"
                    onClick={onBackToLogin}
                    className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 transition hover:text-emerald-950 cursor-pointer">
                    <LuArrowLeft className="h-3.5 w-3.5" />
                    Back to credentials
                </button>

                <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-900/10 bg-emerald-50 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-emerald-800">
                    {headerMeta.icon}
                    {headerMeta.badge}
                </p>
                <h2 className="mt-3 text-2xl font-bold tracking-tight text-emerald-950 font-display">{headerMeta.title}</h2>
                <p className="mt-1 text-sm text-slate-600 font-sans">{headerMeta.subtitle}</p>
            </header>

            <div className="grid gap-5">
                {currentMode === "recovery_code" ? (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            submitVerification(recoveryCode, "recovery_code");
                        }}
                        className="grid gap-4">
                        <div className="grid gap-1.5">
                            <label htmlFor="mfa-recovery-code" className="text-xs font-semibold text-emerald-950 font-sans">
                                Backup Recovery Code
                            </label>
                            <input
                                id="mfa-recovery-code"
                                type="text"
                                value={recoveryCode}
                                onChange={(e) => {
                                    setFeedback(null);
                                    setRecoveryCode(e.target.value.toUpperCase());
                                }}
                                placeholder="ABCD-EFGH-JKLM"
                                autoFocus
                                autoComplete="off"
                                spellCheck={false}
                                disabled={isBusy || isLockedOut}
                                className="h-12 w-full rounded-2xl border border-emerald-900/15 bg-white/90 px-4 text-center font-mono text-base font-bold tracking-widest text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 placeholder:font-normal placeholder:tracking-normal focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100 disabled:opacity-60"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={!canSubmitRecovery}
                            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-md shadow-emerald-900/20 transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200/60 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer">
                            {isVerifying ? "Verifying recovery code…" : "Verify & Continue"}
                        </button>
                    </form>
                ) : (
                    <>
                        <OtpInput
                            key={currentMode}
                            value={otpCode}
                            onChange={(next) => {
                                setFeedback(null);
                                setOtpCode(next);
                            }}
                            onComplete={(completeCode) => submitVerification(completeCode, currentMode)}
                            disabled={isBusy || isLockedOut}
                            autoFocus
                            variant="emerald"
                        />

                        <button
                            type="button"
                            onClick={() => submitVerification(otpCode, currentMode)}
                            disabled={!canSubmitOtp}
                            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-md shadow-emerald-900/20 transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200/60 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer">
                            {isVerifying ? (
                                <span className="inline-flex items-center gap-2">
                                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                                        <circle
                                            className="opacity-25"
                                            cx="12"
                                            cy="12"
                                            r="10"
                                            stroke="currentColor"
                                            strokeWidth="4"
                                        />
                                        <path
                                            className="opacity-75"
                                            fill="currentColor"
                                            d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                                        />
                                    </svg>
                                    Verifying code…
                                </span>
                            ) : (
                                "Verify & Continue"
                            )}
                        </button>
                    </>
                )}

                {feedback && (
                    <div
                        className={
                            feedback.tone === "warning"
                                ? "flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900"
                                : feedback.tone === "info"
                                  ? "flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800"
                                  : "flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700"
                        }>
                        {feedback.tone === "warning" ? (
                            <LuTriangleAlert className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                        ) : feedback.tone === "info" ? (
                            <LuCheck className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                        ) : (
                            <LuShieldAlert className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                        )}
                        <span>{feedback.text}</span>
                    </div>
                )}

                {isLockedOut && (
                    <button
                        type="button"
                        onClick={onBackToLogin}
                        className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-emerald-900/15 bg-white text-xs font-semibold text-emerald-900 transition hover:bg-emerald-50 cursor-pointer">
                        Return to Sign In
                    </button>
                )}

                {/* Secondary Actions */}
                <div className="flex flex-col items-center gap-2.5 pt-1 text-xs font-sans text-slate-600">
                    {currentMode === "email_otp" && (
                        <div>
                            {resendCooldown > 0 ? (
                                <span className="text-slate-500">
                                    Resend code in <strong className="font-mono font-semibold text-slate-700">{resendCooldown}s</strong>
                                </span>
                            ) : (
                                <button
                                    type="button"
                                    onClick={handleResendEmailCode}
                                    disabled={isBusy || isLockedOut}
                                    className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:text-emerald-900 transition underline underline-offset-4 cursor-pointer disabled:opacity-60">
                                    <LuRefreshCw className={`h-3.5 w-3.5 ${isResending ? "animate-spin" : ""}`} />
                                    {isResending ? "Resending…" : "Resend 6-digit code"}
                                </button>
                            )}
                        </div>
                    )}

                    {currentMode === "totp" && hasEmailOtp && (
                        <button
                            type="button"
                            onClick={() => handleSwitchMethod("email_otp")}
                            disabled={isBusy || isLockedOut}
                            className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:text-emerald-900 transition underline underline-offset-4 cursor-pointer disabled:opacity-60">
                            {isSwitchingMethod ? (
                                <>
                                    <LuRefreshCw className="h-3.5 w-3.5 animate-spin" />
                                    Sending email verification code…
                                </>
                            ) : (
                                <>
                                    <LuMail className="h-3.5 w-3.5" />
                                    QR not working? Login via Email Verification Code instead
                                </>
                            )}
                        </button>
                    )}

                    {currentMode === "totp" && challenge.recoveryAvailable && (
                        <button
                            type="button"
                            onClick={handleSwitchToRecoveryMode}
                            disabled={isBusy || isLockedOut}
                            className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-emerald-900 transition underline underline-offset-4 cursor-pointer disabled:opacity-60">
                            <LuKeyRound className="h-3.5 w-3.5" />
                            Lost your device? Use a backup recovery code
                        </button>
                    )}

                    {currentMode === "email_otp" && hasTotp && (
                        <button
                            type="button"
                            onClick={() => handleSwitchMethod("totp")}
                            disabled={isBusy || isLockedOut}
                            className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:text-emerald-900 transition underline underline-offset-4 cursor-pointer disabled:opacity-60">
                            <LuSmartphone className="h-3.5 w-3.5" />
                            {isSwitchingMethod ? "Switching…" : "Use Authenticator App instead"}
                        </button>
                    )}

                    {currentMode === "recovery_code" && hasTotp && (
                        <button
                            type="button"
                            onClick={() => {
                                setFeedback(null);
                                setRecoveryCode("");
                                setCurrentMode("totp");
                            }}
                            disabled={isBusy || isLockedOut}
                            className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:text-emerald-900 transition underline underline-offset-4 cursor-pointer disabled:opacity-60">
                            <LuSmartphone className="h-3.5 w-3.5" />
                            Back to Authenticator App
                        </button>
                    )}

                    {currentMode === "recovery_code" && hasEmailOtp && (
                        <button
                            type="button"
                            onClick={() => handleSwitchMethod("email_otp")}
                            disabled={isBusy || isLockedOut}
                            className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-emerald-900 transition underline underline-offset-4 cursor-pointer disabled:opacity-60">
                            <LuMail className="h-3.5 w-3.5" />
                            Login via Email Verification Code instead
                        </button>
                    )}
                </div>
            </div>
        </>
    );
}

// ----------------------------------------------------------------------------
// Main Exported Component
// ----------------------------------------------------------------------------
export default function LoginForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const redirect = searchParams.get("redirect");

    const [step, setStep] = useState<"credentials" | "mfa">("credentials");
    const [mfaChallenge, setMfaChallenge] = useState<MfaChallengeState | null>(null);
    const [sessionNotice, setSessionNotice] = useState<string | null>(null);

    function handleSuccess() {
        if (redirect && redirect.startsWith("/")) {
            router.push(`/initializing?redirect=${encodeURIComponent(redirect)}`);
        } else {
            router.push("/initializing");
        }
    }

    function handleRequireMfa(challenge: MfaChallengeState) {
        setSessionNotice(null);
        setMfaChallenge(challenge);
        setStep("mfa");
    }

    return (
        <div className="animate-fade-up">
            {step === "credentials" || !mfaChallenge ? (
                <CredentialsStep
                    key={sessionNotice || "default"}
                    initialNotice={sessionNotice}
                    onSuccess={handleSuccess}
                    onRequireMfa={handleRequireMfa}
                />
            ) : (
                <MfaStep
                    challenge={mfaChallenge}
                    onSuccess={handleSuccess}
                    onBackToLogin={() => {
                        setSessionNotice(null);
                        setStep("credentials");
                    }}
                    onSessionExpired={(msg) => {
                        setSessionNotice(msg);
                        setMfaChallenge(null);
                        setStep("credentials");
                    }}
                />
            )}

            <p className="mt-8 text-center text-xs text-slate-500 font-sans">
                By signing in you agree to our <span className="font-semibold text-emerald-800">Terms of Service</span>{" "}
                and <span className="font-semibold text-emerald-800">Privacy Policy</span>.
            </p>
        </div>
    );
}
