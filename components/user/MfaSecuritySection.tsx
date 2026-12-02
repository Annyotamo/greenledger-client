"use client";

import { useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { UserProfile } from "@/lib/rbac/types";
import { useMfaStatus, useToggleMfa } from "@/lib/user/hooks";
import { cn } from "@/lib/utils/cn";
import { getErrorMessage } from "@/lib/utils/error";
import {
    DisableTotpModal,
    EmailMfaToggleModal,
    RegenerateRecoveryCodesModal,
} from "./TotpManageModals";
import { TotpSetupWizardModal } from "./TotpSetupWizardModal";

interface MfaSecuritySectionProps {
    user: UserProfile;
    onFeedback: (message: string) => void;
}

export function MfaSecuritySection({ user, onFeedback }: MfaSecuritySectionProps) {
    const { data: mfaStatus, isLoading: isStatusLoading } = useMfaStatus();
    const toggleMfaMutation = useToggleMfa();

    // Email OTP Modal state
    const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
    const [targetEmailMfa, setTargetEmailMfa] = useState(false);
    const [emailMfaError, setEmailMfaError] = useState<string | null>(null);

    // TOTP Modals state
    const [isTotpSetupOpen, setIsTotpSetupOpen] = useState(false);
    const [isRegenCodesOpen, setIsRegenCodesOpen] = useState(false);
    const [isDisableTotpOpen, setIsDisableTotpOpen] = useState(false);

    const emailMfaEnabled = mfaStatus?.email_mfa_enabled ?? Boolean(user.mfa_enabled);
    const totpEnabled = mfaStatus?.totp_enabled ?? Boolean(user.totp_enabled);
    const codesRemaining = mfaStatus?.recovery_codes_remaining ?? 0;
    const isLocked = Boolean(mfaStatus?.is_locked);

    const handleInitiateEmailToggle = () => {
        setTargetEmailMfa(!emailMfaEnabled);
        setEmailMfaError(null);
        setIsEmailModalOpen(true);
    };

    const handleConfirmEmailToggle = async (password: string) => {
        setEmailMfaError(null);
        try {
            await toggleMfaMutation.mutateAsync({
                password,
                mfa_enabled: targetEmailMfa,
            });
            setIsEmailModalOpen(false);
            onFeedback(
                targetEmailMfa
                    ? "Email Verification OTP MFA has been enabled."
                    : "Email Verification OTP MFA has been disabled.",
            );
        } catch (err) {
            setEmailMfaError(getErrorMessage(err, "Authentication failed. Check your password."));
        }
    };

    return (
        <>
            {/* Card 1: Email Verification (OTP) */}
            <Card>
                <CardHeader tone="strip" bordered>
                    <div className="flex items-center gap-2">
                        <MaterialIcon name="mark_email_read" size="sm" className="text-on-surface-variant" />
                        <h3 className="font-display text-headline-sm font-semibold text-primary">
                            Email Verification (OTP)
                        </h3>
                    </div>
                    <span
                        className={cn(
                            "shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider font-mono",
                            emailMfaEnabled
                                ? "bg-secondary/15 text-secondary border border-secondary/30"
                                : "bg-surface-container-high text-on-surface-variant border border-outline-variant",
                        )}>
                        {emailMfaEnabled ? "Enabled" : "Disabled"}
                    </span>
                </CardHeader>

                <CardBody className="space-y-4">
                    <div className="rounded-xl border border-outline-variant bg-surface-container-low p-3.5">
                        <p className="font-sans text-xs text-on-surface-variant leading-relaxed">
                            Sends a 6-digit one-time verification code to <span className="font-medium text-on-surface">{user.email}</span> during sign-in.
                            {totpEnabled && " Serves as an on-demand fallback when Authenticator App is primary."}
                        </p>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                        <div>
                            <p className="font-sans text-xs font-semibold text-primary">
                                {emailMfaEnabled ? "Disable Email OTP" : "Enable Email OTP"}
                            </p>
                            <p className="font-sans text-[11px] text-on-surface-variant">
                                Requires password verification
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={handleInitiateEmailToggle}
                            className={cn(
                                "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/40",
                                emailMfaEnabled ? "bg-secondary" : "bg-outline-variant",
                            )}
                            role="switch"
                            aria-checked={emailMfaEnabled}
                            aria-label="Toggle Email Verification OTP">
                            <span
                                className={cn(
                                    "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out",
                                    emailMfaEnabled ? "translate-x-5" : "translate-x-0",
                                )}
                            />
                        </button>
                    </div>
                </CardBody>
            </Card>

            {/* Card 2: Authenticator App (QR / TOTP) */}
            <Card>
                <CardHeader tone="strip" bordered>
                    <div className="flex items-center gap-2">
                        <MaterialIcon name="qr_code_scanner" size="sm" className="text-on-surface-variant" />
                        <h3 className="font-display text-headline-sm font-semibold text-primary">
                            Authenticator App (TOTP)
                        </h3>
                    </div>
                    <span
                        className={cn(
                            "shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider font-mono",
                            totpEnabled
                                ? "bg-secondary/15 text-secondary border border-secondary/30"
                                : "bg-surface-container-high text-on-surface-variant border border-outline-variant",
                        )}>
                        {totpEnabled ? "Enabled" : "Not Configured"}
                    </span>
                </CardHeader>

                <CardBody className="space-y-4">
                    {isLocked && (
                        <div className="rounded-lg border border-error/30 bg-error/10 p-3 text-xs font-medium text-error flex items-start gap-2">
                            <MaterialIcon name="lock_clock" size="xs" className="mt-0.5 shrink-0" />
                            <span>
                                Authenticator verification is temporarily locked due to failed attempts
                                {mfaStatus?.locked_until
                                    ? ` until ${new Date(mfaStatus.locked_until).toLocaleTimeString()}`
                                    : ""}
                                .
                            </span>
                        </div>
                    )}

                    {totpEnabled ? (
                        <>
                            <div className="rounded-xl border border-secondary/25 bg-secondary/5 p-3.5 space-y-2">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="font-sans font-semibold text-primary">Status</span>
                                    <span className="inline-flex items-center gap-1 font-semibold text-secondary">
                                        <MaterialIcon name="verified_user" size="xs" />
                                        Primary Sign-In Method
                                    </span>
                                </div>
                                {mfaStatus?.totp_verified_at && (
                                    <div className="flex items-center justify-between gap-2 text-xs">
                                        <span className="font-sans text-on-surface-variant">Verified on</span>
                                        <span className="font-mono text-[11px] text-on-surface tabular-nums">
                                            {new Date(mfaStatus.totp_verified_at).toLocaleDateString()}
                                        </span>
                                    </div>
                                )}
                                <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="font-sans text-on-surface-variant">Backup codes remaining</span>
                                    <span className="font-mono text-xs font-bold text-primary tabular-nums">
                                        {isStatusLoading ? "—" : `${codesRemaining} of 10`}
                                    </span>
                                </div>
                            </div>

                            {!isStatusLoading && codesRemaining <= 3 && (
                                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
                                    <MaterialIcon name="warning" size="xs" className="mt-0.5 shrink-0 text-amber-700" />
                                    <span>
                                        You only have {codesRemaining} backup recovery {codesRemaining === 1 ? "code" : "codes"} remaining. We recommend regenerating a fresh set of 10 codes.
                                    </span>
                                </div>
                            )}

                            <div className="flex flex-col gap-2 pt-1">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="md"
                                    disabled={isLocked}
                                    onClick={() => setIsRegenCodesOpen(true)}
                                    className="w-full justify-center">
                                    <MaterialIcon name="refresh" size="xs" />
                                    <span>Regenerate Backup Codes</span>
                                </Button>
                                <Button
                                    type="button"
                                    variant="danger"
                                    size="md"
                                    disabled={isLocked}
                                    onClick={() => setIsDisableTotpOpen(true)}
                                    className="w-full justify-center border border-error/25">
                                    <MaterialIcon name="phonelink_erase" size="xs" />
                                    <span>Disable Authenticator App</span>
                                </Button>
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="rounded-xl border border-outline-variant bg-surface-container-low p-3.5">
                                <p className="font-sans text-xs text-on-surface-variant leading-relaxed">
                                    Use Google Authenticator, Microsoft Authenticator, Authy, or 1Password to generate rotating 6-digit codes every 30 seconds, plus 10 single-use backup recovery codes.
                                </p>
                            </div>

                            <Button
                                type="button"
                                variant="primary"
                                size="md"
                                disabled={isLocked}
                                onClick={() => setIsTotpSetupOpen(true)}
                                className="w-full justify-center">
                                <MaterialIcon name="qr_code_2" size="sm" />
                                <span>Set Up Authenticator App</span>
                            </Button>
                        </>
                    )}
                </CardBody>
            </Card>

            {/* Modals */}
            <EmailMfaToggleModal
                isOpen={isEmailModalOpen}
                targetState={targetEmailMfa}
                onClose={() => setIsEmailModalOpen(false)}
                onConfirm={handleConfirmEmailToggle}
                isPending={toggleMfaMutation.isPending}
                error={emailMfaError}
            />

            <TotpSetupWizardModal
                isOpen={isTotpSetupOpen}
                onClose={() => setIsTotpSetupOpen(false)}
                onActivated={onFeedback}
            />

            <RegenerateRecoveryCodesModal
                isOpen={isRegenCodesOpen}
                accountEmail={user.email}
                onClose={() => setIsRegenCodesOpen(false)}
                onSuccess={onFeedback}
            />

            <DisableTotpModal
                isOpen={isDisableTotpOpen}
                onClose={() => setIsDisableTotpOpen(false)}
                onDisabled={onFeedback}
            />
        </>
    );
}
