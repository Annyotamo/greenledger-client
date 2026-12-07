"use client";

import Link from "next/link";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { useCbamWorkspace } from "@/lib/cbam/hooks";
import { useCbamInstallationActions } from "./useCbamActions";

interface CBAMHeaderProps {
    onOpenStreamModal?: () => void;
}

export function CBAMHeader({ onOpenStreamModal }: CBAMHeaderProps) {
    const { canWrite, selectedInstallation } = useCbamWorkspace();
    const { isExporting, handleExportExcel } = useCbamInstallationActions();

    return (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-outline-variant/40 pb-4">
            <div className="space-y-1">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary tracking-tight">
                    Carbon Border Adjustment Mechanism (CBAM)
                </h1>
                <p className="font-sans text-xs text-slate-500 max-w-3xl leading-relaxed">
                    Official EU CBAM Communication Template reporting. Manage industrial installation profiles (Sheet A_InstData), configure production processes, bubble precursors, and account for direct emissions across Combustion and Mass Balance source streams (Sheet B_EmInst).
                </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {selectedInstallation && (
                    <Button
                        variant="secondary"
                        size="md"
                        onClick={() => handleExportExcel(selectedInstallation)}
                        disabled={isExporting}
                        className="gap-2 font-sans text-xs font-semibold shadow-2xs">
                        <MaterialIcon name="file_download" size="sm" />
                        <span>{isExporting ? "Exporting..." : "Export EU Template (.xlsx)"}</span>
                    </Button>
                )}

                {canWrite && onOpenStreamModal && selectedInstallation && (
                    <Button
                        variant="primary"
                        size="md"
                        onClick={onOpenStreamModal}
                        className="gap-2 font-sans text-xs font-semibold shadow-sm">
                        <MaterialIcon name="add" size="sm" />
                        <span>Add Source Stream</span>
                    </Button>
                )}

                {canWrite && !selectedInstallation && (
                    <Link href="/tenant-cbam/installation?mode=create">
                        <Button variant="primary" size="md" className="gap-2 font-sans text-xs font-semibold shadow-sm">
                            <MaterialIcon name="domain" size="sm" />
                            <span>Setup Installation Profile</span>
                        </Button>
                    </Link>
                )}
            </div>
        </div>
    );
}
