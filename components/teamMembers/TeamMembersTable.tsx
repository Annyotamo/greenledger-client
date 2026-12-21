"use client";

import { useState } from "react";
import Link from "next/link";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { TableSkeletonRows } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Authorize } from "@/components/rbac/Authorize";
import { useResetUserTotpMfa } from "@/lib/teamMembers/hooks";
import type { TeamMember } from "@/lib/teamMembers/types";
import { getErrorMessage } from "@/lib/utils/error";
import { ManagePermissionsDrawer } from "./ManagePermissionsDrawer";

function getStatusVariant(status: string) {
    switch (status) {
        case "ACTIVE":
            return "active";
        case "PENDING_VERIFICATION":
            return "tag";
        case "INACTIVE":
        case "SUSPENDED":
            return "negative";
        default:
            return "neutral";
    }
}

function getRoleBadge(role: string) {
    switch (role) {
        case "TENANT_OWNER":
        case "TENANT_ADMIN":
            return (
                <span className="inline-flex items-center rounded-md border border-purple-500/30 bg-purple-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-purple-700">
                    {role}
                </span>
            );
        case "ESG_TEAM":
            return (
                <span className="inline-flex items-center rounded-md border border-emerald-600/30 bg-emerald-600/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
                    {role}
                </span>
            );
        case "FACILITY_HEAD":
            return (
                <span className="inline-flex items-center rounded-md border border-teal-600/30 bg-teal-600/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-teal-800">
                    {role}
                </span>
            );
        case "AUDITOR":
            return (
                <span className="inline-flex items-center rounded-md border border-blue-600/30 bg-blue-600/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-800">
                    {role}
                </span>
            );
        default:
            return (
                <span className="inline-flex items-center rounded-md border border-outline-variant bg-surface-container-high px-2 py-0.5 font-mono text-[11px] font-semibold text-on-surface-variant">
                    {role}
                </span>
            );
    }
}

function formatDate(dateString: string | null) {
    if (!dateString) return "Never";
    const d = new Date(dateString);
    return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric" }).format(d);
}

