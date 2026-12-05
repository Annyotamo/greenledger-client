import type { Metadata } from "next";
import BrsrPage from "@/components/landing/brsr/BrsrPage";

export const metadata: Metadata = {
    title: "BRSR Reporting | GreenLedger™",
    description:
        "The complete SEBI Business Responsibility and Sustainability Report: general disclosures, the NGRBC policy matrix and indicators for all nine principles, with Principle 6 compiled from your plant's activity data.",
};

export default function PublicBrsrPage() {
    return <BrsrPage />;
}
