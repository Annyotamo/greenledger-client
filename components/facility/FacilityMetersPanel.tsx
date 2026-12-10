"use client";

import { useState, type FormEvent } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Authorize } from "@/components/rbac/Authorize";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { CustomSelect } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
    useCreateFacilityMeter,
    useDeleteFacilityMeter,
    useFacilityMeters,
    useUpdateFacilityMeter,
} from "@/lib/facility/hooks";
import {
    METER_TYPE_LABELS,
    type FacilityMeter,
    type MeterStatus,
    type MeterType,
} from "@/lib/facility/types";
import { getErrorMessage } from "@/lib/utils/error";

const METER_TYPE_OPTIONS = (Object.keys(METER_TYPE_LABELS) as MeterType[]).map((key) => ({
    value: key,
    label: METER_TYPE_LABELS[key],
}));

const METER_STATUS_OPTIONS: { value: MeterStatus; label: string }[] = [
    { value: "active", label: "Active" },
    { value: "inactive", label: "Inactive" },
    { value: "decommissioned", label: "Decommissioned" },
];

interface FacilityMetersPanelProps {
    facilityId: string;
}

export function FacilityMetersPanel({ facilityId }: FacilityMetersPanelProps) {
    const { data: meters = [], isLoading, isError } = useFacilityMeters(facilityId, { active_only: false });
    const createMutation = useCreateFacilityMeter(facilityId);
    const updateMutation = useUpdateFacilityMeter(facilityId);
    const deleteMutation = useDeleteFacilityMeter(facilityId);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingMeter, setEditingMeter] = useState<FacilityMeter | null>(null);
    const [name, setName] = useState("");
    const [meterIdentifier, setMeterIdentifier] = useState("");
    const [serialNumber, setSerialNumber] = useState("");
    const [meterType, setMeterType] = useState<MeterType>("electricity");
    const [meterStatus, setMeterStatus] = useState<MeterStatus>("active");
    const [installedOn, setInstalledOn] = useState("");
    const [description, setDescription] = useState("");
    const [formError, setFormError] = useState<string | null>(null);

    const openCreate = () => {
        setEditingMeter(null);
        setName("");
        setMeterIdentifier("");
        setSerialNumber("");
        setMeterType("electricity");
        setMeterStatus("active");
        setInstalledOn("");
        setDescription("");
        setFormError(null);
        setIsModalOpen(true);
    };

    const openEdit = (meter: FacilityMeter) => {
        setEditingMeter(meter);
        setName(meter.name);
        setMeterIdentifier(meter.meterIdentifier);
        setSerialNumber(meter.serialNumber ?? "");
        setMeterType(meter.meterType);
        setMeterStatus(meter.meterStatus);
        setInstalledOn(meter.installedOn ?? "");
        setDescription(meter.description ?? "");
        setFormError(null);
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !meterIdentifier.trim()) {
            setFormError("Meter name and identifier are required.");
            return;
        }
        setFormError(null);
        try {
            if (editingMeter) {
                await updateMutation.mutateAsync({
                    meterId: editingMeter.id,
                    payload: {
                        name: name.trim(),
                        meterIdentifier: meterIdentifier.trim(),
                        serialNumber: serialNumber.trim() || null,
                        meterType,
                        meterStatus,
                        installedOn: installedOn || null,
                        description: description.trim() || null,
                    },
                });
            } else {
                await createMutation.mutateAsync({
                    name: name.trim(),
                    meterIdentifier: meterIdentifier.trim(),
                    serialNumber: serialNumber.trim() || null,
                    meterType,
                    installedOn: installedOn || null,
                    description: description.trim() || null,
                });
            }
            setIsModalOpen(false);
        } catch (err) {
            setFormError(getErrorMessage(err));
        }
    };

    const handleDecommission = async (meterId: string) => {
        try {
            await deleteMutation.mutateAsync(meterId);
        } catch (err) {
            setFormError(getErrorMessage(err));
        }
    };

    return (
        <>
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} maxWidthClass="max-w-lg">
                <div className="space-y-5">
                    <div className="flex items-center justify-between">
                        <h3 className="font-display text-headline-sm text-primary">
                            {editingMeter ? "Edit Facility Meter" : "Register Facility Meter"}
                        </h3>
                        <button
                            type="button"
                            onClick={() => setIsModalOpen(false)}
                            className="rounded-full p-1 text-on-surface-variant hover:bg-surface-container-high cursor-pointer">
                            <MaterialIcon name="close" size="sm" />
                        </button>
                    </div>

                    {formError && (
                        <div className="rounded-lg border border-error/30 bg-error-container/20 px-3 py-2 text-xs text-on-error-container">
                            {formError}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                    Meter Name *
                                </label>
                                <Input
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="e.g. Main HV Substation"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                    Meter Identifier *
                                </label>
                                <Input
                                    value={meterIdentifier}
                                    onChange={(e) => setMeterIdentifier(e.target.value)}
                                    placeholder="e.g. MTR-EL-01"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                    Meter Type *
                                </label>
                                <CustomSelect
                                    options={METER_TYPE_OPTIONS}
                                    value={meterType}
                                    onChange={(val) => setMeterType(val as MeterType)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                    Serial Number
                                </label>
                                <Input
                                    value={serialNumber}
                                    onChange={(e) => setSerialNumber(e.target.value)}
                                    placeholder="Optional"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                    Installed On
                                </label>
                                <DatePicker
                                    value={installedOn}
                                    onChange={setInstalledOn}
                                    placeholder="Select date"
                                />
                            </div>
                            {editingMeter && (
                                <div className="space-y-1.5">
                                    <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                        Status
                                    </label>
                                    <CustomSelect
                                        options={METER_STATUS_OPTIONS}
                                        value={meterStatus}
                                        onChange={(val) => setMeterStatus(val as MeterStatus)}
                                    />
                                </div>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                Description
                            </label>
                            <Input
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Location or feeder details"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="primary"
                                disabled={createMutation.isPending || updateMutation.isPending}>
                                {createMutation.isPending || updateMutation.isPending
                                    ? "Saving..."
                                    : editingMeter
                                      ? "Update Meter"
                                      : "Register Meter"}
                            </Button>
                        </div>
                    </form>
                </div>
            </Modal>

            <Card className="overflow-hidden">
                <CardHeader tone="strip">
                    <div className="flex items-center gap-2.5">
                        <MaterialIcon name="electric_meter" size="sm" className="text-primary" />
                        <h3 className="font-display text-headline-sm text-primary">Facility Meters</h3>
                    </div>
                    <Authorize feature="facilities" level="write">
                        <Button type="button" variant="primary" size="sm" onClick={openCreate}>
                            <MaterialIcon name="add" size="xs" />
                            <span>Add Meter</span>
                        </Button>
                    </Authorize>
                </CardHeader>
                <CardBody className="p-0">
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Meter / Identifier</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>Serial No.</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-center py-8 text-on-surface-variant">
                                            Loading meters...
                                        </TableCell>
                                    </TableRow>
                                ) : isError ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-center py-8 text-error">
                                            Failed to load meters.
                                        </TableCell>
                                    </TableRow>
                                ) : meters.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-center py-8 text-on-surface-variant">
                                            No meters registered for this facility yet.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    meters.map((meter) => (
                                        <TableRow key={meter.id}>
                                            <TableCell>
                                                <div className="font-semibold text-primary">{meter.name}</div>
                                                <div className="font-mono text-xs text-on-surface-variant">
                                                    {meter.meterIdentifier}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="tag" size="sm">
                                                    {METER_TYPE_LABELS[meter.meterType] || meter.meterType}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="font-mono text-xs text-on-surface-variant">
                                                {meter.serialNumber || "—"}
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={
                                                        meter.meterStatus === "active"
                                                            ? "positive"
                                                            : meter.meterStatus === "decommissioned"
                                                              ? "negative"
                                                              : "neutral"
                                                    }
                                                    size="sm">
                                                    {meter.meterStatus}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Authorize feature="facilities" level="write">
                                                    <div className="inline-flex items-center gap-1">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => openEdit(meter)}>
                                                            Edit
                                                        </Button>
                                                        {meter.meterStatus !== "decommissioned" && (
                                                            <Button
                                                                type="button"
                                                                variant="danger"
                                                                size="sm"
                                                                disabled={deleteMutation.isPending}
                                                                onClick={() => handleDecommission(meter.id)}>
                                                                Decommission
                                                            </Button>
                                                        )}
                                                    </div>
                                                </Authorize>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardBody>
            </Card>
        </>
    );
}