export function TeamMembersTable({
    members,
    isLoading = false,
    isError = false,
}: {
    members: TeamMember[];
    isLoading?: boolean;
    isError?: boolean;
}) {
    const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);
    const [resetTarget, setResetTarget] = useState<TeamMember | null>(null);
    const [resetError, setResetError] = useState<string | null>(null);
    const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);
    const resetTotpMutation = useResetUserTotpMfa();

    const handleConfirmTotpReset = async () => {
        if (!resetTarget) return;
        setResetError(null);
        try {
            const updated = await resetTotpMutation.mutateAsync(resetTarget.id);
            setResetSuccessMessage(`Authenticator MFA has been reset for ${updated.email}.`);
            setResetTarget(null);
            setTimeout(() => setResetSuccessMessage(null), 5000);
        } catch (err) {
            setResetError(getErrorMessage(err, "Failed to reset Authenticator MFA."));
        }
    };

    if (isLoading) {
        return (
            <Card>
                <CardHeader tone="flat">
                    <div className="flex items-center gap-2.5">
                        <MaterialIcon name="group" size="sm" className="text-primary" />
                        <h3 className="text-headline-sm font-semibold uppercase tracking-tight text-primary">
                            Team Members
                        </h3>
                    </div>
                </CardHeader>
                <div className="overflow-x-auto">
                    <Table>
                        <TableBody>
                            <TableSkeletonRows rows={5} columns={6} cellClassName="py-3.5 px-4" />
                        </TableBody>
                    </Table>
                </div>
            </Card>
        );
    }

    if (isError) {
        return (
            <Card>
                <CardHeader tone="flat">
                    <div className="flex items-center gap-2.5">
                        <MaterialIcon name="group" size="sm" className="text-primary" />
                        <h3 className="text-headline-sm font-semibold uppercase tracking-tight text-primary">
                            Team Members
                        </h3>
                    </div>
                </CardHeader>
                <div className="p-card-padding text-center text-error">Failed to load team members.</div>
            </Card>
        );
    }

    if (members.length === 0) {
        return (
            <Card>
                <CardHeader tone="flat">
                    <div className="flex items-center gap-2.5">
                        <MaterialIcon name="group" size="sm" className="text-primary" />
                        <h3 className="text-headline-sm font-semibold uppercase tracking-tight text-primary">
                            Team Members
                        </h3>
                    </div>
                </CardHeader>
                <div className="p-card-padding text-center text-on-surface-variant">No team members found.</div>
            </Card>
        );
    }

    return (
        <>
            {resetSuccessMessage && (
                <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-secondary/30 bg-secondary/10 px-4 py-3 text-xs font-semibold text-secondary">
                    <div className="flex items-center gap-2">
                        <MaterialIcon name="check_circle" size="sm" />
                        <span>{resetSuccessMessage}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setResetSuccessMessage(null)}
                        aria-label="Dismiss notification"
                        className="rounded p-0.5 hover:bg-secondary/10 cursor-pointer">
                        <MaterialIcon name="close" size="xs" />
                    </button>
                </div>
            )}

            <Card className="flex flex-col">
                <CardHeader tone="flat">
                    <div className="flex items-center gap-2.5">
                        <MaterialIcon name="group" size="sm" className="text-primary" />
                        <h3 className="font-display text-headline-sm font-semibold uppercase tracking-tight text-primary">
                            Team Members
                        </h3>
                    </div>
                </CardHeader>
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent">
                                <TableHead>Name</TableHead>
                                <TableHead>Role</TableHead>
                                <TableHead>Permissions</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>MFA</TableHead>
                                <TableHead>Verified</TableHead>
                                <TableHead>Last Login</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {members.map((m) => {
                                const overrideCount = m.customPermissions
                                    ? Object.keys(m.customPermissions).length
                                    : 0;

                                return (
                                    <TableRow key={m.id}>
                                        <TableCell>
                                            <div className="space-y-0.5">
                                                <p className="font-sans font-semibold text-primary">{m.fullName}</p>
                                                <p className="font-sans text-[12px] text-on-surface-variant">{m.email}</p>
                                            </div>
                                        </TableCell>

                                        <TableCell>{getRoleBadge(m.role)}</TableCell>

                                        <TableCell>
                                            {m.role === "TENANT_OWNER" || m.role === "TENANT_ADMIN" ? (
                                                <Badge variant="tag" size="sm" className="bg-purple-500/10 text-purple-700 border-purple-500/30 font-mono">
                                                    Full Admin
                                                </Badge>
                                            ) : overrideCount > 0 ? (
                                                <Badge variant="tag" size="sm" className="bg-amber-500/10 text-amber-800 border-amber-500/30 font-mono">
                                                    Custom ({overrideCount})
                                                </Badge>
                                            ) : (
                                                <Badge variant="neutral" size="sm" className="font-mono">
                                                    Default Matrix
                                                </Badge>
                                            )}
                                        </TableCell>

                                        <TableCell>
                                            <Badge variant={getStatusVariant(m.userStatus)} size="md">
                                                {m.userStatus.replaceAll("_", " ")}
                                            </Badge>
                                        </TableCell>

                                        <TableCell>
                                            <div className="flex flex-wrap items-center gap-1">
                                                {m.totpEnabled && (
                                                    <span className="inline-flex items-center gap-1 rounded-md border border-secondary/30 bg-secondary/10 px-2 py-0.5 font-sans text-[11px] font-semibold text-secondary">
                                                        <MaterialIcon name="qr_code_2" size="xs" />
                                                        Authenticator
                                                    </span>
                                                )}
                                                {m.mfaEnabled && (
                                                    <span className="inline-flex items-center gap-1 rounded-md border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 font-sans text-[11px] font-semibold text-blue-700">
                                                        <MaterialIcon name="mail" size="xs" />
                                                        Email OTP
                                                    </span>
                                                )}
                                                {!m.totpEnabled && !m.mfaEnabled && (
                                                    <Badge variant="neutral" size="sm">
                                                        None
                                                    </Badge>
                                                )}
                                            </div>
                                        </TableCell>

                                        <TableCell>
                                            <Badge variant={m.isVerified ? "positive" : "negative"} size="md">
                                                {m.isVerified ? "Verified" : "Unverified"}
                                            </Badge>
                                        </TableCell>

                                        <TableCell className="font-sans text-xs text-on-surface-variant tabular-nums">
                                            {formatDate(m.lastLoginAt)}
                                        </TableCell>

                                        <TableCell className="text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                {m.totpEnabled && (
                                                    <Authorize
                                                        feature="team_members"
                                                        level="admin"
                                                        disabledTooltip="Requires Admin permission on Team Members">
                                                        <Button
                                                            type="button"
                                                            variant="danger"
                                                            size="sm"
                                                            onClick={() => {
                                                                setResetError(null);
                                                                setResetTarget(m);
                                                            }}
                                                            className="text-xs h-7.5 px-2.5 border border-error/25">
                                                            <MaterialIcon name="phonelink_erase" size="xs" />
                                                            Reset TOTP
                                                        </Button>
                                                    </Authorize>
                                                )}

                                                <Authorize
                                                    feature="team_members"
                                                    level="admin"
                                                    disabledTooltip="Requires Admin permission on Team Members">
                                                    <Button
                                                        type="button"
                                                        variant="secondary"
                                                        size="sm"
                                                        onClick={() => setSelectedMember(m)}
                                                        className="text-xs h-7.5 px-2.5">
                                                        <MaterialIcon name="tune" size="xs" />
                                                        Permissions
                                                    </Button>
                                                </Authorize>

                                                <Link
                                                    href={`mailto:${m.email}`}
                                                    className="inline-flex items-center text-on-surface-variant hover:text-primary transition-colors p-1"
                                                    title={`Email ${m.email}`}>
                                                    <MaterialIcon name="mail" size="sm" />
                                                </Link>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </div>
            </Card>

            <ManagePermissionsDrawer
                member={selectedMember}
                isOpen={!!selectedMember}
                onClose={() => setSelectedMember(null)}
            />

            <Modal
                isOpen={!!resetTarget}
                onClose={() => {
                    if (!resetTotpMutation.isPending) {
                        setResetTarget(null);
                        setResetError(null);
                    }
                }}
                maxWidthClass="max-w-md">
                {resetTarget && (
                    <>
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-error/10 text-error">
                                    <MaterialIcon name="phonelink_erase" size="md" />
                                </div>
                                <div>
                                    <h3 className="font-display text-headline-sm font-bold text-primary">
                                        Reset Authenticator MFA
                                    </h3>
                                    <p className="font-sans text-xs text-on-surface-variant">
                                        Admin device-loss recovery
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setResetTarget(null)}
                                disabled={resetTotpMutation.isPending}
                                aria-label="Close dialog"
                                className="rounded-lg p-1 text-on-surface-variant transition hover:bg-surface-container-high cursor-pointer">
                                <MaterialIcon name="close" size="sm" />
                            </button>
                        </div>

                        <div className="mt-4 space-y-3 font-sans text-xs leading-relaxed text-on-surface-variant">
                            <p>
                                Are you sure you want to reset Authenticator App (TOTP) MFA for{" "}
                                <strong className="text-primary">{resetTarget.fullName}</strong> ({resetTarget.email})?
                            </p>
                            <div className="rounded-lg border border-error/25 bg-error/5 p-3 text-on-surface-variant">
                                This will permanently delete their TOTP secret and all backup recovery codes, revoke pending MFA login sessions, log an audit entry, and notify the user by email and in-app alert.
                            </div>
                        </div>

                        {resetError && (
                            <div className="mt-4 rounded-lg border border-error/30 bg-error/10 p-2.5 text-xs font-medium text-error flex items-start gap-2">
                                <MaterialIcon name="error" size="xs" className="mt-0.5 shrink-0" />
                                <span>{resetError}</span>
                            </div>
                        )}

                        <div className="mt-5 flex items-center justify-end gap-3">
                            <Button
                                type="button"
                                variant="secondary"
                                size="md"
                                onClick={() => setResetTarget(null)}
                                disabled={resetTotpMutation.isPending}>
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="primary"
                                size="md"
                                onClick={handleConfirmTotpReset}
                                disabled={resetTotpMutation.isPending}
                                className="bg-error hover:opacity-90">
                                {resetTotpMutation.isPending ? "Resetting..." : "Reset Authenticator MFA"}
                            </Button>
                        </div>
                    </>
                )}
            </Modal>
        </>
    );
}
