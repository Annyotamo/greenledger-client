"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { useCbamWorkspace } from "@/lib/cbam/hooks";
import type { CBAMInstallationResponse } from "@/lib/cbam/types";
import { cn } from "@/lib/utils/cn";
import { CBAMConfirmDialog } from "./CBAMConfirmDialog";
import { useCbamInstallationActions } from "./useCbamActions";

const NAV_TABS: Array<{
    label: string;
    href: string;
    icon: string;
    sheet?: string;
}> = [
    { label: "Overview", href: "/tenant-cbam", icon: "dashboard" },
    { sheet: "A", label: "Installation", href: "/tenant-cbam/installation", icon: "domain" },
    { sheet: "B", label: "Emissions", href: "/tenant-cbam/source-streams", icon: "tune" },
    { sheet: "C", label: "Balance", href: "/tenant-cbam/emissions-energy", icon: "balance" },
    { sheet: "D", label: "Processes", href: "/tenant-cbam/processes", icon: "precision_manufacturing" },
    { sheet: "E", label: "Precursors", href: "/tenant-cbam/precursors", icon: "local_shipping" },
    { sheet: "F", label: "Tools", href: "/tenant-cbam/tools", icon: "calculate" },
    { label: "Summary & Products", href: "/tenant-cbam/summary", icon: "summarize" },
    { label: "Catalog", href: "/tenant-cbam/catalog", icon: "menu_book" },
];

