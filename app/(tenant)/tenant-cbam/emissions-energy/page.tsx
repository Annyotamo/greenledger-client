import type { Metadata } from "next";
import { CBAMEmissionsEnergyView } from "@/components/cbam/CBAMEmissionsEnergyView";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";

export const metadata: Metadata = {
    title: "Emissions & Energy Balance (Sheet C) | EU CBAM | GreenLedger™ ESG",
    description:
        "Fuel balance, GHG methodology reconciliation, and EU CBAM data quality statements.",
};

export default function CBAMEmissionsEnergyPage() {
    return (
        <ProtectedRoute feature="cbam" requiredLevel="read" featureTitle="EU CBAM Sheet C Balance">
            <CBAMEmissionsEnergyView />
        </ProtectedRoute>
    );
}
