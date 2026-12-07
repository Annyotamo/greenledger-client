"use client";

import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import type { CBAMProcessAllocationItem, CBAMRouteAmountItem } from "@/lib/cbam/types";

interface RouteAmountEditorProps {
    label: string;
    items: CBAMRouteAmountItem[];
    maxItems?: number;
    readOnly?: boolean;
    onChange: (items: CBAMRouteAmountItem[]) => void;
}

export function RouteAmountEditor({
    label,
    items,
    maxItems = 8,
    readOnly = false,
    onChange,
}: RouteAmountEditorProps) {
    function handleAdd() {
        if (readOnly || items.length >= maxItems) return;
        onChange([...items, { route_name: "", amount_tonnes: 0 }]);
    }

    function handleUpdate(index: number, patch: Partial<CBAMRouteAmountItem>) {
        const next = items.map((item, idx) => (idx === index ? { ...item, ...patch } : item));
        onChange(next);
    }

    function handleRemove(index: number) {
        if (readOnly) return;
        onChange(items.filter((_, idx) => idx !== index));
    }

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                    {label} ({items.length}/{maxItems})
                </span>
                {!readOnly && (
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={items.length >= maxItems}
                        onClick={handleAdd}
                        className="h-7 px-2 text-[11px] gap-1">
                        <MaterialIcon name="add" size="xs" />
                        <span>Add Route</span>
                    </Button>
                )}
            </div>

            {items.length === 0 ? (
                <p className="text-[11px] text-slate-400 italic">
                    No route amounts added yet.
                </p>
            ) : (
                <div className="space-y-2">
                    {items.map((item, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                            <input
                                type="text"
                                disabled={readOnly}
                                value={item.route_name}
                                onChange={(e) =>
                                    handleUpdate(idx, { route_name: e.target.value })
                                }
                                placeholder="Production route name"
                                className="col-span-7 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                            />
                            <input
                                type="number"
                                step="any"
                                min="0"
                                disabled={readOnly}
                                value={item.amount_tonnes}
                                onChange={(e) =>
                                    handleUpdate(idx, {
                                        amount_tonnes: Math.max(0, Number(e.target.value) || 0),
                                    })
                                }
                                placeholder="Tonnes"
                                className="col-span-4 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:bg-slate-100"
                            />
                            {!readOnly && (
                                <button
                                    type="button"
                                    onClick={() => handleRemove(idx)}
                                    className="col-span-1 p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                                    title="Remove route">
                                    <MaterialIcon name="delete" size="xs" />
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

interface ProcessAllocationEditorProps {
    label: string;
    items: CBAMProcessAllocationItem[];
    targetOptions: Array<{ process_id: string; process_name: string }>;
    maxItems?: number;
    readOnly?: boolean;
    onChange: (items: CBAMProcessAllocationItem[]) => void;
}

export function ProcessAllocationEditor({
    label,
    items,
    targetOptions,
    maxItems = 10,
    readOnly = false,
    onChange,
}: ProcessAllocationEditorProps) {
    function handleAdd() {
        if (readOnly || items.length >= maxItems || targetOptions.length === 0) return;
        const unused = targetOptions.find(
            (opt) => !items.some((item) => item.target_process_id === opt.process_id),
        );
        onChange([
            ...items,
            {
                target_process_id: unused?.process_id ?? targetOptions[0].process_id,
                amount_tonnes: 0,
            },
        ]);
    }

    function handleUpdate(index: number, patch: Partial<CBAMProcessAllocationItem>) {
        onChange(items.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
    }

    function handleRemove(index: number) {
        if (readOnly) return;
        onChange(items.filter((_, idx) => idx !== index));
    }

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                    {label} ({items.length}/{maxItems})
                </span>
                {!readOnly && (
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={items.length >= maxItems || targetOptions.length === 0}
                        onClick={handleAdd}
                        className="h-7 px-2 text-[11px] gap-1">
                        <MaterialIcon name="add" size="xs" />
                        <span>Add Link</span>
                    </Button>
                )}
            </div>

            {targetOptions.length === 0 ? (
                <p className="text-[11px] text-slate-400 italic">
                    No eligible target processes available.
                </p>
            ) : items.length === 0 ? (
                <p className="text-[11px] text-slate-400 italic">
                    No internal process consumption links added.
                </p>
            ) : (
                <div className="space-y-2">
                    {items.map((item, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                            <select
                                disabled={readOnly}
                                value={item.target_process_id}
                                onChange={(e) =>
                                    handleUpdate(idx, { target_process_id: e.target.value })
                                }
                                className="col-span-7 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100">
                                {targetOptions.map((opt) => (
                                    <option key={opt.process_id} value={opt.process_id}>
                                        {opt.process_id} — {opt.process_name}
                                    </option>
                                ))}
                            </select>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                disabled={readOnly}
                                value={item.amount_tonnes}
                                onChange={(e) =>
                                    handleUpdate(idx, {
                                        amount_tonnes: Math.max(0, Number(e.target.value) || 0),
                                    })
                                }
                                placeholder="Tonnes"
                                className="col-span-4 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums disabled:bg-slate-100"
                            />
                            {!readOnly && (
                                <button
                                    type="button"
                                    onClick={() => handleRemove(idx)}
                                    className="col-span-1 p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                                    title="Remove link">
                                    <MaterialIcon name="delete" size="xs" />
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