export function CBAMNavbar() {
    const pathname = usePathname();
    const {
        canWrite,
        installations,
        selectedInstallation,
        setViewedInstallationId,
    } = useCbamWorkspace();

    const {
        isExporting,
        isActivating,
        isDeletingInstallation,
        installationToDelete,
        deleteInstallationError,
        closeDeleteDialog,
        handleExportExcel,
        handleActivateInstallation,
        requestDeleteInstallation,
        confirmDeleteInstallation,
    } = useCbamInstallationActions();

    const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
    const switcherRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isSwitcherOpen) return;
        function handleClickOutside(event: MouseEvent) {
            if (switcherRef.current && !switcherRef.current.contains(event.target as Node)) {
                setIsSwitcherOpen(false);
            }
        }
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") setIsSwitcherOpen(false);
        }
        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isSwitcherOpen]);

    async function handleSelectInstallation(inst: CBAMInstallationResponse) {
        if (canWrite) {
            if (!inst.is_active) {
                await handleActivateInstallation(inst);
            } else {
                setViewedInstallationId(null);
            }
        } else {
            setViewedInstallationId(inst.id);
        }
        setIsSwitcherOpen(false);
    }

    return (
        <>
            <div className="sticky top-16 z-30 w-[calc(100%+2*var(--spacing-gutter))] -mx-gutter -mt-6 mb-6 border-b border-outline-variant/50 bg-surface-container/80 backdrop-blur-xl shadow-xs transition-all duration-200">
                <div className="mx-auto max-w-[1400px] px-4 sm:px-6">
                    <div className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-outline-variant/30">
                        <div className="flex flex-wrap items-center gap-3">
                            <Link href="/tenant-cbam" className="flex items-center gap-2 group">
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700/10 text-emerald-800 border border-emerald-700/20 transition-transform group-hover:scale-105">
                                    <MaterialIcon name="verified" size="sm" className="text-emerald-800" />
                                </div>
                                <div className="flex flex-col">
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-xs font-bold text-primary tracking-tight font-display">
                                            EU CBAM Declaration
                                        </h2>
                                        <span className="rounded bg-emerald-100/70 border border-emerald-300/60 px-1.5 py-0.2 font-sans text-[10px] font-bold text-emerald-900 uppercase tracking-wider">
                                            EU 2023/956
                                        </span>
                                        {!canWrite && (
                                            <span className="rounded bg-slate-100 border border-slate-300 px-1.5 py-0.2 font-sans text-[10px] font-semibold text-slate-700">
                                                Read-Only
                                            </span>
                                        )}
                                    </div>
                                    <p className="font-sans text-[11px] text-slate-500 truncate max-w-[260px] sm:max-w-sm">
                                        {selectedInstallation
                                            ? `${selectedInstallation.installation_name_english} (${selectedInstallation.unlocode || selectedInstallation.country})`
                                            : installations.length > 0
                                                ? `No active installation (${installations.length} saved)`
                                                : "Industrial Installation Template"}
                                    </p>
                                </div>
                            </Link>

                            {/* Multi-Installation Switcher */}
                            {installations.length > 0 && (
                                <div ref={switcherRef} className="relative">
                                    <button
                                        type="button"
                                        onClick={() => setIsSwitcherOpen((prev) => !prev)}
                                        aria-expanded={isSwitcherOpen}
                                        className="flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 font-sans text-xs font-medium text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer">
                                        <MaterialIcon name="swap_horiz" size="xs" className="text-emerald-800" />
                                        <span className="hidden md:inline">
                                            Installations ({installations.length})
                                        </span>
                                        {selectedInstallation && (
                                            <span
                                                className={cn(
                                                    "rounded px-1.5 py-0.2 text-[10px] font-bold",
                                                    selectedInstallation.is_active
                                                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                                        : "bg-slate-100 text-slate-600 border border-slate-200",
                                                )}>
                                                {selectedInstallation.is_active ? "Active" : "Inactive"}
                                            </span>
                                        )}
                                        <MaterialIcon
                                            name={isSwitcherOpen ? "expand_less" : "expand_more"}
                                            size="xs"
                                            className="text-slate-500"
                                        />
                                    </button>

                                    {isSwitcherOpen && (
                                        <div className="absolute left-0 top-full mt-2 w-80 sm:w-96 rounded-xl border border-outline-variant bg-surface-container-lowest p-2 shadow-xl z-50">
                                            <div className="flex items-center justify-between px-2 py-1.5 border-b border-outline-variant/40 mb-1.5">
                                                <span className="font-sans text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                    {canWrite ? "Switch Active Installation" : "Inspect Installation (Read-Only)"}
                                                </span>
                                                {canWrite && (
                                                    <Link
                                                        href="/tenant-cbam/installation?mode=create"
                                                        onClick={() => setIsSwitcherOpen(false)}
                                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:underline">
                                                        <MaterialIcon name="add" size="xs" />
                                                        <span>New</span>
                                                    </Link>
                                                )}
                                            </div>

                                            <div className="max-h-64 overflow-y-auto space-y-1">
                                                {installations.map((inst) => {
                                                    const isSelected = selectedInstallation?.id === inst.id;
                                                    return (
                                                        <div
                                                            key={inst.id}
                                                            className={cn(
                                                                "flex items-center justify-between gap-2 rounded-lg p-2 transition-colors border",
                                                                isSelected
                                                                    ? "bg-emerald-50/70 border-emerald-300/70"
                                                                    : "bg-white border-transparent hover:bg-surface-container-low",
                                                            )}>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleSelectInstallation(inst)}
                                                                disabled={isActivating}
                                                                className="flex-1 text-left min-w-0 cursor-pointer disabled:opacity-60">
                                                                <div className="flex items-center gap-1.5">
                                                                    <span className="font-semibold text-xs text-slate-900 truncate">
                                                                        {inst.installation_name_english}
                                                                    </span>
                                                                    {inst.is_active && (
                                                                        <span className="shrink-0 rounded bg-emerald-100 border border-emerald-300 px-1.5 py-0.2 text-[9px] font-bold text-emerald-900">
                                                                            Active
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <p className="text-[10px] text-slate-500 tabular-nums mt-0.5 truncate">
                                                                    {inst.unlocode} · {inst.country} · {inst.start_date} to {inst.end_date}
                                                                </p>
                                                            </button>

                                                            {canWrite && (
                                                                <div className="flex items-center gap-1 shrink-0">
                                                                    {!inst.is_active && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleSelectInstallation(inst)}
                                                                            disabled={isActivating}
                                                                            title="Set Active"
                                                                            className="rounded px-2 py-1 text-[10px] font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer">
                                                                            Activate
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setIsSwitcherOpen(false);
                                                                            requestDeleteInstallation(inst);
                                                                        }}
                                                                        title={`Delete ${inst.installation_name_english}`}
                                                                        className="p-1 rounded text-slate-400 hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer">
                                                                        <MaterialIcon name="delete" size="xs" />
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {selectedInstallation && (
                            <div className="flex items-center gap-2 self-start sm:self-auto">
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => handleExportExcel(selectedInstallation)}
                                    disabled={isExporting}
                                    className="gap-1.5 font-sans text-xs font-semibold text-emerald-900 border-emerald-200 bg-emerald-50 hover:bg-emerald-100">
                                    <MaterialIcon name="file_download" size="sm" className="text-emerald-800" />
                                    <span>{isExporting ? "Exporting..." : "Download Official .XLSX"}</span>
                                </Button>
                            </div>
                        )}
                    </div>

                    {/* Navigation Tabs */}
                    <nav
                        aria-label="CBAM workbook sections"
                        className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1.5">
                        {NAV_TABS.map((tab) => {
                            const isActive = pathname === tab.href;
                            return (
                                <Link
                                    key={tab.href}
                                    href={tab.href}
                                    className={cn(
                                        "group flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 font-sans text-[11.5px] border transition-all duration-150",
                                        isActive
                                            ? "bg-surface-container-lowest border-outline-variant/60 font-semibold text-primary shadow-2xs"
                                            : "border-transparent font-medium text-on-surface-variant hover:bg-surface-container-lowest/70 hover:text-on-surface hover:border-outline-variant/30",
                                    )}>
                                    {tab.sheet ? (
                                        <span
                                            className={cn(
                                                "inline-flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-bold leading-none transition-colors",
                                                isActive
                                                    ? "bg-emerald-700 text-white"
                                                    : "bg-surface-container-high text-on-surface-variant group-hover:bg-emerald-100 group-hover:text-emerald-900",
                                            )}>
                                            {tab.sheet}
                                        </span>
                                    ) : (
                                        <MaterialIcon
                                            name={tab.icon}
                                            size="sm"
                                            className={cn(
                                                "!text-[15px]",
                                                isActive ? "text-emerald-700" : "text-on-surface-variant",
                                            )}
                                        />
                                    )}
                                    <span>{tab.label}</span>
                                </Link>
                            );
                        })}
                    </nav>
                </div>
            </div>

            <CBAMConfirmDialog
                isOpen={Boolean(installationToDelete)}
                onClose={closeDeleteDialog}
                onConfirm={confirmDeleteInstallation}
                title="Delete CBAM Installation?"
                description={
                    installationToDelete
                        ? `Soft-delete "${installationToDelete.installation_name_english}" (${installationToDelete.unlocode})? ${
                              installationToDelete.is_active
                                  ? "Because this is currently the active installation, you will need to activate another saved profile or create a new one afterwards."
                                  : "Audit history will remain preserved."
                          }`
                        : ""
                }
                confirmLabel="Delete Installation"
                isPending={isDeletingInstallation}
                errorMessage={deleteInstallationError}
            />
        </>
    );
}
