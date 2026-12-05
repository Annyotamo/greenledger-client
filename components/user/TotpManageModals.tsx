"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { OtpInput } from "@/components/ui/otp-input";
import { USER_PROFILE_QUERY_KEY } from "@/lib/rbac/hooks";
import { MFA_STATUS_QUERY_KEY, useDisableTotp, useRegenerateRecoveryCodes } from "@/lib/user/hooks";
import { getApiErrorCode, getErrorMessage } from "@/lib/utils/error";
import { PasswordInput } from "./PasswordInput";
import { RecoveryCodesPanel } from "./RecoveryCodesPanel";

// ----------------------------------------------------------------------------
// Email OTP Toggle Confirmation Modal
// ----------------------------------------------------------------------------
export function EmailMfaToggleModal({
    isOpen,
    targetState,
    onClose,
    onConfirm,
    isPending,
    error,
}: {
    isOpen: boolean;
    targetState: boolean;
    onClose: () => void;
    onConfirm: (password: string) => void;
    isPending: boolean;
    error: string | null;
}) {
    if (!isOpen) return null;
    return (
        <EmailMfaToggleContent
            targetState={targetState}
            onClose={onClose}
            onConfirm={onConfirm}
            isPending={isPending}
            error={error}
        />
    );
}

function EmailMfaToggleContent({
    targetState,
    onClose,
    onConfirm,
    isPending,
    error,
}: {
    targetState: boolean;
    onClose: () => void;
    onConfirm: (password: string) => void;
    isPending: boolean;
    error: string | null;
}) {
    const [password, setPassword] = useState("");

    return (
        <Modal isOpen onClose={onClose} maxWidthClass="max-w-md">
            <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                        <MaterialIcon name="lock" size="md" />
                    </div>
                    <div>
                        <h3 className="font-display text-headline-sm font-bold text-primary">
                            {targetState ? "Enable Email OTP MFA" : "Disable Email OTP MFA"}
                        </h3>
                        <p className="font-sans text-xs text-on-surface-variant">
                            Security verification required
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close dialog"
                    className="rounded-lg p-1 text-on-surface-variant transition hover:bg-surface-container-high cursor-pointer">
                    <MaterialIcon name="close" size="sm" />
                </button>
            </div>

            <p className="mt-4 font-sans text-xs leading-relaxed text-on-surface-variant">
                To {targetState ? "enable" : "disable"} Email Verification OTP on your account, please confirm your current GreenLedger™ account password.
            </p>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    if (password) onConfirm(password);
                }}
                className="mt-4 space-y-4">
                <div>
                    <label htmlFor="email-mfa-password" className="font-sans text-xs font-semibold text-primary block mb-1.5">
                        Current Password
                    </label>
                    <PasswordInput
                        id="email-mfa-password"
                        value={password}
                        onChange={setPassword}
                        autoFocus
                        disabled={isPending}
                    />
                </div>

                {error && (
                    <div className="rounded-lg border border-error/30 bg-error/10 p-2.5 text-xs font-medium text-error flex items-center gap-2">
                        <MaterialIcon name="error" size="xs" />
                        <span>{error}</span>
                    </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                    <Button type="button" variant="secondary" size="md" onClick={onClose} disabled={isPending}>
                        Cancel
                    </Button>
                    <Button type="submit" variant="primary" size="md" disabled={isPending || !password}>
                        {isPending ? "Verifying..." : targetState ? "Enable Email MFA" : "Disable Email MFA"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

// ----------------------------------------------------------------------------
// Regenerate Backup Recovery Codes Modal
// ----------------------------------------------------------------------------
export function RegenerateRecoveryCodesModal({
    isOpen,
    accountEmail,
    onClose,
    onSuccess,
}: {
    isOpen: boolean;
    accountEmail?: string;
    onClose: () => void;
    onSuccess: (message: string) => void;
}) {
    if (!isOpen) return null;
    return <RegenerateRecoveryCodesContent accountEmail={accountEmail} onClose={onClose} onSuccess={onSuccess} />;
}

function RegenerateRecoveryCodesContent({
    accountEmail,
    onClose,
    onSuccess,
}: {
    accountEmail?: string;
    onClose: () => void;
    onSuccess: (message: string) => void;
}) {
    const queryClient = useQueryClient();
    const regenerateMutation = useRegenerateRecoveryCodes();

    const [password, setPassword] = useState("");
    const [otpCode, setOtpCode] = useState("");
    const [newCodes, setNewCodes] = useState<string[] | null>(null);
    const [feedback, setFeedback] = useState<{ tone: "error" | "warning"; text: string } | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!password || otpCode.length !== 6) return;
        setFeedback(null);

        try {
            const res = await regenerateMutation.mutateAsync({ password, code: otpCode });
            setNewCodes(res.recovery_codes);
        } catch (err) {
            const code = getApiErrorCode(err);
            const msg = getErrorMessage(err, "Failed to regenerate backup recovery codes.");

            if (code === "AUTH_TOTP_CODE_ALREADY_USED") {
                setOtpCode("");
                setFeedback({
                    tone: "warning",
                    text: "This code was already used — wait for the next 30-second code in your authenticator app.",
                });
                return;
            }
            if (code === "AUTH_MFA_NOT_CONFIGURED") {
                queryClient.invalidateQueries({ queryKey: MFA_STATUS_QUERY_KEY });
                queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY });
            }
            setFeedback({ tone: "error", text: msg });
        }
    };

    const showingCodes = Boolean(newCodes);

    return (
        <Modal
            isOpen
            onClose={onClose}
            maxWidthClass="max-w-lg"
            closeOnEscape={!showingCodes}
            closeOnBackdrop={!showingCodes}>
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                        <MaterialIcon name="key" size="md" />
                    </div>
                    <div>
                        <h3 className="font-display text-headline-sm font-bold text-primary">
                            Regenerate Backup Recovery Codes
                        </h3>
                        <p className="font-sans text-xs text-on-surface-variant">
                            {showingCodes
                                ? "Save your 10 new single-use codes"
                                : "Invalidates all previous backup recovery codes"}
                        </p>
                    </div>
                </div>
                {!showingCodes && (
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close dialog"
                        className="rounded-lg p-1 text-on-surface-variant transition hover:bg-surface-container-high cursor-pointer">
                        <MaterialIcon name="close" size="sm" />
                    </button>
                )}
            </div>

            {newCodes ? (
                <div className="mt-5">
                    <RecoveryCodesPanel
                        codes={newCodes}
                        accountEmail={accountEmail}
                        title="New Backup Recovery Codes Generated"
                        subtitle="All previous recovery codes are now invalid. Save these 10 new codes in a secure location before closing."
                        onDone={() => {
                            onSuccess("New backup recovery codes have been generated.");
                            onClose();
                        }}
                    />
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                    <p className="font-sans text-xs leading-relaxed text-on-surface-variant">
                        Confirm your account password and enter a live 6-digit code from your authenticator app to mint 10 fresh backup codes.
                    </p>

                    <div>
                        <label htmlFor="regen-password" className="font-sans text-xs font-semibold text-primary block mb-1.5">
                            Current Password
                        </label>
                        <PasswordInput
                            id="regen-password"
                            value={password}
                            onChange={setPassword}
                            autoFocus
                            disabled={regenerateMutation.isPending}
                        />
                    </div>

                    <div>
                        <label className="font-sans text-xs font-semibold text-primary block mb-1.5">
                            6-Digit Authenticator Code
                        </label>
                        <OtpInput
                            value={otpCode}
                            onChange={(val) => {
                                setFeedback(null);
                                setOtpCode(val);
                            }}
                            disabled={regenerateMutation.isPending}
                            variant="clarity"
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
                        <Button type="button" variant="secondary" size="md" onClick={onClose} disabled={regenerateMutation.isPending}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            variant="primary"
                            size="md"
                            disabled={regenerateMutation.isPending || !password || otpCode.length !== 6}>
                            {regenerateMutation.isPending ? "Generating..." : "Regenerate Codes"}
                        </Button>
                    </div>
                </form>
            )}
        </Modal>
    );
}

