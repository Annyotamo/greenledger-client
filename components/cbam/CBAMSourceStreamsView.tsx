"use client";

import { useState } from "react";
import Link from "next/link";
import { AiAssistantFAB } from "@/components/dashboard/AiAssistantFAB";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import {
    useCbamCemsSources,
    useCbamSourceStreams,
    useCbamSourceStreamsSummary,
    useCbamWorkspace,
} from "@/lib/cbam/hooks";
import { CBAMCemsSection } from "./CBAMCemsSection";
import { CBAMConfirmDialog } from "./CBAMConfirmDialog";
import { CBAMKpiCards } from "./CBAMKpiCards";
import { CBAMNavbar } from "./CBAMNavbar";
import { CBAMSourceStreamModal } from "./CBAMSourceStreamModal";
import { CBAMSourceStreamsTable } from "./CBAMSourceStreamsTable";
import { CBAMStatusBanner } from "./CBAMStatusBanner";
import { useCbamSourceStreamController } from "./useCbamActions";

export function CBAMSourceStreamsView() {
    const {
        canWrite,
        selectedInstallation,
        isLoading: loadingInst,
        error: workspaceError,
    } = useCbamWorkspace();
    const installationId = selectedInstallation?.id || "";

    const { data: streams = [], isLoading: loadingStreams } = useCbamSourceStreams(installationId);
    const { data: cemsSources = [] } = useCbamCemsSources(installationId);
    const { data: summary = null } = useCbamSourceStreamsSummary(installationId);
    const [activeSection, setActiveSection] = useState<"streams" | "cems">("streams");

    const streamController = useCbamSourceStreamController(installationId, streams, canWrite);

    return (
        <div className="relative mx-auto max-w-[1400px] space-y-6 pb-12 font-sans">
            <CBAMNavbar />

            <CBAMStatusBanner queryErrorMessage={workspaceError?.message ?? null} />

            {/* Header */}
            <div className="flex flex-col gap-2 border-b border-outline-variant/40 pb-4">
                <div className="flex items-center gap-2 font-sans text-xs text-slate-500 font-medium">
                    <Link href="/tenant-cbam" className="hover:text-primary transition-colors">
                        EU CBAM Declaration
                    </Link>
                    <span>/</span>
                    <span className="text-secondary font-semibold">
                        Sheet B_EmInst (Source Streams)
                    </span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary tracking-tight">
                    Source Streams & Emission Calculations
                </h1>
                <p className="font-sans text-xs text-slate-500 max-w-3xl leading-relaxed">
                    Deterministic greenhouse gas accounting across all 75 slots in Sheet B_EmInst (Section a). Quantify combustion fuels with unit-aware IPCC fallback or custom NCV/EF splits and mass balance carbon flows with stoichiometric factor 3.664.
                </p>
            </div>

            <CBAMKpiCards summary={summary} installation={selectedInstallation ?? null} />

            {installationId ? (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2 border-b border-outline-variant/40 pb-2">
                        <button
                            type="button"
                            onClick={() => setActiveSection("streams")}
                            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                                activeSection === "streams"
                                    ? "bg-emerald-700 text-white shadow-xs"
                                    : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
                            }`}>
                            <MaterialIcon name="tune" size="xs" />
                            <span>Section (a): Source Streams ({streams.length}/75)</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveSection("cems")}
                            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                                activeSection === "cems"
                                    ? "bg-purple-700 text-white shadow-xs"
                                    : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
                            }`}>
                            <MaterialIcon name="sensors" size="xs" />
                            <span>Section (c): CEMS Sources ({cemsSources.length}/10)</span>
                        </button>
                    </div>

                    {activeSection === "streams" ? (
                        <CBAMSourceStreamsTable
                            streams={streams}
                            canWrite={canWrite}
                            isLoading={loadingStreams || loadingInst}
                            onAddStream={streamController.openAddStream}
                            onEditStream={streamController.openStreamModal}
                            onDeleteStream={streamController.requestDeleteStream}
                        />
                    ) : (
                        <CBAMCemsSection installationId={installationId} canWrite={canWrite} />
                    )}
                </div>
            ) : (
                <div className="rounded-xl border-2 border-dashed border-slate-300 p-8 text-center bg-slate-50">
                    <MaterialIcon
                        name="domain_disabled"
                        size="lg"
                        className="text-slate-400 mx-auto mb-2"
                    />
                    <h3 className="font-bold text-slate-800 text-sm">
                        Installation Profile Required
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 mb-4">
                        {canWrite
                            ? "Please set up or activate an installation profile in Sheet A before logging source streams."
                            : "No active installation is selected for source stream inspection."}
                    </p>
                    {canWrite && (
                        <Link href="/tenant-cbam/installation">
                            <Button variant="primary" size="sm">
                                Go to Installation Setup
                            </Button>
                        </Link>
                    )}
                </div>
            )}

            <CBAMSourceStreamModal
                isOpen={streamController.isStreamModalOpen}
                installationId={installationId}
                streams={streams}
                streamToEdit={streamController.editingStream}
                readOnly={!canWrite}
                onClose={streamController.closeStreamModal}
                onSubmit={streamController.saveStream}
                isSubmitting={streamController.isSavingStream}
            />

            <CBAMConfirmDialog
                isOpen={Boolean(streamController.streamToDelete)}
                onClose={streamController.closeDeleteStreamDialog}
                onConfirm={streamController.confirmDeleteStream}
                title="Delete Source Stream?"
                description={
                    streamController.streamToDelete
                        ? `Remove slot #${streamController.streamToDelete.slot_number} ("${streamController.streamToDelete.name}") from Sheet B_EmInst? Its slot will become free for reuse.`
                        : ""
                }
                confirmLabel="Delete Stream"
                isPending={streamController.isDeletingStream}
                errorMessage={streamController.deleteStreamError}
            />

            <AiAssistantFAB />
        </div>
    );
}
