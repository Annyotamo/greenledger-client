"use client";

import { usePathname } from "next/navigation";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { useRiskAssessment } from "@/lib/climateRisk/hooks";
import { DASHBOARD_TABS } from "@/lib/dashboard/data";
import type { DashboardTab } from "@/lib/dashboard/types";
import { cn } from "@/lib/utils/cn";
import { useSidebarStore } from "@/stores/sidebar-store";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { UserNavMenu } from "./UserNavMenu";

type TopBarProps = {
    activeTab: DashboardTab;
    onTabChange: (tab: DashboardTab) => void;
    searchPlaceholder?: string;
};

export function TopBar({ activeTab, onTabChange }: TopBarProps) {
    const collapsed = useSidebarStore((s) => s.collapsed);
    const pathname = usePathname();

    const headerPadding = collapsed ? "6rem" : "17rem";
    const isDashboardRoute = pathname === "/dashboard" || pathname === "/energy-dashboard";
    // A risk assessment page shows its name, not its id. Same query as the page itself, so no extra request.
    const riskId = pathname?.match(/^\/risk-assessment\/([0-9a-f-]{36})$/i)?.[1] ?? "";
    const risk = useRiskAssessment(riskId).data?.assessment;

    return (
        <header
            style={{ paddingLeft: headerPadding }}
            className="fixed top-0 z-40 flex h-16 w-full items-center justify-between border-b border-outline-variant bg-surface pr-gutter transition-[padding-left] duration-300">
            <div className="flex w-full max-w-5xl items-center gap-8">
                {isDashboardRoute ? (
                    <div className="flex rounded-lg border border-outline-variant/50 bg-surface-container-low p-1">
                        {DASHBOARD_TABS.map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => onTabChange(tab.id)}
                                className={cn(
                                    "rounded-md px-3.5 py-1 text-xs font-sans font-medium transition-all select-none cursor-pointer",
                                    activeTab === tab.id
                                        ? "bg-white text-primary shadow-2xs font-semibold"
                                        : "text-on-surface-variant hover:text-on-surface",
                                )}>
                                {tab.label}
                            </button>
                        ))}
                    </div>
                ) : (
                    <div className="flex items-center gap-2 font-sans text-xs font-medium text-primary">
                        <span className="text-secondary font-semibold uppercase tracking-wider text-[11px]">GreenLedger™ ESG</span>
                        <span className="text-on-surface-variant/60">/</span>
                        <span className="capitalize text-on-surface font-semibold">{(riskId ? "/risk-assessment" : pathname)?.replace(/^\//, "").replace(/-/g, " ") || "Dashboard"}</span>
                        {risk && (
                            <>
                                <span className="text-on-surface-variant/60">/</span>
                                <span className="text-on-surface font-semibold">
                                    FY {risk.reporting_year} assessment v{risk.version}
                                </span>
                            </>
                        )}
                    </div>
                )}
            </div>

            <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                    <NotificationBell />
                    <button
                        type="button"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant transition-all duration-150 hover:bg-surface-container-high hover:text-primary hover:ring-1 hover:ring-outline-variant/60 active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                        title="Help & Documentation"
                        aria-label="Help">
                        <MaterialIcon name="help_outline" size="lg" />
                    </button>
                </div>

                <div className="h-6 w-[1px] bg-outline-variant/60" />

                <UserNavMenu />
            </div>
        </header>
    );
}
