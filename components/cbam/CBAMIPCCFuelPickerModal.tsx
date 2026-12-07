"use client";

import { useMemo, useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { useCbamIpccFuels } from "@/lib/cbam/hooks";
import type { CBAMIPCCFuelOption } from "@/lib/cbam/types";

interface CBAMIPCCFuelPickerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelectFuel: (fuel: CBAMIPCCFuelOption) => void;
}

export function CBAMIPCCFuelPickerModal({
    isOpen,
    onClose,
    onSelectFuel,
}: CBAMIPCCFuelPickerModalProps) {
    const [search, setSearch] = useState("");
    const { data: fuels = [], isLoading } = useCbamIpccFuels();

    const filteredFuels = useMemo(() => {
        if (!search) return fuels;
        const q = search.toLowerCase();
        return fuels.filter(
            (f) =>
                f.fuel_name.toLowerCase().includes(q) ||
                f.unit_symbol.toLowerCase().includes(q) ||
                f.unit_name.toLowerCase().includes(q) ||
                (f.fuel_details?.category_name || "").toLowerCase().includes(q),
        );
    }, [fuels, search]);

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            maxWidthClass="max-w-3xl"
            className="p-0 overflow-hidden">
            <div className="flex max-h-[88vh] flex-col font-sans">
                {/* Modal Header */}
                <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/50">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                            <MaterialIcon name="local_gas_station" size="sm" />
                        </div>
                        <div>
                            <h3 className="font-display text-base font-bold text-slate-900">
                                Select Standard IPCC Combustion Fuel
                            </h3>
                            <p className="font-sans text-xs text-slate-500">
                                Official EU CBAM fallback fuels — backend resolves unit-converted EF and NCV automatically.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close fuel picker"
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer">
                        <MaterialIcon name="close" size="sm" />
                    </button>
                </div>

                {/* Search Bar */}
                <div className="p-4 border-b border-slate-200 bg-white">
                    <div className="relative">
                        <MaterialIcon
                            name="search"
                            size="sm"
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 !text-[16px]"
                        />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search IPCC fuel name (e.g. crude oil, anthracite, natural gas, diesel, coal)..."
                            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 font-sans text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-primary"
                            autoFocus
                        />
                    </div>
                </div>

                {/* Fuels Table Container */}
                <div className="flex-1 overflow-y-auto max-h-[52vh] p-4">
                    <div className="rounded-lg border border-slate-200 overflow-hidden">
                        <Table>
                            <TableHeader className="bg-slate-50">
                                <TableRow>
                                    <TableHead className="font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                        Fuel Name
                                    </TableHead>
                                    <TableHead className="font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                        Unit
                                    </TableHead>
                                    <TableHead className="font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                                        NCV (GJ/t)
                                    </TableHead>
                                    <TableHead className="font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                                        CO₂ Factor
                                    </TableHead>
                                    <TableHead className="w-24 font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-center">
                                        Action
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={5}
                                            className="text-center py-10 font-sans text-xs text-slate-400">
                                            Loading IPCC reference factors...
                                        </TableCell>
                                    </TableRow>
                                ) : filteredFuels.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={5}
                                            className="text-center py-10 font-sans text-xs text-slate-400">
                                            No matching IPCC fuels found.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    filteredFuels.map((fuel) => (
                                        <TableRow
                                            key={fuel.id}
                                            className="hover:bg-slate-50 font-sans text-xs transition-colors">
                                            <TableCell>
                                                <div className="font-semibold text-slate-900">
                                                    {fuel.fuel_name}
                                                </div>
                                                {fuel.fuel_details?.category_name && (
                                                    <div className="text-[10px] text-slate-400 mt-0.5">
                                                        {fuel.fuel_details.category_name}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-slate-600">
                                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                                                    {fuel.unit_symbol}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-right font-medium text-slate-700 tabular-nums">
                                                {fuel.fuel_profile?.net_cv_gj_per_tonne !== null &&
                                                fuel.fuel_profile?.net_cv_gj_per_tonne !== undefined
                                                    ? fuel.fuel_profile.net_cv_gj_per_tonne.toLocaleString(
                                                          "en-US",
                                                          { maximumFractionDigits: 3 },
                                                      )
                                                    : "—"}
                                            </TableCell>
                                            <TableCell className="text-right font-mono font-bold text-slate-900 tabular-nums">
                                                {fuel.kg_co2e_of_co2 !== null &&
                                                fuel.kg_co2e_of_co2 !== undefined
                                                    ? fuel.kg_co2e_of_co2.toLocaleString("en-US", {
                                                          maximumFractionDigits: 4,
                                                      })
                                                    : fuel.default_ef_tco2_per_unit !== null &&
                                                      fuel.default_ef_tco2_per_unit !== undefined
                                                    ? fuel.default_ef_tco2_per_unit.toLocaleString(
                                                          "en-US",
                                                          { maximumFractionDigits: 4 },
                                                      )
                                                    : "—"}
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <Button
                                                    type="button"
                                                    variant="secondary"
                                                    size="sm"
                                                    onClick={() => {
                                                        onSelectFuel(fuel);
                                                        onClose();
                                                    }}
                                                    className="text-xs font-semibold h-7 px-2.5 text-emerald-800 bg-emerald-50 border-emerald-200 hover:bg-emerald-100">
                                                    Select
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </div>

                {/* Modal Footer */}
                <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 bg-slate-50/70">
                    <span className="font-sans text-[11px] text-slate-500">
                        Total {filteredFuels.length} IPCC factor entries
                    </span>
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={onClose}
                        className="text-xs">
                        Cancel
                    </Button>
                </div>
            </div>
        </Modal>
    );
}
