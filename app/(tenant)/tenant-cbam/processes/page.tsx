import type { Metadata } from "next";
import { CBAMProcessesDataView } from "@/components/cbam/CBAMProcessesDataView";
import { ProtectedRoute } from "@/components/rbac/ProtectedRoute";

export const metadata: Metadata = {
    title: "Production Processes Data (Sheet D) | EU CBAM | GreenLedger™ ESG",
    description:
        "Manage Sheet D production route amounts, process-to-process allocations, heat, waste gas, and electricity attribution.",
};

export default function CBAMProcessesPage() {
    return (
        <ProtectedRoute feature="cbam" requiredLevel="read" featureTitle="EU CBAM Sheet D Processes">
            <CBAMProcessesDataView />
        </ProtectedRoute>
    );
}
