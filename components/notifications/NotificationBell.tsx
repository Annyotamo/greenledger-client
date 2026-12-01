"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { useNotificationStore } from "@/stores/notification-store";
import { NotificationPopover } from "./NotificationPopover";
import { cn } from "@/lib/utils/cn";

export function NotificationBell() {
    const [isOpen, setIsOpen] = useState(false);
    const bellRef = useRef<HTMLDivElement>(null);
    const unreadCount = useNotificationStore((s) => s.unreadCount);

    const hasUnread = Boolean(unreadCount && unreadCount > 0);
    const displayCount = unreadCount ? (unreadCount > 99 ? "99+" : unreadCount) : 0;

    // Click outside or Escape to close popover
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (bellRef.current && !bellRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setIsOpen(false);
            }
        }

        if (isOpen) {
            document.addEventListener("mousedown", handleClickOutside);
            document.addEventListener("keydown", handleKeyDown);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen]);

    return (
        <div ref={bellRef} className="relative inline-block text-left">
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                className={cn(
                    "relative inline-flex h-10 w-10 items-center justify-center rounded-full transition-all duration-150 cursor-pointer select-none active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                    isOpen
                        ? "bg-surface-container-high text-primary ring-1 ring-outline-variant shadow-2xs"
                        : "text-on-surface-variant hover:bg-surface-container-high hover:text-primary hover:ring-1 hover:ring-outline-variant/60",
                )}
                title="Notifications"
                aria-expanded={isOpen}
                aria-haspopup="true"
                aria-label={`Notifications ${hasUnread ? `(${displayCount} unread)` : ""}`}>
                <MaterialIcon name="notifications" size="lg" filled={isOpen} />

                {/* Unread Badge */}
                {hasUnread && (
                    <span className="absolute right-1 top-1 flex items-center justify-center pointer-events-none">
                        <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 font-mono text-[10px] font-bold leading-none text-white shadow-xs ring-2 ring-surface tabular-nums">
                            {displayCount}
                        </span>
                    </span>
                )}
            </button>

            {/* Dropdown Popover */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={{ duration: 0.16, ease: "easeOut" }}
                        className="absolute right-0 top-full mt-2.5 z-50">
                        <NotificationPopover onClose={() => setIsOpen(false)} />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
