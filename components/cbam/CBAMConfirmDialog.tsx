"use client";

import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

interface CBAMConfirmDialogProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => Promise<void> | void;
    title: string;
    description: string;
    confirmLabel?: string;
    cancelLabel?: string;
    isPending?: boolean;
    errorMessage?: string | null;
}

export function CBAMConfirmDialog({
    isOpen,
    onClose,
    onConfirm,
    title,
    description,
    confirmLabel = "Delete",
    cancelLabel = "Cancel",
    isPending = false,
    errorMessage,
}: CBAMConfirmDialogProps) {
    return (
        <Modal
            isOpen={isOpen}
            onClose={isPending ? () => {} : onClose}
            maxWidthClass="max-w-md"
            closeOnEscape={!isPending}
            closeOnBackdrop={!isPending}>
            <div className="space-y-4 font-sans">
                <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-error-container text-error border border-error/20">
                        <MaterialIcon name="warning" size="md" />
                    </div>
                    <div className="space-y-1">
                        <h3 className="font-display text-base font-bold text-slate-900">{title}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{description}</p>
                    </div>
                </div>

                {errorMessage && (
                    <div
                        role="alert"
                        className="flex items-center gap-2 rounded-lg border border-error/30 bg-error-container/70 px-3 py-2 text-xs text-on-error-container">
                        <MaterialIcon name="error" size="xs" />
                        <span>{errorMessage}</span>
                    </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/40">
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={onClose}
                        disabled={isPending}>
                        {cancelLabel}
                    </Button>
                    <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={onConfirm}
                        disabled={isPending}
                        className="bg-error text-white! hover:bg-error/90 gap-1.5 px-3.5">
                        <MaterialIcon name="delete" size="xs" />
                        <span>{isPending ? "Deleting..." : confirmLabel}</span>
                    </Button>
                </div>
            </div>
        </Modal>
    );
}