// ----------------------------------------------------------------------------
// Disable Authenticator App (TOTP) Modal
// ----------------------------------------------------------------------------
export function DisableTotpModal({
    isOpen,
    onClose,
    onDisabled,
}: {
    isOpen: boolean;
    onClose: () => void;
    onDisabled: (message: string) => void;
}) {
    if (!isOpen) return null;
    return <DisableTotpContent onClose={onClose} onDisabled={onDisabled} />;
}

function DisableTotpContent({
    onClose,
    onDisabled,
}: {
    onClose: () => void;
    onDisabled: (message: string) => void;
}) {
    const queryClient = useQueryClient();
    const disableMutation = useDisableTotp();

    const [password, setPassword] = useState("");
    const [code, setCode] = useState("");
    const [feedback, setFeedback] = useState<{ tone: "error" | "warning"; text: string } | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedCode = code.trim();
        if (!password || trimmedCode.length < 6) return;
        setFeedback(null);

        try {
            await disableMutation.mutateAsync({ password, code: trimmedCode });
            onDisabled("Authenticator app MFA has been disabled.");
            onClose();
        } catch (err) {
            const errCode = getApiErrorCode(err);
            const msg = getErrorMessage(err, "Failed to disable authenticator MFA.");

            if (errCode === "AUTH_TOTP_CODE_ALREADY_USED") {
                setCode("");
                setFeedback({
                    tone: "warning",
                    text: "This code was already used — wait for the next 30-second code in your authenticator app.",
                });
                return;
            }
            if (errCode === "AUTH_MFA_NOT_CONFIGURED") {
                queryClient.invalidateQueries({ queryKey: MFA_STATUS_QUERY_KEY });
                queryClient.invalidateQueries({ queryKey: USER_PROFILE_QUERY_KEY });
            }
            setFeedback({ tone: "error", text: msg });
        }
    };

    return (
        <Modal isOpen onClose={onClose} maxWidthClass="max-w-md">
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-error/10 text-error">
                        <MaterialIcon name="phonelink_erase" size="md" />
                    </div>
                    <div>
                        <h3 className="font-display text-headline-sm font-bold text-primary">
                            Disable Authenticator App
                        </h3>
                        <p className="font-sans text-xs text-on-surface-variant">
                            Security confirmation required
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close dialog"
                    className="rounded-lg p-1 text-on-surface-variant transition hover:bg-surface-container-high cursor-pointer">
                    <MaterialIcon name="close" size="sm" />
                </button>
            </div>

            <div className="mt-4 rounded-lg border border-error/25 bg-error/5 p-3 text-xs text-on-surface-variant leading-relaxed">
                Disabling Authenticator App MFA permanently deletes your authenticator secret and all backup recovery codes. Email Verification OTP (if enabled) will remain unchanged.
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div>
                    <label htmlFor="disable-totp-password" className="font-sans text-xs font-semibold text-primary block mb-1.5">
                        Current Password
                    </label>
                    <PasswordInput
                        id="disable-totp-password"
                        value={password}
                        onChange={setPassword}
                        autoFocus
                        disabled={disableMutation.isPending}
                    />
                </div>

                <div>
                    <label htmlFor="disable-totp-code" className="font-sans text-xs font-semibold text-primary block mb-1.5">
                        6-Digit Code or Backup Recovery Code
                    </label>
                    <Input
                        id="disable-totp-code"
                        value={code}
                        onChange={(e) => {
                            setFeedback(null);
                            setCode(e.target.value);
                        }}
                        placeholder="482910 or ABCD-EFGH-JKLM"
                        disabled={disableMutation.isPending}
                        className="font-mono tracking-wider"
                    />
                    <p className="mt-1 font-sans text-[11px] text-on-surface-variant">
                        Enter a live 6-digit code from your app or an unused 12-character recovery code.
                    </p>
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
                    <Button type="button" variant="secondary" size="md" onClick={onClose} disabled={disableMutation.isPending}>
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        disabled={disableMutation.isPending || !password || code.trim().length < 6}
                        className="bg-error hover:opacity-90">
                        {disableMutation.isPending ? "Disabling..." : "Disable Authenticator"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
