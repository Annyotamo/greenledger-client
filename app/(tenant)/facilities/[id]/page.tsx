"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { FacilityContactsPanel } from "@/components/facility/FacilityContactsPanel";
import { FacilityForm } from "@/components/facility/FacilityForm";
import { FacilityMetersPanel } from "@/components/facility/FacilityMetersPanel";
import { FacilitySubUnitsModal } from "@/components/facility/FacilitySubUnitsModal";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Authorize } from "@/components/rbac/Authorize";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { useDeleteFacility, useFacility, useUpdateFacility } from "@/lib/facility/hooks";
import {
    FACILITY_STATUS_LABELS,
    formatFacilityTypeLabel,
    type FacilityStatus,
    type UpdateFacilityPayload,
} from "@/lib/facility/types";
import { getErrorMessage } from "@/lib/utils/error";

type DetailTab = "details" | "contacts" | "meters";

function FacilityDetailContent() {
    const params = useParams<{ id: string }>();
    const router = useRouter();
    const facilityId = params?.id ?? "";

    const { data: facility, isLoading, isError, error } = useFacility(facilityId);
    const updateMutation = useUpdateFacility(facilityId);
    const deleteMutation = useDeleteFacility();

    const [activeTab, setActiveTab] = useState<DetailTab>("details");
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
    const [isSubUnitsOpen, setIsSubUnitsOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const handleUpdate = async (payload: UpdateFacilityPayload) => {
        setSubmitError(null);
        setSaveSuccess(null);
        if (Object.keys(payload).length === 0) {
            setSaveSuccess("No changes detected.");
            return;
        }
        try {
            await updateMutation.mutateAsync(payload);
            setSaveSuccess("Facility updated successfully.");
        } catch (err) {
            setSubmitError(getErrorMessage(err));
        }
    };

    const handleDelete = async () => {
        setDeleteError(null);
        try {
            await deleteMutation.mutateAsync(facilityId);
            router.push("/facilities");
        } catch (err) {
            setDeleteError(getErrorMessage(err));
        }
    };

    if (isLoading) {
        return (
            <div className="max-w-5xl mx-auto py-12 px-container-margin">
                <Card className="p-12 text-center text-on-surface-variant font-sans text-body-md">
                    Loading facility details...
                </Card>
            </div>
        );
    }

    if (isError || !facility) {
        return (
            <div className="max-w-5xl mx-auto py-12 px-container-margin space-y-4">
                <Card className="p-8 text-center space-y-3">
                    <p className="font-sans text-body-md text-error">
                        {getErrorMessage(error, "Facility not found or you do not have access.")}
                    </p>
                    <Link href="/facilities">
                        <Button variant="secondary">Back to Facilities</Button>
                    </Link>
                </Card>
            </div>
        );
    }

    const statusLabel =
        FACILITY_STATUS_LABELS[facility.facilityStatus as FacilityStatus] || facility.facilityStatus;

    return (
        <div className="max-w-5xl mx-auto py-8 px-container-margin space-y-6 animate-fade-up">
            {isSubUnitsOpen && (
                <FacilitySubUnitsModal
                    facility={facility}
                    onClose={() => setIsSubUnitsOpen(false)}
                />
            )}

            <Modal
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                maxWidthClass="max-w-md">
                <div className="space-y-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-error-container text-on-error-container">
                            <MaterialIcon name="delete_forever" size="md" />
                        </div>
                        <div>
                            <h3 className="font-display text-headline-sm text-primary">
                                Delete Facility
                            </h3>
                            <p className="font-sans text-body-sm text-on-surface-variant">
                                Soft-delete {facility.name} ({facility.facilityCode})
                            </p>
                        </div>
                    </div>
                    <p className="font-sans text-body-sm text-on-surface-variant">
                        Facilities with fuel or electricity activities in an open reporting period cannot be
                        deleted.
                    </p>
                    {deleteError && (
                        <div className="rounded-lg border border-error/30 bg-error-container/20 px-3 py-2 text-xs text-on-error-container">
                            {deleteError}
                        </div>
                    )}
                    <div className="flex justify-end gap-2 pt-2">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setIsDeleteModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="danger"
                            disabled={deleteMutation.isPending}
                            onClick={handleDelete}>
                            {deleteMutation.isPending ? "Deleting..." : "Confirm Delete"}
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-on-surface-variant font-mono text-label-md">
                <Link href="/facilities" className="hover:text-primary transition-colors">
                    Facilities
                </Link>
                <MaterialIcon name="chevron_right" size="xs" />
                <span className="text-primary font-semibold">{facility.name}</span>
            </div>

            {/* Header */}
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="font-display text-headline-lg text-primary">{facility.name}</h1>
                        <Badge
                            variant={facility.facilityStatus === "active" ? "positive" : "neutral"}
                            size="md">
                            {statusLabel}
                        </Badge>
                        <Badge variant="tag" size="md">
                            {formatFacilityTypeLabel(facility.facilityType)}
                        </Badge>
                    </div>
                    <p className="font-mono text-xs text-on-surface-variant">
                        {facility.facilityCode} · {facility.city}
                        {facility.state ? `, ${facility.state}` : ""}, {facility.country}
                        {facility.latitude !== null && facility.longitude !== null
                            ? ` · ${facility.latitude.toFixed(6)}, ${facility.longitude.toFixed(6)}`
                            : " · Unpinned"}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setIsSubUnitsOpen(true)}>
                        <MaterialIcon name="layers" size="sm" className="text-secondary" />
                        <span>Sub-Units ({facility.subUnits.length})</span>
                    </Button>
                    <Authorize feature="facilities" level="write">
                        <Button
                            type="button"
                            variant="danger"
                            onClick={() => {
                                setDeleteError(null);
                                setIsDeleteModalOpen(true);
                            }}>
                            <MaterialIcon name="delete_outline" size="sm" />
                            <span>Delete</span>
                        </Button>
                    </Authorize>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-1 rounded-lg border border-outline-variant/60 bg-surface-container-low p-1 w-fit">
                {(
                    [
                        { id: "details", label: "Profile & Geospatial" },
                        { id: "contacts", label: `Contacts (${facility.contacts.length})` },
                        { id: "meters", label: `Meters (${facility.meters.length})` },
                    ] as const
                ).map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`rounded-md px-3.5 py-1.5 font-sans text-xs font-medium transition-all cursor-pointer ${
                            activeTab === tab.id
                                ? "bg-surface-container-lowest text-primary shadow-2xs font-semibold"
                                : "text-on-surface-variant hover:text-on-surface"
                        }`}>
                        {tab.label}
                    </button>
                ))}
            </div>

            {saveSuccess && activeTab === "details" && (
                <div className="rounded-xl border border-secondary/30 bg-secondary-container/20 px-4 py-3 text-sm font-medium text-on-secondary-container flex items-center gap-2">
                    <MaterialIcon name="check_circle" size="sm" />
                    <span>{saveSuccess}</span>
                </div>
            )}

            {activeTab === "details" && (
                <FacilityForm
                    mode="edit"
                    initialFacility={facility}
                    onSubmit={(payload) => handleUpdate(payload as UpdateFacilityPayload)}
                    isSubmitting={updateMutation.isPending}
                    submitError={submitError}
                    onCancel={() => router.push("/facilities")}
                />
            )}

            {activeTab === "contacts" && <FacilityContactsPanel facilityId={facility.id} />}
            {activeTab === "meters" && <FacilityMetersPanel facilityId={facility.id} />}
        </div>
    );
}

export default function FacilityDetailPage() {
    return (
        <ProtectedRoute feature="facilities" requiredLevel="read" featureTitle="Facility Details">
            <FacilityDetailContent />
        </ProtectedRoute>
    );
}
