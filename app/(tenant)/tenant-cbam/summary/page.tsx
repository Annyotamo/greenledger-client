import type { Metadata } from "next";
import { CBAMSummaryView } from "@/components/cbam/CBAMSummaryView";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";

export const metadata: Metadata = {
    title: "Summary & Products (Leontief SEE) | EU CBAM | GreenLedger™ ESG",
    description:
        "Leontief Specific Embedded Emissions matrix, Sheet C/D reconciliation, 8-digit customs products, and Communication review.",
};

export default function CBAMSummaryPage() {
    return (
        <ProtectedRoute
            feature="cbam"
            requiredLevel="read"
            featureTitle="EU CBAM Summary & Products">
            <CBAMSummaryView />
        </ProtectedRoute>
    );
}
