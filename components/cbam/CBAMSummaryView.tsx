"use client";

import { useState } from "react";
import Link from "next/link";
import { AiAssistantFAB } from "@/components/dashboard/AiAssistantFAB";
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
    useCbamProducts,
    useCbamSummaryCommunication,
    useCbamSummaryProcesses,
    useCbamWorkspace,
    useCreateCbamProduct,
    useDeleteCbamProduct,
    useUpdateCbamProduct,
} from "@/lib/cbam/hooks";
import type {
    CBAMProductDeclarationInput,
    CBAMProductDeclarationResponse,
} from "@/lib/cbam/types";
import { CBAM_MAX_PRODUCTS, parseCbamApiError } from "@/lib/cbam/validation";
import { useCbamStore } from "@/stores/cbam-store";
import { CBAMConfirmDialog } from "./CBAMConfirmDialog";
import { CBAMNavbar } from "./CBAMNavbar";
import { CBAMProductModal } from "./CBAMProductModal";
import { CBAMStatusBanner } from "./CBAMStatusBanner";
import { useCbamInstallationActions } from "./useCbamActions";

export function CBAMSummaryView() {
    const {
        canWrite,
        selectedInstallation,
        isLoading: loadingInst,
        error: workspaceError,
    } = useCbamWorkspace();
    const installationId = selectedInstallation?.id || "";

    const {
        data: summaryProcesses,
        isLoading: loadingMatrix,
        error: matrixError,
    } = useCbamSummaryProcesses(installationId);
    const { data: products = [], isLoading: loadingProducts } = useCbamProducts(installationId);
    const { data: communication } = useCbamSummaryCommunication(installationId);

    const createProduct = useCreateCbamProduct();
    const updateProduct = useUpdateCbamProduct();
    const deleteProduct = useDeleteCbamProduct();
    const { isExporting, handleExportExcel } = useCbamInstallationActions();
    const showBanner = useCbamStore((s) => s.showBanner);

    const [isProductModalOpen, setIsProductModalOpen] = useState(false);
    const [editingProduct, setEditingProduct] =
        useState<CBAMProductDeclarationResponse | null>(null);
    const [productToDelete, setProductToDelete] =
        useState<CBAMProductDeclarationResponse | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    async function handleSaveProduct(payload: CBAMProductDeclarationInput) {
        if (!installationId || !canWrite) return;
        if (editingProduct) {
            const updated = await updateProduct.mutateAsync({
                installationId,
                productId: editingProduct.id,
                payload,
            });
            showBanner("success", `Product slot #${updated.slot_index} updated.`);
        } else {
            const created = await createProduct.mutateAsync({
                installationId,
                payload,
            });
            showBanner("success", `Product slot #${created.slot_index} declared.`);
        }
        setIsProductModalOpen(false);
        setEditingProduct(null);
    }

    async function handleConfirmDeleteProduct() {
        if (!installationId || !productToDelete || !canWrite) return;
        try {
            setDeleteError(null);
            await deleteProduct.mutateAsync({
                installationId,
                productId: productToDelete.id,
            });
            showBanner("success", `Product slot #${productToDelete.slot_index} removed.`);
            setProductToDelete(null);
        } catch (err) {
            setDeleteError(parseCbamApiError(err, "Failed to delete product.").message);
        }
    }

    const reconciliation = summaryProcesses?.reconciliation;

    return (
        <div className="relative mx-auto max-w-[1400px] space-y-6 pb-12 font-sans">
            <CBAMNavbar />
            <CBAMStatusBanner queryErrorMessage={workspaceError?.message ?? null} />

            {/* Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-outline-variant/40 pb-4">
                <div className="space-y-1">
                    <div className="flex items-center gap-2 font-sans text-xs text-slate-500 font-medium">
                        <Link href="/tenant-cbam" className="hover:text-primary transition-colors">
                            EU CBAM Declaration
                        </Link>
                        <span>/</span>
                        <span className="text-secondary font-semibold">
                            Summary_Processes, Summary_Products &amp; Communication
                        </span>
                    </div>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary tracking-tight">
                        Leontief SEE Matrix &amp; Product Declarations
                    </h1>
                    <p className="font-sans text-xs text-slate-500 max-w-3xl leading-relaxed">
                        Deterministic Leontief (I - B)⁻¹ specific embedded emissions (SEE) across processes, Sheet C vs Sheet D reconciliation, 8-digit customs CN product declarations (1..100), and final 8-sheet workbook export.
                    </p>
                </div>

                {selectedInstallation && (
                    <Button
                        variant="primary"
                        size="md"
                        disabled={isExporting}
                        onClick={() => handleExportExcel(selectedInstallation)}
                        className="gap-2 text-xs font-semibold shrink-0">
                        <MaterialIcon name="file_download" size="sm" />
                        <span>
                            {isExporting
                                ? "Generating 8-Sheet .XLSX..."
                                : "Download Full 8-Sheet EU Workbook (.xlsx)"}
                        </span>
                    </Button>
                )}
            </div>

            {loadingInst ? (
                <div className="py-16 text-center text-xs text-slate-500">
                    Loading CBAM workspace...
                </div>
            ) : !selectedInstallation ? (
                <div className="rounded-xl border-2 border-dashed border-slate-300 p-8 text-center bg-slate-50">
                    <p className="text-xs text-slate-600">
                        Select or configure an active CBAM installation first.
                    </p>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* 1. Leontief SEE Matrix & Reconciliation */}
                    <Card className="p-5 border-outline-variant/60 shadow-sm space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/40 pb-3">
                            <div>
                                <h2 className="font-display text-base font-bold text-slate-900">
                                    1. Summary_Processes (Leontief SEE Matrix)
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Direct &amp; indirect specific embedded emissions including upstream internal and purchased precursors.
                                </p>
                            </div>

                            {reconciliation && (
                                <span
                                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold border ${
                                        reconciliation.is_reconciled
                                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                            : "bg-amber-50 text-amber-900 border-amber-300"
                                    }`}>
                                    <MaterialIcon
                                        name={reconciliation.is_reconciled ? "verified" : "warning"}
                                        size="xs"
                                    />
                                    <span>
                                        {reconciliation.is_reconciled
                                            ? "Sheet C & Sheet D Reconciled"
                                            : `Reconciliation Diff: Direct ${reconciliation.direct_difference_tco2e.toFixed(2)} t | Indirect ${reconciliation.indirect_difference_tco2e.toFixed(2)} t`}
                                    </span>
                                </span>
                            )}
                        </div>

                        {matrixError ? (
                            <div
                                role="alert"
                                className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-error/40 bg-error-container/80 p-4 text-xs text-on-error-container">
                                <div className="flex items-start gap-2">
                                    <MaterialIcon name="error" size="sm" className="shrink-0 mt-0.5" />
                                    <span>{matrixError.message}</span>
                                </div>
                                <Link href="/tenant-cbam/processes">
                                    <Button variant="secondary" size="sm" className="text-xs shrink-0">
                                        Fix Allocations in Sheet D
                                    </Button>
                                </Link>
                            </div>
                        ) : loadingMatrix ? (
                            <div className="py-8 text-center text-xs text-slate-500">
                                Computing Leontief SEE matrix...
                            </div>
                        ) : !summaryProcesses || summaryProcesses.processes.length === 0 ? (
                            <p className="text-xs text-slate-500 py-6 text-center">
                                Configure processes in Sheet A and production data in Sheet D to compute SEE values.
                            </p>
                        ) : (
                            <div className="overflow-x-auto rounded-lg border border-outline-variant/40">
                                <Table>
                                    <TableHeader className="bg-surface-container-low">
                                        <TableRow>
                                            <TableHead className="text-[11px] font-semibold uppercase">Process</TableHead>
                                            <TableHead className="text-[11px] font-semibold uppercase text-right">SE Direct</TableHead>
                                            <TableHead className="text-[11px] font-semibold uppercase text-right">SEE Direct</TableHead>
                                            <TableHead className="text-[11px] font-semibold uppercase text-right">SEE Indirect</TableHead>
                                            <TableHead className="text-[11px] font-semibold uppercase text-right">SEE Total (tCO₂e/t)</TableHead>
                                            <TableHead className="text-[11px] font-semibold uppercase text-right">Elec (MWh/t)</TableHead>
                                            <TableHead className="text-[11px] font-semibold uppercase text-right">Default Share</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {summaryProcesses.processes.map((proc) => (
                                            <TableRow key={proc.process_id} className="text-xs">
                                                <TableCell>
                                                    <div className="font-semibold text-slate-900">
                                                        {proc.process_id} — {proc.process_name}
                                                    </div>
                                                    <div className="text-[10px] text-slate-500">
                                                        {proc.category_name || proc.category_id} · Market Share:{" "}
                                                        {proc.market_share_pct.toFixed(1)}%
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-right tabular-nums">
                                                    {proc.se_direct_tco2e_per_t.toFixed(4)}
                                                </TableCell>
                                                <TableCell className="text-right tabular-nums">
                                                    {proc.see_direct_tco2e_per_t.toFixed(4)}
                                                </TableCell>
                                                <TableCell className="text-right tabular-nums">
                                                    {proc.see_indirect_tco2e_per_t.toFixed(4)}
                                                </TableCell>
                                                <TableCell className="text-right font-bold text-emerald-900 tabular-nums">
                                                    {proc.see_total_tco2e_per_t.toFixed(4)}
                                                </TableCell>
                                                <TableCell className="text-right tabular-nums">
                                                    {proc.embedded_electricity_mwh_per_t.toFixed(4)}
                                                </TableCell>
                                                <TableCell className="text-right tabular-nums">
                                                    {proc.default_value_share_pct.toFixed(1)}%
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                    </Card>

                    {/* 2. Summary_Products (Slots 1..100) */}
                    <Card className="p-5 border-outline-variant/60 shadow-sm space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/40 pb-3">
                            <div>
                                <h2 className="font-display text-base font-bold text-slate-900">
                                    2. Summary_Products ({products.length} / {CBAM_MAX_PRODUCTS} Slots)
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Map configured processes to 8-digit customs-declarable CN codes, qualifying parameters, and carbon pricing.
                                </p>
                            </div>
                            {canWrite && (
                                <Button
                                    variant="primary"
                                    size="sm"
                                    disabled={
                                        products.length >= CBAM_MAX_PRODUCTS ||
                                        (selectedInstallation.processes?.length ?? 0) === 0
                                    }
                                    onClick={() => {
                                        setEditingProduct(null);
                                        setIsProductModalOpen(true);
                                    }}
                                    className="gap-1.5 text-xs font-semibold">
                                    <MaterialIcon name="add" size="xs" />
                                    <span>Declare Product</span>
                                </Button>
                            )}
                        </div>

                        <div className="overflow-x-auto rounded-lg border border-outline-variant/40">
                            <Table>
                                <TableHeader className="bg-surface-container-low">
                                    <TableRow>
                                        <TableHead className="w-16 text-[11px] font-semibold uppercase">Slot</TableHead>
                                        <TableHead className="text-[11px] font-semibold uppercase">Process</TableHead>
                                        <TableHead className="text-[11px] font-semibold uppercase">CN Code &amp; Product</TableHead>
                                        <TableHead className="text-[11px] font-semibold uppercase text-right">SEE Total</TableHead>
                                        <TableHead className="text-[11px] font-semibold uppercase text-right">Net Carbon Price</TableHead>
                                        <TableHead className="w-20 text-[11px] font-semibold uppercase text-center">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {loadingProducts ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center py-8 text-xs text-slate-500">
                                                Loading declared products...
                                            </TableCell>
                                        </TableRow>
                                    ) : products.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center py-8 text-xs text-slate-500">
                                                No customs products declared yet.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        products.map((prod) => (
                                            <TableRow key={prod.id} className="text-xs">
                                                <TableCell className="font-bold tabular-nums">
                                                    #{prod.slot_index}
                                                </TableCell>
                                                <TableCell className="font-semibold text-slate-800">
                                                    {prod.process_formatted_name}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-semibold text-slate-900">
                                                        <span className="font-mono text-purple-900 mr-1.5">
                                                            {prod.cn_code}
                                                        </span>
                                                        {prod.product_name}
                                                    </div>
                                                    {Object.keys(prod.qualifying_parameters || {}).length >
                                                        0 && (
                                                        <div className="flex flex-wrap gap-1 mt-1">
                                                            {Object.entries(prod.qualifying_parameters).map(
                                                                ([k, v]) => (
                                                                    <span
                                                                        key={k}
                                                                        className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] text-slate-600">
                                                                        {k}: {String(v)}
                                                                    </span>
                                                                ),
                                                            )}
                                                        </div>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right font-bold text-emerald-900 tabular-nums">
                                                    {prod.see_total_tco2e_per_t.toFixed(4)} tCO₂e/t
                                                </TableCell>
                                                <TableCell className="text-right tabular-nums">
                                                    {prod.net_carbon_price_due_per_t_good !== null
                                                        ? `${prod.carbon_price_currency ?? ""} ${prod.net_carbon_price_due_per_t_good.toFixed(2)}`
                                                        : "—"}
                                                </TableCell>
                                                <TableCell className="text-center">
                                                    <div className="flex items-center justify-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditingProduct(prod);
                                                                setIsProductModalOpen(true);
                                                            }}
                                                            className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                                                            title={canWrite ? "Edit Product" : "Inspect Product"}>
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
                                                                    setProductToDelete(prod);
                                                                }}
                                                                className="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                                                                title="Delete Product">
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

                    {/* 3. Summary_Communication Sign-Off */}
                    {communication && (
                        <Card className="p-5 border-outline-variant/60 bg-surface-container-low/40 space-y-3">
                            <h2 className="font-display text-base font-bold text-slate-900 border-b border-outline-variant/40 pb-2">
                                3. Summary_Communication Review
                            </h2>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                                <div className="rounded-lg bg-white p-3 border border-slate-200">
                                    <span className="block text-[10px] font-bold uppercase text-slate-400">
                                        Data Quality Statement
                                    </span>
                                    <p className="font-medium text-slate-800 mt-1">
                                        {communication.data_quality_statement || "Not specified in Sheet C"}
                                    </p>
                                </div>
                                <div className="rounded-lg bg-white p-3 border border-slate-200">
                                    <span className="block text-[10px] font-bold uppercase text-slate-400">
                                        Verification Status
                                    </span>
                                    <p className="font-medium text-slate-800 mt-1">
                                        {communication.data_verification_status || "Not specified in Sheet C"}
                                    </p>
                                </div>
                                <div className="rounded-lg bg-white p-3 border border-slate-200">
                                    <span className="block text-[10px] font-bold uppercase text-slate-400">
                                        Default Justification
                                    </span>
                                    <p className="font-medium text-slate-800 mt-1">
                                        {communication.default_values_justification || "Not applicable / Not set"}
                                    </p>
                                </div>
                            </div>
                        </Card>
                    )}
                </div>
            )}

            {selectedInstallation && (
                <CBAMProductModal
                    isOpen={isProductModalOpen}
                    installation={selectedInstallation}
                    products={products}
                    productToEdit={editingProduct}
                    readOnly={!canWrite}
                    onClose={() => {
                        setIsProductModalOpen(false);
                        setEditingProduct(null);
                    }}
                    onSubmit={handleSaveProduct}
                    isSubmitting={createProduct.isPending || updateProduct.isPending}
                />
            )}

            <CBAMConfirmDialog
                isOpen={Boolean(productToDelete)}
                onClose={() => {
                    setDeleteError(null);
                    setProductToDelete(null);
                }}
                onConfirm={handleConfirmDeleteProduct}
                title="Delete Declared Product?"
                description={
                    productToDelete
                        ? `Remove slot #${productToDelete.slot_index} ("${productToDelete.product_name}", CN ${productToDelete.cn_code}) from Summary_Products?`
                        : ""
                }
                confirmLabel="Delete Product"
                isPending={deleteProduct.isPending}
                errorMessage={deleteError}
            />

            <AiAssistantFAB />
        </div>
    );
}
