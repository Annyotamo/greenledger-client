import type { Metadata } from "next";
import { CBAMPrecursorsDataView } from "@/components/cbam/CBAMPrecursorsDataView";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";

export const metadata: Metadata = {
    title: "Purchased Precursors Data (Sheet E) | EU CBAM | GreenLedger™ ESG",
    description:
        "Manage Sheet E purchased precursor allocations, embedded emissions, and default value justifications.",
};

export default function CBAMPrecursorsPage() {
    return (
        <ProtectedRoute
            feature="cbam"
            requiredLevel="read"
            featureTitle="EU CBAM Sheet E Precursors">
            <CBAMPrecursorsDataView />
        </ProtectedRoute>
    );
}
