"use client";

import Link from "next/link";
import { AiAssistantFAB } from "@/components/dashboard/AiAssistantFAB";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Card } from "@/components/ui/card";
import {
    useCbamCemsSources,
    useCbamProducts,
    useCbamSourceStreams,
    useCbamSourceStreamsSummary,
    useCbamSummaryProcesses,
    useCbamWorkspace,
} from "@/lib/cbam/hooks";
import { CBAMConfirmDialog } from "./CBAMConfirmDialog";
import { CBAMGoodsSummaryTable } from "./CBAMGoodsSummaryTable";
import { CBAMHeader } from "./CBAMHeader";
import { CBAMInstallationCard } from "./CBAMInstallationCard";
import { CBAMKpiCards } from "./CBAMKpiCards";
import { CBAMNavbar } from "./CBAMNavbar";
import { CBAMPrecursorsSummaryTable } from "./CBAMPrecursorsSummaryTable";
import { CBAMProcessesSummaryTable } from "./CBAMProcessesSummaryTable";
import { CBAMSourceStreamModal } from "./CBAMSourceStreamModal";
import { CBAMSourceStreamsTable } from "./CBAMSourceStreamsTable";
import { CBAMStatusBanner } from "./CBAMStatusBanner";
import {
    useCbamInstallationActions,
    useCbamSourceStreamController,
} from "./useCbamActions";

