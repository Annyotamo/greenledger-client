import type { Metadata } from "next";
import { CBAMToolsView } from "@/components/cbam/CBAMToolsView";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";

export const metadata: Metadata = {
    title: "CHP Tools & Carbon Price Calculator (Sheet F) | EU CBAM | GreenLedger™ ESG",
    description:
        "Combined Heat and Power reference efficiency allocation and multi-currency Carbon Price Due preview.",
};

export default function CBAMToolsPage() {
    return (
        <ProtectedRoute feature="cbam" requiredLevel="read" featureTitle="EU CBAM Sheet F Tools">
            <CBAMToolsView />
        </ProtectedRoute>
    );
}
