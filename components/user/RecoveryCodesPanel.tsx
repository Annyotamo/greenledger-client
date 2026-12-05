"use client";

import { useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";

interface RecoveryCodesPanelProps {
    codes: string[];
    accountEmail?: string;
    title?: string;
    subtitle?: string;
    onDone: () => void;
    doneLabel?: string;
}

/**
 * One-time display for backup recovery codes (shown after TOTP confirmation or regeneration).
 * Enforces copy/download options and explicit user acknowledgment before dismissal.
 */
export function RecoveryCodesPanel({
    codes,
    accountEmail,
    title = "Save Your Backup Recovery Codes",
    subtitle = "Each code can only be used once if you lose access to your authenticator app. Store them in a secure password manager or print them — they will never be shown again.",
    onDone,
    doneLabel = "Done",
}: RecoveryCodesPanelProps) {
    const [copied, setCopied] = useState(false);
    const [acknowledged, setAcknowledged] = useState(false);

    const handleCopyAll = async () => {
        if (codes.length === 0) return;
        await navigator.clipboard.writeText(codes.join("\n"));
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
    };

    const handleDownloadTxt = () => {
        const lines = [
            "GreenLedger™ ESG Platform — Authenticator Backup Recovery Codes",
            accountEmail ? `Account: ${accountEmail}` : "",
            `Generated: ${new Date().toISOString()}`,
            "",
            "Keep these single-use recovery codes in a safe place:",
            ...codes.map((c, idx) => `${String(idx + 1).padStart(2, " ")}. ${c}`),
            "",
        ].filter(Boolean);

        const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "recovery-codes.txt";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-4">
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 flex items-start gap-2.5 text-xs text-amber-900">
                <MaterialIcon name="warning" size="sm" className="text-amber-700 shrink-0 mt-0.5" />
                <div>
                    <p className="font-semibold">{title}</p>
                    <p className="mt-0.5 text-amber-900/85 leading-relaxed">{subtitle}</p>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-3.5">
                {codes.map((code, index) => (
                    <div
                        key={code}
                        className="flex items-center justify-between rounded border border-outline-variant/70 bg-surface-container-lowest px-2.5 py-1.5 font-mono text-xs font-semibold text-primary tabular-nums">
                        <span className="text-[10px] text-on-surface-variant font-normal">{index + 1}.</span>
                        <span className="select-all tracking-wider">{code}</span>
                    </div>
                ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
                <Button type="button" variant="secondary" size="sm" onClick={handleCopyAll} className="flex-1">
                    <MaterialIcon name={copied ? "check" : "content_copy"} size="xs" />
                    <span>{copied ? "Copied All Codes" : "Copy All"}</span>
                </Button>
                <Button type="button" variant="secondary" size="sm" onClick={handleDownloadTxt} className="flex-1">
                    <MaterialIcon name="download" size="xs" />
                    <span>Download recovery-codes.txt</span>
                </Button>
            </div>

            <label className="flex items-start gap-2.5 rounded-lg border border-outline-variant bg-surface-container-low/60 p-3 cursor-pointer select-none">
                <input
                    type="checkbox"
                    checked={acknowledged}
                    onChange={(e) => setAcknowledged(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-outline-variant text-secondary focus:ring-secondary"
                />
                <span className="font-sans text-xs font-medium text-on-surface leading-relaxed">
                    I have saved these recovery codes in a safe place
                </span>
            </label>

            <div className="flex justify-end pt-1">
                <Button type="button" variant="primary" size="md" disabled={!acknowledged} onClick={onDone}>
                    <MaterialIcon name="check_circle" size="xs" />
                    <span>{doneLabel}</span>
                </Button>
            </div>
        </div>
    );
}
