"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { OtpInput } from "@/components/ui/otp-input";
import { USER_PROFILE_QUERY_KEY } from "@/lib/rbac/hooks";
import { MFA_STATUS_QUERY_KEY, useConfirmTotp, useSetupTotp } from "@/lib/user/hooks";
import type { TotpSetupResponse } from "@/lib/user/types";
import { getApiErrorCode, getErrorMessage } from "@/lib/utils/error";
import { PasswordInput } from "./PasswordInput";
import { RecoveryCodesPanel } from "./RecoveryCodesPanel";

interface TotpSetupWizardModalProps {
    isOpen: boolean;
    onClose: () => void;
    onActivated: (message: string) => void;
}

type WizardStep = "password" | "qr" | "recovery";

function formatCountdown(seconds: number): string {
    const clamped = Math.max(0, seconds);
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function TotpSetupWizardModal({
    isOpen,
    onClose,
    onActivated,
}: TotpSetupWizardModalProps) {
    if (!isOpen) return null;
    return <TotpSetupWizardContent onClose={onClose} onActivated={onActivated} />;
}

function TotpSetupWizardContent({
    onClose,
    onActivated,
}: {
    onClose: () => void;
    onActivated: (message: string) => void;
}) {
    const queryClient = useQueryClient();
    const setupMutation = useSetupTotp();
    const confirmMutation = useConfirmTotp();

    const [step, setStep] = useState<WizardStep>("password");
    const [password, setPassword] = useState("");
    const [setupData, setSetupData] = useState<TotpSetupResponse | null>(null);
    const [secondsLeft, setSecondsLeft] = useState(0);
    const [showManualKey, setShowManualKey] = useState(false);
    const [copiedKey, setCopiedKey] = useState(false);
    const [otpCode, setOtpCode] = useState("");
    const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

    const [feedback, setFeedback] = useState<{ tone: "error" | "warning"; text: string } | null>(null);
    const [isSetupExpired, setIsSetupExpired] = useState(false);

    // 10-minute setup TTL countdown
    useEffect(() => {
        if (step !== "qr" || secondsLeft <= 0) return;
        const timer = setInterval(() => {
            setSecondsLeft((prev) => {
                if (prev <= 1) {
                    setIsSetupExpired(true);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [step, secondsLeft]);

    const handleStartSetup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!password) return;
        setFeedback(null);

        try {
            const data = await setupMutation.mutateAsync({ password });
            setSetupData(data);
            setSecondsLeft(data.expires_in_seconds || 600);
            setIsSetupExpired(false);
            setOtpCode("");
            setShowManualKey(false);
            setStep("qr");
        } catch (err) {
            const code = getApiErrorCode(err);
            const msg = getErrorMessage(err, "Failed to verify password.");

            if (code === "AUTH_MFA_ALREADY_ENABLED") {
                queryClient.invalidateQueries({ queryKey: MFA_STATUS_QUERY_KEY });
                queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY });
                setFeedback({
                    tone: "warning",
                    text: "Authenticator app MFA is already enabled. Disable it first to reconfigure.",
                });
                return;
            }

            setFeedback({ tone: "error", text: msg });
        }
    };

    const handleConfirmCode = async (codeToSubmit: string) => {
        if (codeToSubmit.length !== 6 || confirmMutation.isPending || isSetupExpired) return;
        setFeedback(null);

        try {
            const res = await confirmMutation.mutateAsync({ code: codeToSubmit });
            setRecoveryCodes(res.recovery_codes);
            setStep("recovery");
        } catch (err) {
            const code = getApiErrorCode(err);
            const msg = getErrorMessage(err, "Invalid 6-digit authenticator code.");

            if (code === "AUTH_MFA_SETUP_EXPIRED") {
                setIsSetupExpired(true);
                setOtpCode("");
                setFeedback({
                    tone: "warning",
                    text: "This QR setup has expired. Generate a new QR code to continue.",
                });
                return;
            }

            if (code === "AUTH_TOTP_CODE_ALREADY_USED") {
                setOtpCode("");
                setFeedback({
                    tone: "warning",
                    text: "This code was already used — wait for the next 30-second code in your authenticator app.",
                });
                return;
            }

            if (code === "AUTH_MFA_ALREADY_ENABLED") {
                queryClient.invalidateQueries({ queryKey: MFA_STATUS_QUERY_KEY });
                queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY });
                setFeedback({
                    tone: "warning",
                    text: "Authenticator app MFA is already active.",
                });
                return;
            }

            setOtpCode("");
            setFeedback({ tone: "error", text: msg });
        }
    };

    const handleRestartStep1 = () => {
        setFeedback(null);
        setOtpCode("");
        setSetupData(null);
        setIsSetupExpired(false);
        setStep("password");
    };

    const handleCopyManualKey = async () => {
        if (!setupData?.manual_entry_key) return;
        await navigator.clipboard.writeText(setupData.manual_entry_key.replace(/\s+/g, ""));
        setCopiedKey(true);
        setTimeout(() => setCopiedKey(false), 2000);
    };

    const handleFinish = () => {
        onActivated("Authenticator app MFA is now enabled on your account.");
        onClose();
    };

    const isRecoveryStep = step === "recovery";

    return (
        <Modal
            isOpen
            onClose={onClose}
            maxWidthClass="max-w-lg"
            closeOnEscape={!isRecoveryStep}
            closeOnBackdrop={!isRecoveryStep}>
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                        <MaterialIcon name="qr_code_2" size="md" />
                    </div>
                    <div>
                        <h3 className="font-display text-headline-sm font-bold text-primary">
                            Set Up Authenticator App
                        </h3>
                        <p className="font-sans text-xs text-on-surface-variant">
                            {step === "password"
                                ? "Step 1 of 3 · Confirm your account password"
                                : step === "qr"
                                  ? "Step 2 of 3 · Scan QR code and verify"
                                  : "Step 3 of 3 · Save backup recovery codes"}
                        </p>
                    </div>
                </div>
                {!isRecoveryStep && (
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close setup wizard"
                        className="rounded-lg p-1 text-on-surface-variant transition hover:bg-surface-container-high cursor-pointer">
                        <MaterialIcon name="close" size="sm" />
                    </button>
                )}
            </div>

            {/* Step 1: Password Verification */}
            {step === "password" && (
                <form onSubmit={handleStartSetup} className="mt-5 space-y-4">
                    <p className="font-sans text-xs leading-relaxed text-on-surface-variant">
                        Confirm your current GreenLedger™ account password to generate a private authenticator enrollment QR code.
                    </p>

                    <div>
                        <label htmlFor="totp-setup-password" className="font-sans text-xs font-semibold text-primary block mb-1.5">
                            Current Password
                        </label>
                        <PasswordInput
                            id="totp-setup-password"
                            value={password}
                            onChange={setPassword}
                            autoFocus
                            disabled={setupMutation.isPending}
                        />
                    </div>

                    {feedback && (
                        <div
                            className={
                                feedback.tone === "warning"
                                    ? "rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs font-medium text-amber-900 flex items-start gap-2"
                                    : "rounded-lg border border-error/30 bg-error/10 p-2.5 text-xs font-medium text-error flex items-start gap-2"
                            }>
                            <MaterialIcon name={feedback.tone === "warning" ? "warning" : "error"} size="xs" className="mt-0.5 shrink-0" />
                            <span>{feedback.text}</span>
                        </div>
                    )}

                    <div className="flex items-center justify-end gap-3 pt-2">
                        <Button type="button" variant="secondary" size="md" onClick={onClose} disabled={setupMutation.isPending}>
                            Cancel
                        </Button>
                        <Button type="submit" variant="primary" size="md" disabled={setupMutation.isPending || !password}>
                            {setupMutation.isPending ? "Generating QR..." : "Continue"}
                        </Button>
                    </div>
                </form>
            )}

            {/* Step 2: Scan QR & Confirm 6-digit Code */}
            {step === "qr" && setupData && (
                <div className="mt-5 space-y-4">
                    <div className="flex flex-col items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-4">
                        <div className="rounded-xl border border-outline-variant bg-white p-3 shadow-2xs">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={setupData.qr_code_data_url}
                                alt="Authenticator QR Code"
                                className="h-48 w-48 object-contain"
                            />
                        </div>

                        <div className="text-center space-y-1">
                            <p className="font-sans text-xs font-semibold text-primary">
                                Scan with Google Authenticator, Microsoft Authenticator, Authy, or 1Password
                            </p>
                            <p className="font-mono text-[11px] text-on-surface-variant">
                                {setupData.issuer} · {setupData.account_name}
                            </p>
                        </div>

                        <div className="inline-flex items-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 py-1 font-mono text-[11px] text-on-surface-variant tabular-nums">
                            <MaterialIcon name="schedule" size="xs" className={isSetupExpired ? "text-error" : "text-secondary"} />
                            {isSetupExpired ? (
                                <span className="font-semibold text-error">Setup expired</span>
                            ) : (
                                <span>Expires in {formatCountdown(secondsLeft)}</span>
                            )}
                        </div>
                    </div>

                    {/* Collapsible manual entry */}
                    <div className="rounded-lg border border-outline-variant bg-surface-container-lowest">
                        <button
                            type="button"
                            onClick={() => setShowManualKey((prev) => !prev)}
                            className="flex w-full items-center justify-between px-3 py-2 text-xs font-semibold text-primary hover:bg-surface-container-low rounded-lg transition-colors cursor-pointer">
                            <span>Can&apos;t scan QR? Enter key manually</span>
                            <MaterialIcon name={showManualKey ? "expand_less" : "expand_more"} size="sm" />
                        </button>
                        {showManualKey && (
                            <div className="border-t border-outline-variant px-3 py-2.5 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <code className="font-mono text-xs font-semibold text-primary break-all select-all">
                                        {setupData.manual_entry_key}
                                    </code>
                                    <Button type="button" variant="secondary" size="sm" onClick={handleCopyManualKey}>
                                        <MaterialIcon name={copiedKey ? "check" : "content_copy"} size="xs" />
                                        <span>{copiedKey ? "Copied" : "Copy"}</span>
                                    </Button>
                                </div>
                                <p className="font-sans text-[11px] text-on-surface-variant">
                                    Issuer: <span className="font-medium text-on-surface">{setupData.issuer}</span> · Account:{" "}
                                    <span className="font-medium text-on-surface">{setupData.account_name}</span>
                                </p>
                            </div>
                        )}
                    </div>

                    {isSetupExpired ? (
                        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 flex items-center justify-between gap-3">
                            <span className="font-sans text-xs font-medium text-amber-900">
                                Your 10-minute setup window expired. Generate a fresh QR code.
                            </span>
                            <Button type="button" variant="secondary" size="sm" onClick={handleRestartStep1}>
                                Generate New QR Code
                            </Button>
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            <label className="font-sans text-xs font-semibold text-primary block">
                                Enter the 6-digit code shown in your authenticator app
                            </label>
                            <OtpInput
                                value={otpCode}
                                onChange={(val) => {
                                    setFeedback(null);
                                    setOtpCode(val);
                                }}
                                onComplete={handleConfirmCode}
                                disabled={confirmMutation.isPending}
                                autoFocus
                                variant="clarity"
                            />
                        </div>
                    )}

                    {feedback && (
                        <div
                            className={
                                feedback.tone === "warning"
                                    ? "rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs font-medium text-amber-900 flex items-start gap-2"
                                    : "rounded-lg border border-error/30 bg-error/10 p-2.5 text-xs font-medium text-error flex items-start gap-2"
                            }>
                            <MaterialIcon name={feedback.tone === "warning" ? "warning" : "error"} size="xs" className="mt-0.5 shrink-0" />
                            <span>{feedback.text}</span>
                        </div>
                    )}

                    <div className="flex items-center justify-between gap-3 pt-1">
                        <Button type="button" variant="ghost" size="sm" onClick={handleRestartStep1} disabled={confirmMutation.isPending}>
                            Back
                        </Button>
                        <div className="flex items-center gap-2">
                            <Button type="button" variant="secondary" size="md" onClick={onClose} disabled={confirmMutation.isPending}>
                                Cancel
                            </Button>
                            {!isSetupExpired && (
                                <Button
                                    type="button"
                                    variant="primary"
                                    size="md"
                                    disabled={confirmMutation.isPending || otpCode.length !== 6}
                                    onClick={() => handleConfirmCode(otpCode)}>
                                    {confirmMutation.isPending ? "Verifying..." : "Verify & Activate"}
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Step 3: Save Recovery Codes */}
            {step === "recovery" && (
                <div className="mt-5">
                    <RecoveryCodesPanel
                        codes={recoveryCodes}
                        accountEmail={setupData?.account_name}
                        onDone={handleFinish}
                        doneLabel="Finish Setup"
                    />
                </div>
            )}
        </Modal>
    );
}
