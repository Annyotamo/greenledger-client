"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils/cn";

function emptySubscribe() {
    return () => {};
}

interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    children: ReactNode;
    maxWidthClass?: string;
    closeOnEscape?: boolean;
    closeOnBackdrop?: boolean;
    className?: string;
}

/**
 * Portal-based Clarity ESG modal dialog with body scroll lock and Escape handling.
 */
export function Modal({
    isOpen,
    onClose,
    children,
    maxWidthClass = "max-w-md",
    closeOnEscape = true,
    closeOnBackdrop = true,
    className,
}: ModalProps) {
    const isMounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

    useEffect(() => {
        if (!isOpen) return;
        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = originalOverflow;
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen || !closeOnEscape) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, closeOnEscape, onClose]);

    if (!isOpen || !isMounted) return null;

    return createPortal(
        <AnimatePresence>
            <div
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto"
                onMouseDown={(e) => {
                    if (closeOnBackdrop && e.target === e.currentTarget) {
                        onClose();
                    }
                }}>
                <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 8 }}
                    transition={{ duration: 0.16, ease: "easeOut" }}
                    role="dialog"
                    aria-modal="true"
                    className={cn(
                        "w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-2xl my-auto",
                        maxWidthClass,
                        className,
                    )}>
                    {children}
                </motion.div>
            </div>
        </AnimatePresence>,
        document.body,
    );
}