export function CBAMExecutiveView() {
    const {
        canWrite,
        installations,
        selectedInstallation,
        isLoading: loadingWorkspace,
        error: workspaceError,
        setViewedInstallationId,
    } = useCbamWorkspace();

    const installationId = selectedInstallation?.id || "";

    const { data: streams = [], isLoading: loadingStreams } = useCbamSourceStreams(installationId);
    const { data: cemsSources = [] } = useCbamCemsSources(installationId);
    const { data: products = [] } = useCbamProducts(installationId);
    const { data: summaryProcesses } = useCbamSummaryProcesses(installationId);
    const { data: summary = null } = useCbamSourceStreamsSummary(installationId);

    const {
        isActivating,
        isDeletingInstallation,
        installationToDelete,
        deleteInstallationError,
        closeDeleteDialog,
        handleActivateInstallation,
        requestDeleteInstallation,
        confirmDeleteInstallation,
    } = useCbamInstallationActions();

    const streamController = useCbamSourceStreamController(installationId, streams, canWrite);

    return (
        <div className="relative mx-auto max-w-[1400px] space-y-6 pb-12 font-sans">
            <CBAMNavbar />

            <CBAMStatusBanner queryErrorMessage={workspaceError?.message ?? null} />

            <CBAMHeader onOpenStreamModal={streamController.openAddStream} />

            <CBAMKpiCards summary={summary} installation={selectedInstallation ?? null} />

            <CBAMInstallationCard
                installation={selectedInstallation ?? null}
                installations={installations}
                canWrite={canWrite}
                isLoading={loadingWorkspace}
                isActivating={isActivating}
                onActivate={handleActivateInstallation}
                onDelete={requestDeleteInstallation}
                onInspect={(inst) => setViewedInstallationId(inst.id)}
            />

            {selectedInstallation && (
                <Card className="p-4 border-outline-variant/60 bg-surface-container-low/40 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <MaterialIcon name="view_kanban" size="sm" className="text-emerald-700" />
                            <h3 className="font-display text-sm font-bold text-slate-900">
                                EU CBAM 8-Sheet Workbook Modules
                            </h3>
                        </div>
                        {summaryProcesses?.reconciliation && (
                            <span
                                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-[11px] font-bold border ${
                                    summaryProcesses.reconciliation.is_reconciled
                                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                        : "bg-amber-50 text-amber-800 border-amber-200"
                                }`}>
                                <MaterialIcon
                                    name={
                                        summaryProcesses.reconciliation.is_reconciled
                                            ? "verified"
                                            : "warning"
                                    }
                                    size="xs"
                                />
                                <span>
                                    {summaryProcesses.reconciliation.is_reconciled
                                        ? "Sheet C & D Reconciled"
                                        : "Sheet C & D Reconciliation Diff"}
                                </span>
                            </span>
                        )}
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 text-xs">
                        <Link
                            href="/tenant-cbam/source-streams"
                            className="rounded-lg border border-outline-variant/60 bg-white p-3 hover:border-emerald-400 transition-colors">
                            <span className="block text-[10px] font-bold text-slate-400 uppercase">
                                Sheet B (a + c)
                            </span>
                            <span className="font-semibold text-slate-900 block mt-0.5">
                                {streams.length} Streams · {cemsSources.length} CEMS
                            </span>
                        </Link>
                        <Link
                            href="/tenant-cbam/emissions-energy"
                            className="rounded-lg border border-outline-variant/60 bg-white p-3 hover:border-emerald-400 transition-colors">
                            <span className="block text-[10px] font-bold text-slate-400 uppercase">
                                Sheet C
                            </span>
                            <span className="font-semibold text-slate-900 block mt-0.5">
                                Energy &amp; GHG Balance
                            </span>
                        </Link>
                        <Link
                            href="/tenant-cbam/processes"
                            className="rounded-lg border border-outline-variant/60 bg-white p-3 hover:border-emerald-400 transition-colors">
                            <span className="block text-[10px] font-bold text-slate-400 uppercase">
                                Sheet D
                            </span>
                            <span className="font-semibold text-slate-900 block mt-0.5">
                                {selectedInstallation.processes?.length ?? 0} Processes Data
                            </span>
                        </Link>
                        <Link
                            href="/tenant-cbam/precursors"
                            className="rounded-lg border border-outline-variant/60 bg-white p-3 hover:border-emerald-400 transition-colors">
                            <span className="block text-[10px] font-bold text-slate-400 uppercase">
                                Sheet E
                            </span>
                            <span className="font-semibold text-slate-900 block mt-0.5">
                                {selectedInstallation.purchased_precursors?.length ?? 0} Precursors Data
                            </span>
                        </Link>
                        <Link
                            href="/tenant-cbam/summary"
                            className="rounded-lg border border-outline-variant/60 bg-white p-3 hover:border-emerald-400 transition-colors">
                            <span className="block text-[10px] font-bold text-slate-400 uppercase">
                                Summary &amp; F
                            </span>
                            <span className="font-semibold text-slate-900 block mt-0.5">
                                {products.length} Declared Products
                            </span>
                        </Link>
                    </div>
                </Card>
            )}

            {selectedInstallation && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                        <CBAMGoodsSummaryTable
                            goods={selectedInstallation.goods || []}
                            canWrite={canWrite}
                        />
                        <CBAMProcessesSummaryTable
                            processes={selectedInstallation.processes || []}
                            canWrite={canWrite}
                        />
                    </div>

                    <CBAMPrecursorsSummaryTable
                        precursors={selectedInstallation.purchased_precursors || []}
                        canWrite={canWrite}
                    />
                </div>
            )}

            {selectedInstallation ? (
                <CBAMSourceStreamsTable
                    streams={streams}
                    canWrite={canWrite}
                    isLoading={loadingStreams}
                    onAddStream={streamController.openAddStream}
                    onEditStream={streamController.openStreamModal}
                    onDeleteStream={streamController.requestDeleteStream}
                />
            ) : null}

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
                isOpen={Boolean(installationToDelete)}
                onClose={closeDeleteDialog}
                onConfirm={confirmDeleteInstallation}
                title="Delete CBAM Installation?"
                description={
                    installationToDelete
                        ? `Soft-delete "${installationToDelete.installation_name_english}" (${installationToDelete.unlocode})? ${
                              installationToDelete.is_active
                                  ? "Because this is currently the active installation, you can activate another saved installation or create a new one afterwards."
                                  : "Audit history will remain preserved."
                          }`
                        : ""
                }
                confirmLabel="Delete Installation"
                isPending={isDeletingInstallation}
                errorMessage={deleteInstallationError}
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
