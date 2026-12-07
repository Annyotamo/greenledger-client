"use client";

import { useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    useCbamCemsSources,
    useCreateCbamCemsSource,
    useDeleteCbamCemsSource,
    useUpdateCbamCemsSource,
} from "@/lib/cbam/hooks";
import type {
    CBAMCEMSSourceInput,
    CBAMCEMSSourceResponse,
    CBAMCEMSSourceUpdate,
} from "@/lib/cbam/types";
import { CBAM_MAX_CEMS_SOURCES, parseCbamApiError } from "@/lib/cbam/validation";
import { useCbamStore } from "@/stores/cbam-store";
import { CBAMCemsModal } from "./CBAMCemsModal";
import { CBAMConfirmDialog } from "./CBAMConfirmDialog";

interface CBAMCemsSectionProps {
    installationId: string;
    canWrite: boolean;
}

export function CBAMCemsSection({ installationId, canWrite }: CBAMCemsSectionProps) {
    const { data: sources = [], isLoading } = useCbamCemsSources(installationId);
    const createMutation = useCreateCbamCemsSource();
    const updateMutation = useUpdateCbamCemsSource();
    const deleteMutation = useDeleteCbamCemsSource();
    const showBanner = useCbamStore((s) => s.showBanner);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingCems, setEditingCems] = useState<CBAMCEMSSourceResponse | null>(null);
    const [cemsToDelete, setCemsToDelete] = useState<CBAMCEMSSourceResponse | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    async function handleSave(payload: CBAMCEMSSourceInput | CBAMCEMSSourceUpdate) {
        if (!installationId || !canWrite) return;
        if (editingCems) {
            const updated = await updateMutation.mutateAsync({
                installationId,
                cemsId: editingCems.id,
                payload: payload as CBAMCEMSSourceUpdate,
            });
            showBanner("success", `CEMS source #${updated.slot_number} updated successfully.`);
        } else {
            const created = await createMutation.mutateAsync({
                installationId,
                payload: payload as CBAMCEMSSourceInput,
            });
            showBanner("success", `CEMS source #${created.slot_number} added to Sheet B (c).`);
        }
        setIsModalOpen(false);
        setEditingCems(null);
    }

    async function handleConfirmDelete() {
        if (!installationId || !cemsToDelete || !canWrite) return;
        try {
            setDeleteError(null);
            await deleteMutation.mutateAsync({
                installationId,
                cemsId: cemsToDelete.id,
            });
            showBanner("success", `CEMS source #${cemsToDelete.slot_number} deleted.`);
            setCemsToDelete(null);
        } catch (err) {
            setDeleteError(parseCbamApiError(err, "Failed to delete CEMS source.").message);
        }
    }

    return (
        <>
            <Card className="p-5 border-outline-variant/60 shadow-sm space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="flex items-center gap-2">
                            <MaterialIcon name="sensors" size="sm" className="text-purple-700" />
                            <h3 className="font-display text-base font-bold text-slate-900">
                                Continuous Emission Monitoring (CEMS — Sheet B Section c)
                            </h3>
                            <span className="rounded bg-purple-100 text-purple-900 px-2 py-0.5 font-sans text-xs font-bold tabular-nums">
                                {sources.length} / {CBAM_MAX_CEMS_SOURCES} Slots
                            </span>
                        </div>
                        <p className="font-sans text-xs text-slate-500 mt-0.5">
                            Direct stack measurement of CO₂ (GWP 1) and N₂O (GWP 265) across Sheet B_EmInst rows 113..122.
                        </p>
                    </div>

                    {canWrite && (
                        <Button
                            variant="primary"
                            size="sm"
                            disabled={sources.length >= CBAM_MAX_CEMS_SOURCES}
                            onClick={() => {
                                setEditingCems(null);
                                setIsModalOpen(true);
                            }}
                            className="gap-1.5 text-xs font-semibold">
                            <MaterialIcon name="add" size="xs" />
                            <span>
                                {sources.length >= CBAM_MAX_CEMS_SOURCES
                                    ? "Capacity Reached (10/10)"
                                    : "Add CEMS Source"}
                            </span>
                        </Button>
                    )}
                </div>

                <div className="overflow-x-auto rounded-lg border border-outline-variant/40">
                    <Table>
                        <TableHeader className="bg-surface-container-low">
                            <TableRow>
                                <TableHead className="w-16 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Slot
                                </TableHead>
                                <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Source Name
                                </TableHead>
                                <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    GHG (GWP)
                                </TableHead>
                                <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                                    Annual Flue Gas
                                </TableHead>
                                <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                                    Fossil CO₂e (t)
                                </TableHead>
                                <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                                    Biomass CO₂e (t)
                                </TableHead>
                                <TableHead className="w-20 text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-center">
                                    Actions
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="text-center py-10 text-xs text-slate-500">
                                        Loading CEMS sources...
                                    </TableCell>
                                </TableRow>
                            ) : sources.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="text-center py-10 text-xs text-slate-500">
                                        No CEMS sources configured. Add stack measurement sources when continuous monitoring is used.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                sources.map((src) => (
                                    <TableRow key={src.id} className="hover:bg-surface-container-low/50 text-xs">
                                        <TableCell className="font-bold tabular-nums">
                                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-purple-100 text-purple-800 text-[11px] font-bold">
                                                #{src.slot_number}
                                            </span>
                                        </TableCell>
                                        <TableCell className="font-semibold text-slate-900">
                                            <div>{src.name}</div>
                                            <div className="text-[10px] font-normal text-slate-500 tabular-nums">
                                                {src.hourly_ghg_conc_g_per_nm3} g/Nm3 · {src.hours_operating}h ·{" "}
                                                {src.hourly_flue_gas_flow_1000nm3_per_h} ×1000Nm3/h
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <span className="rounded bg-purple-50 border border-purple-200 px-2 py-0.5 text-[11px] font-bold text-purple-900">
                                                {src.ghg_type} (×{src.gwp_factor})
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums text-slate-700">
                                            {src.annual_flue_gas_1000nm3.toLocaleString("en-US", {
                                                maximumFractionDigits: 2,
                                            })}{" "}
                                            ×1000Nm3
                                        </TableCell>
                                        <TableCell className="text-right font-bold text-slate-900 tabular-nums">
                                            {src.fossil_co2e_emissions.toLocaleString("en-US", {
                                                minimumFractionDigits: 1,
                                                maximumFractionDigits: 2,
                                            })}
                                        </TableCell>
                                        <TableCell className="text-right font-semibold text-emerald-700 tabular-nums">
                                            {src.biomass_co2e_emissions > 0
                                                ? src.biomass_co2e_emissions.toLocaleString("en-US", {
                                                      minimumFractionDigits: 1,
                                                      maximumFractionDigits: 2,
                                                  })
                                                : "—"}
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <div className="flex items-center justify-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setEditingCems(src);
                                                        setIsModalOpen(true);
                                                    }}
                                                    className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                                                    title={canWrite ? "Edit CEMS Source" : "Inspect CEMS Source"}>
                                                    <MaterialIcon
                                                        name={canWrite ? "edit" : "visibility"}
                                                        size="xs"
                                                    />
                                                </button>
                                                {canWrite && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setDeleteError(null);
                                                            setCemsToDelete(src);
                                                        }}
                                                        className="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                                                        title="Delete CEMS Source">
                                                        <MaterialIcon name="delete" size="xs" />
                                                    </button>
                                                )}
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </Card>

            <CBAMCemsModal
                isOpen={isModalOpen}
                installationId={installationId}
                sources={sources}
                cemsToEdit={editingCems}
                readOnly={!canWrite}
                onClose={() => {
                    setIsModalOpen(false);
                    setEditingCems(null);
                }}
                onSubmit={handleSave}
                isSubmitting={createMutation.isPending || updateMutation.isPending}
            />

            <CBAMConfirmDialog
                isOpen={Boolean(cemsToDelete)}
                onClose={() => {
                    setDeleteError(null);
                    setCemsToDelete(null);
                }}
                onConfirm={handleConfirmDelete}
                title="Delete CEMS Source?"
                description={
                    cemsToDelete
                        ? `Remove CEMS slot #${cemsToDelete.slot_number} ("${cemsToDelete.name}") from Sheet B Section (c)?`
                        : ""
                }
                confirmLabel="Delete CEMS"
                isPending={deleteMutation.isPending}
                errorMessage={deleteError}
            />
        </>
    );
}
