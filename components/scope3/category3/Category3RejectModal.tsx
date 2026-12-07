"use client";

import { useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Portal } from "@/components/ui/portal";

interface Category3RejectModalProps {
    isOpen: boolean;
    title: string;
    onClose: () => void;
    onConfirm: (reason: string) => Promise<void>;
    isSubmitting: boolean;
}

export function Category3RejectModal({
    isOpen,
    title,
    onClose,
    onConfirm,
    isSubmitting,
}: Category3RejectModalProps) {
    const [reason, setReason] = useState("");
    const [error, setError] = useState("");

    if (!isOpen) return null;

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!reason.trim()) {
            setError("Please provide a rejection reason.");
            return;
        }
        setError("");
        await onConfirm(reason.trim());
        setReason("");
    }

    return (
        <Portal lockScroll onEscape={onClose}>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md" onClick={onClose} />

            <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-2xl z-10 p-6 space-y-4 my-auto">
                <div className="flex items-center gap-3 text-error">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-error-container/40">
                        <MaterialIcon name="warning" size="md" />
                    </div>
                    <div>
                        <h3 className="font-display text-lg font-bold tracking-tight text-primary">{title}</h3>
                        <p className="font-sans text-xs text-on-surface-variant font-medium">Reviewer Rejection Action</p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block font-sans text-xs font-semibold text-primary mb-1">
                            Rejection Reason <span className="text-error">*</span>
                        </label>
                        <textarea
                            rows={3}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="e.g. Fuel consumption quantity or grid meter evidence is missing..."
                            className="w-full rounded-lg border border-outline-variant bg-white px-3 py-2 font-sans text-sm text-primary focus:outline-none focus:ring-1 focus:ring-error"
                        />
                        {error && <p className="font-sans text-xs text-error font-medium mt-1">{error}</p>}
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                        <Button type="button" variant="secondary" size="md" onClick={onClose} disabled={isSubmitting}>
                            Cancel
                        </Button>
                        <Button type="submit" variant="danger" size="md" disabled={isSubmitting}>
                            {isSubmitting ? "Rejecting..." : "Confirm Rejection"}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
        </Portal>
    );
}
