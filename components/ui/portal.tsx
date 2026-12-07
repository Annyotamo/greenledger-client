"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface PortalProps {
    children: ReactNode;
    /** Optional lock on document.body scrolling while mounted (default: false) */
    lockScroll?: boolean;
    /** Optional Escape key handler while mounted */
    onEscape?: () => void;
}

/**
 * SSR-safe React Portal that mounts children directly into `document.body`.
 * Prevents `fixed inset-0` modals and drawers from being clipped by ancestor
 * `transform`, `filter`, or `backdrop-filter` containing blocks.
 */
export function Portal({ children, lockScroll = false, onEscape }: PortalProps) {
    const isClient = useSyncExternalStore(
        emptySubscribe,
        getClientSnapshot,
        getServerSnapshot,
    );

    useEffect(() => {
        if (!isClient || !lockScroll) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [isClient, lockScroll]);

    useEffect(() => {
        if (!isClient || !onEscape) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") onEscape();
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [isClient, onEscape]);

    if (!isClient) return null;
    return createPortal(children, document.body);
}
