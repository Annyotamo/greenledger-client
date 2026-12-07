"use client";

import Link from "next/link";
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
import type { CBAMPurchasedPrecursor } from "@/lib/cbam/types";

interface CBAMPrecursorsSummaryTableProps {
    precursors: CBAMPurchasedPrecursor[];
    canWrite?: boolean;
}

export function CBAMPrecursorsSummaryTable({
    precursors,
    canWrite = true,
}: CBAMPrecursorsSummaryTableProps) {
    if (!precursors || precursors.length === 0) {
        return (
            <Card className="p-6 border-outline-variant/60">
                <div className="flex items-center justify-between border-b border-outline-variant/30 pb-3 mb-3">
                    <div className="flex items-center gap-2">
                        <MaterialIcon name="local_shipping" size="sm" className="text-amber-700" />
                        <h3 className="font-display text-sm font-bold text-slate-900">
                            Purchased Precursors (PP1..PP20)
                        </h3>
                    </div>
                    {canWrite && (
                        <Link href="/tenant-cbam/installation">
                            <Button variant="secondary" size="sm" className="font-sans text-xs">
                                Add Precursor
                            </Button>
                        </Link>
                    )}
                </div>
                <p className="font-sans text-xs text-slate-500 text-center py-6">
                    No purchased precursors configured for this installation. Declare upstream imported precursors (PP1..PP20) in Sheet A_InstData when applicable.
                </p>
            </Card>
        );
    }

    return (
        <Card className="p-5 border-outline-variant/60 shadow-sm">
            <div className="flex items-center justify-between border-b border-outline-variant/30 pb-3 mb-3">
                <div className="flex items-center gap-2">
                    <MaterialIcon name="local_shipping" size="sm" className="text-amber-700" />
                    <div>
                        <h3 className="font-display text-sm font-bold text-slate-900">
                            Purchased Precursors (PP1..PP20)
                        </h3>
                        <p className="font-sans text-[11px] text-slate-500">
                            Imported precursor materials linked to supplier origin countries and production routes.
                        </p>
                    </div>
                </div>

                {canWrite && (
                    <Link href="/tenant-cbam/installation">
                        <Button variant="secondary" size="sm" className="gap-1 font-sans text-xs font-semibold">
                            <MaterialIcon name="tune" size="xs" />
                            <span>Manage Precursors</span>
                        </Button>
                    </Link>
                )}
            </div>

            <div className="overflow-x-auto rounded-lg border border-outline-variant/40">
                <Table>
                    <TableHeader className="bg-surface-container-low">
                        <TableRow>
                            <TableHead className="w-16 font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                ID
                            </TableHead>
                            <TableHead className="font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Precursor Name
                            </TableHead>
                            <TableHead className="font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Category
                            </TableHead>
                            <TableHead className="font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Origin Country
                            </TableHead>
                            <TableHead className="font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Routes
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {precursors.map((pp, idx) => (
                            <TableRow key={pp.id || `pp-${idx}`} className="hover:bg-surface-container-low/50">
                                <TableCell className="font-sans font-bold text-xs text-slate-900 tabular-nums">
                                    <span className="inline-flex h-6 px-2 items-center justify-center rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                                        {pp.precursor_id || `PP${idx + 1}`}
                                    </span>
                                </TableCell>
                                <TableCell className="font-sans font-semibold text-xs text-slate-900">
                                    {pp.name}
                                </TableCell>
                                <TableCell className="font-sans text-xs text-slate-700">
                                    {pp.category_name || pp.category_slug || pp.category_id}
                                </TableCell>
                                <TableCell className="font-sans text-xs text-slate-700">
                                    <span className="inline-flex items-center gap-1.5">
                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-800">
                                            {pp.country_code}
                                        </span>
                                        {pp.country_name && <span>{pp.country_name}</span>}
                                    </span>
                                </TableCell>
                                <TableCell>
                                    <div className="flex flex-wrap gap-1.5">
                                        {pp.production_routes && pp.production_routes.length > 0 ? (
                                            pp.production_routes.map((route, rIdx) => (
                                                <span
                                                    key={rIdx}
                                                    className="inline-flex items-center rounded-md bg-surface-container-high border border-outline-variant/60 px-2 py-0.5 font-sans text-[11px] font-medium text-slate-700">
                                                    {route}
                                                </span>
                                            ))
                                        ) : (
                                            <span className="font-sans text-xs text-slate-400 italic">
                                                No routes specified
                                            </span>
                                        )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </Card>
    );
}
