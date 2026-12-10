"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FacilityForm } from "@/components/facility/FacilityForm";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";
import { useCreateFacility } from "@/lib/facility/hooks";
import type { CreateFacilityPayload } from "@/lib/facility/types";
import { getErrorMessage } from "@/lib/utils/error";

function CreateFacilityContent() {
    const router = useRouter();
    const { mutateAsync, isPending } = useCreateFacility();
    const [submitError, setSubmitError] = useState<string | null>(null);

    const handleSubmit = async (payload: CreateFacilityPayload) => {
        setSubmitError(null);
        try {
            const created = await mutateAsync(payload);
            router.push(`/facilities/${created.id}`);
        } catch (err) {
            setSubmitError(getErrorMessage(err));
        }
    };

    return (
        <div className="max-w-5xl mx-auto py-8 px-container-margin animate-fade-up">
            <div className="flex items-center gap-2 mb-6 text-on-surface-variant font-mono text-label-md">
                <Link href="/facilities" className="hover:text-primary transition-colors">
                    Facilities
                </Link>
                <MaterialIcon name="chevron_right" size="xs" />
                <span className="text-primary font-semibold">Register New Facility</span>
            </div>

            <header className="mb-8">
                <h1 className="font-display text-headline-lg text-primary mb-1.5">
                    Facility Registration
                </h1>
                <p className="text-on-surface-variant font-sans text-body-md">
                    Pin the operational site on Ola Maps, configure ESG boundaries, and set default grid
                    metadata.
                </p>
            </header>

            <FacilityForm
                mode="create"
                onSubmit={(payload) => handleSubmit(payload as CreateFacilityPayload)}
                isSubmitting={isPending}
                submitError={submitError}
                onCancel={() => router.push("/facilities")}
            />
        </div>
    );
}

export default function CreateFacilityPage() {
    return (
        <ProtectedRoute feature="facilities" requiredLevel="write" featureTitle="Create Facility">
            <CreateFacilityContent />
        </ProtectedRoute>
    );
}
