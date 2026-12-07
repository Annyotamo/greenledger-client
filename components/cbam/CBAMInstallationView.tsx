"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AiAssistantFAB } from "@/components/dashboard/AiAssistantFAB";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import {
    useCbamWorkspace,
    useCreateCbamInstallation,
    useUpdateCbamInstallation,
} from "@/lib/cbam/hooks";
import type { CreateCBAMInstallationPayload } from "@/lib/cbam/types";
import { parseCbamApiError } from "@/lib/cbam/validation";
import { useCbamStore } from "@/stores/cbam-store";
import { CBAMConfirmDialog } from "./CBAMConfirmDialog";
import { CBAMInstallationForm } from "./CBAMInstallationForm";
import { CBAMNavbar } from "./CBAMNavbar";
import { CBAMStatusBanner } from "./CBAMStatusBanner";
import { useCbamInstallationActions } from "./useCbamActions";

function ModeParamSync({ onModeDetected }: { onModeDetected: (mode: "create" | "edit") => void }) {
    const searchParams = useSearchParams();
    const mode = searchParams.get("mode") === "create" ? "create" : "edit";
    useEffect(() => {
        onModeDetected(mode);
    }, [mode, onModeDetected]);
    return null;
}

export function CBAMInstallationView() {
    const router = useRouter();
    const {
        canWrite,
        selectedInstallation,
        isLoading,
        error: workspaceError,
    } = useCbamWorkspace();
    const createMutation = useCreateCbamInstallation();
    const updateMutation = useUpdateCbamInstallation();
    const showBanner = useCbamStore((s) => s.showBanner);
    const setViewedInstallationId = useCbamStore((s) => s.setViewedInstallationId);

    const {
        isDeletingInstallation,
        installationToDelete,
        deleteInstallationError,
        closeDeleteDialog,
        requestDeleteInstallation,
        confirmDeleteInstallation,
    } = useCbamInstallationActions();

    const [mode, setMode] = useState<"edit" | "create">("edit");
    const effectiveCreateMode = canWrite && (mode === "create" || !selectedInstallation);

    async function handleSaveInstallation(payload: CreateCBAMInstallationPayload) {
        if (!canWrite) return;
        try {
            if (!effectiveCreateMode && selectedInstallation?.id) {
                await updateMutation.mutateAsync({
                    id: selectedInstallation.id,
                    payload,
                });
                showBanner(
                    "success",
                    "Installation profile (Sheet A_InstData) updated successfully.",
                );
            } else {
                await createMutation.mutateAsync(payload);
                setViewedInstallationId(null);
                setMode("edit");
                router.replace("/tenant-cbam/installation");
                showBanner(
                    "success",
                    "New CBAM installation created and activated as current reporting installation.",
                );
            }
        } catch (err) {
            const parsed = parseCbamApiError(err, "Failed to save installation profile.");
            showBanner("error", parsed.message);
            throw err;
        }
    }

    return (
        <div className="relative mx-auto max-w-[1400px] space-y-6 pb-12 font-sans">
            <Suspense fallback={null}>
                <ModeParamSync onModeDetected={setMode} />
            </Suspense>

            <CBAMNavbar />

            <CBAMStatusBanner queryErrorMessage={workspaceError?.message ?? null} />

            {/* Breadcrumb & Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-outline-variant/40 pb-4">
                <div className="space-y-1">
                    <div className="flex items-center gap-2 font-sans text-xs text-slate-500 font-medium">
                        <Link href="/tenant-cbam" className="hover:text-primary transition-colors">
                            EU CBAM Declaration
                        </Link>
                        <span>/</span>
                        <span className="text-secondary font-semibold">
                            Sheet A_InstData (Installation Setup)
                        </span>
                    </div>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary tracking-tight">
                        {effectiveCreateMode
                            ? "Create New CBAM Installation"
                            : "Installation Setup & Master Data"}
                    </h1>
                    <p className="font-sans text-xs text-slate-500 max-w-3xl leading-relaxed">
                        Configure reporting period dates, official UN/LOCODE and coordinates, authorized representative, accredited verifier, declared produced goods (G1..G10), production processes (P1..P10), and purchased precursors (PP1..PP20).
                    </p>
                </div>

                {canWrite && selectedInstallation && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {effectiveCreateMode ? (
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                    setMode("edit");
                                    router.replace("/tenant-cbam/installation");
                                }}
                                className="gap-1.5 text-xs">
                                <MaterialIcon name="arrow_back" size="xs" />
                                <span>Back to Active Profile</span>
                            </Button>
                        ) : (
                            <>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setMode("create")}
                                    className="gap-1.5 text-xs">
                                    <MaterialIcon name="add" size="xs" />
                                    <span>New Installation</span>
                                </Button>
                                <Button
                                    type="button"
                                    variant="danger"
                                    size="sm"
                                    onClick={() => requestDeleteInstallation(selectedInstallation)}
                                    className="gap-1 text-xs border border-error/30">
                                    <MaterialIcon name="delete" size="xs" />
                                    <span>Delete</span>
                                </Button>
                            </>
                        )}
                    </div>
                )}
            </div>

            {!canWrite && (
                <div className="flex items-center gap-2.5 rounded-xl border border-outline-variant bg-surface-container-low px-4 py-3 text-xs text-slate-700">
                    <MaterialIcon name="visibility" size="sm" className="text-slate-600" />
                    <span>
                        <strong>Read-Only Mode:</strong> You can review installation master data, goods, processes, and precursors. Contact a Tenant Admin or ESG Manager to make edits.
                    </span>
                </div>
            )}

            {isLoading ? (
                <div className="py-20 text-center text-xs text-slate-500">
                    <div className="flex items-center justify-center gap-2">
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                        <span>Loading installation profile...</span>
                    </div>
                </div>
            ) : !selectedInstallation && !canWrite ? (
                <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-10 text-center space-y-2">
                    <MaterialIcon name="domain_disabled" size="lg" className="text-slate-400 mx-auto" />
                    <h3 className="font-display text-base font-bold text-slate-800">
                        No CBAM Installation Available
                    </h3>
                    <p className="text-xs text-slate-500">
                        No installation profile has been created for this tenant yet.
                    </p>
                </div>
            ) : (
                <CBAMInstallationForm
                    key={effectiveCreateMode ? "create" : selectedInstallation?.id || "empty"}
                    initialData={effectiveCreateMode ? null : selectedInstallation}
                    onSubmit={handleSaveInstallation}
                    isSubmitting={createMutation.isPending || updateMutation.isPending}
                    readOnly={!canWrite}
                />
            )}

            <CBAMConfirmDialog
                isOpen={Boolean(installationToDelete)}
                onClose={closeDeleteDialog}
                onConfirm={confirmDeleteInstallation}
                title="Delete CBAM Installation?"
                description={
                    installationToDelete
                        ? `Soft-delete "${installationToDelete.installation_name_english}" (${installationToDelete.unlocode})?`
                        : ""
                }
                confirmLabel="Delete Installation"
                isPending={isDeletingInstallation}
                errorMessage={deleteInstallationError}
            />

            <AiAssistantFAB />
        </div>
    );
}
