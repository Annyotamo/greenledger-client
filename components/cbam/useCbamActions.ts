"use client";

import { useState } from "react";
import {
    useActivateCbamInstallation,
    useCreateCbamSourceStream,
    useDeleteCbamInstallation,
    useDeleteCbamSourceStream,
    useExportCbamExcel,
    useUpdateCbamSourceStream,
} from "@/lib/cbam/hooks";
import type {
    CBAMInstallationResponse,
    CBAMSourceStreamCreate,
    CBAMSourceStreamResponse,
    CBAMSourceStreamUpdate,
} from "@/lib/cbam/types";
import { parseCbamApiError } from "@/lib/cbam/validation";
import { useCbamStore } from "@/stores/cbam-store";

export function useCbamInstallationActions() {
    const exportMutation = useExportCbamExcel();
    const activateMutation = useActivateCbamInstallation();
    const deleteMutation = useDeleteCbamInstallation();
    const showBanner = useCbamStore((s) => s.showBanner);
    const viewedInstallationId = useCbamStore((s) => s.viewedInstallationId);
    const setViewedInstallationId = useCbamStore((s) => s.setViewedInstallationId);

    const [installationToDelete, setInstallationToDelete] =
        useState<CBAMInstallationResponse | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    async function handleExportExcel(installation: CBAMInstallationResponse | null) {
        if (!installation?.id) return;
        try {
            const safeCode = (installation.unlocode || "SEE").replace(/\s+/g, "_");
            const fallbackName = `CBAM_SEE_Communication_${safeCode}_${installation.id.slice(0, 8)}.xlsx`;
            const res = await exportMutation.mutateAsync({
                installationId: installation.id,
                filename: fallbackName,
            });
            showBanner("success", `Exported official EU CBAM workbook (${res.filename}).`);
        } catch (err) {
            const parsed = parseCbamApiError(err, "Failed to export CBAM Excel workbook.");
            showBanner("error", parsed.message);
        }
    }

    async function handleActivateInstallation(installation: CBAMInstallationResponse) {
        try {
            await activateMutation.mutateAsync(installation.id);
            setViewedInstallationId(null);
            showBanner(
                "success",
                `"${installation.installation_name_english}" is now the active CBAM installation.`,
            );
        } catch (err) {
            const parsed = parseCbamApiError(err, "Failed to activate CBAM installation.");
            showBanner("error", parsed.message);
        }
    }

    function requestDeleteInstallation(installation: CBAMInstallationResponse) {
        setDeleteError(null);
        setInstallationToDelete(installation);
    }

    async function confirmDeleteInstallation() {
        if (!installationToDelete) return;
        const target = installationToDelete;
        try {
            setDeleteError(null);
            await deleteMutation.mutateAsync(target.id);
            if (viewedInstallationId === target.id) {
                setViewedInstallationId(null);
            }
            setInstallationToDelete(null);
            showBanner(
                "success",
                target.is_active
                    ? `Deleted active installation "${target.installation_name_english}". Select or create an installation to resume reporting.`
                    : `Deleted installation "${target.installation_name_english}".`,
            );
        } catch (err) {
            const parsed = parseCbamApiError(err, "Failed to delete CBAM installation.");
            setDeleteError(parsed.message);
        }
    }

    return {
        isExporting: exportMutation.isPending,
        isActivating: activateMutation.isPending,
        isDeletingInstallation: deleteMutation.isPending,
        installationToDelete,
        deleteInstallationError: deleteError,
        closeDeleteDialog: () => {
            setDeleteError(null);
            setInstallationToDelete(null);
        },
        handleExportExcel,
        handleActivateInstallation,
        requestDeleteInstallation,
        confirmDeleteInstallation,
    };
}

export function useCbamSourceStreamController(
    installationId: string,
    streams: CBAMSourceStreamResponse[],
    canWrite: boolean,
) {
    const createStreamMutation = useCreateCbamSourceStream();
    const updateStreamMutation = useUpdateCbamSourceStream();
    const deleteStreamMutation = useDeleteCbamSourceStream();
    const showBanner = useCbamStore((s) => s.showBanner);

    const [isStreamModalOpen, setIsStreamModalOpen] = useState(false);
    const [editingStream, setEditingStream] = useState<CBAMSourceStreamResponse | null>(null);
    const [streamToDelete, setStreamToDelete] = useState<CBAMSourceStreamResponse | null>(null);
    const [deleteStreamError, setDeleteStreamError] = useState<string | null>(null);

    function openAddStream() {
        if (!canWrite) return;
        if (!installationId) {
            showBanner(
                "error",
                "Please select or configure an installation profile (Sheet A) before adding source streams.",
            );
            return;
        }
        setEditingStream(null);
        setIsStreamModalOpen(true);
    }

    function openStreamModal(stream: CBAMSourceStreamResponse) {
        setEditingStream(stream);
        setIsStreamModalOpen(true);
    }

    function closeStreamModal() {
        setIsStreamModalOpen(false);
        setEditingStream(null);
    }

    async function saveStream(
        payload: CBAMSourceStreamCreate | CBAMSourceStreamUpdate,
    ): Promise<void> {
        if (!installationId || !canWrite) return;
        if (editingStream) {
            const updated = await updateStreamMutation.mutateAsync({
                installationId,
                streamId: editingStream.id,
                payload: payload as CBAMSourceStreamUpdate,
            });
            showBanner("success", `Source stream #${updated.slot_number} updated successfully.`);
        } else {
            const created = await createStreamMutation.mutateAsync({
                installationId,
                payload: payload as CBAMSourceStreamCreate,
            });
            showBanner(
                "success",
                `Source stream #${created.slot_number} created & emissions calculated.`,
            );
        }
        closeStreamModal();
    }

    function requestDeleteStream(streamId: string) {
        if (!canWrite) return;
        const found = streams.find((s) => s.id === streamId) ?? null;
        if (!found) return;
        setDeleteStreamError(null);
        setStreamToDelete(found);
    }

    async function confirmDeleteStream() {
        if (!installationId || !streamToDelete || !canWrite) return;
        const target = streamToDelete;
        try {
            setDeleteStreamError(null);
            await deleteStreamMutation.mutateAsync({
                installationId,
                streamId: target.id,
            });
            setStreamToDelete(null);
            showBanner(
                "success",
                `Source stream #${target.slot_number} (${target.name}) deleted and slot freed.`,
            );
        } catch (err) {
            const parsed = parseCbamApiError(err, "Failed to delete source stream.");
            setDeleteStreamError(parsed.message);
        }
    }

    return {
        isStreamModalOpen,
        editingStream,
        isSavingStream: createStreamMutation.isPending || updateStreamMutation.isPending,
        streamToDelete,
        isDeletingStream: deleteStreamMutation.isPending,
        deleteStreamError,
        openAddStream,
        openStreamModal,
        closeStreamModal,
        saveStream,
        requestDeleteStream,
        confirmDeleteStream,
        closeDeleteStreamDialog: () => {
            setDeleteStreamError(null);
            setStreamToDelete(null);
        },
    };
}
