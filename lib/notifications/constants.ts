import type {
    NotificationCategory,
    NotificationEventType,
    NotificationSeverity,
} from "./types";

/**
 * 6 Events that ALWAYS force in_app_enabled = true, immediate delivery,
 * and ignore quiet hours & snooze. The UI must show a lock icon and disable toggling.
 */
export const SECURITY_CRITICAL_EVENTS: ReadonlySet<NotificationEventType> = new Set([
    "user_deactivated",
    "user_deleted",
    "user_mfa_enabled",
    "user_mfa_disabled",
    "user_password_changed",
    "user_security_alert",
]);

/**
 * Events that bypass quiet hours (alerts fire immediately even during quiet hours).
 */
export const BYPASS_QUIET_HOURS_EVENTS: ReadonlySet<NotificationEventType> = new Set([
    "user_role_changed",
    "user_permissions_modified",
    ...SECURITY_CRITICAL_EVENTS,
]);

export interface CategoryMeta {
    id: NotificationCategory;
    label: string;
    icon: string;
    description: string;
}

export const NOTIFICATION_CATEGORIES: CategoryMeta[] = [
    {
        id: "approval",
        label: "Approvals",
        icon: "fact_check",
        description: "Activity submissions, review requests, verifications, and approvals",
    },
    {
        id: "activity",
        label: "Activities",
        icon: "energy_savings_leaf",
        description: "Scope 1 & 2 fuel and electricity logs, bulk imports, and documents",
    },
    {
        id: "scope_3",
        label: "Scope 3",
        icon: "hub",
        description: "Value chain, travel, freight, waste, and investment activities",
    },
    {
        id: "security",
        label: "Security & Auth",
        icon: "shield",
        description: "MFA changes, password resets, account lockouts, and brute-force alerts",
    },
    {
        id: "user_rbac",
        label: "Team & RBAC",
        icon: "group",
        description: "User invites, role updates, permission changes, and facility assignments",
    },
    {
        id: "facility",
        label: "Facilities & Meters",
        icon: "domain",
        description: "Facility lifecycle, meter configuration, and decommissioning notices",
    },
    {
        id: "reporting_period",
        label: "Reporting Periods",
        icon: "event",
        description: "Period creation, status changes, lock milestones, and archiving",
    },
    {
        id: "climate_risk",
        label: "Climate Risk",
        icon: "thunderstorm",
        description: "Risk assessment runs, overrides, version releases, and approvals",
    },
    {
        id: "lwg",
        label: "Leather (LWG)",
        icon: "verified",
        description: "LWG audit scores, predicted medal ratings, bottleneck alerts, and data imports",
    },
    {
        id: "cbam",
        label: "EU CBAM",
        icon: "precision_manufacturing",
        description: "Installation configurations, source stream changes, and calculations",
    },
    {
        id: "brsr",
        label: "SEBI BRSR",
        icon: "description",
        description: "Statutory BRSR report generation and compliance pack downloads",
    },
    {
        id: "eia",
        label: "EIA Air Emissions",
        icon: "air",
        description: "Industrial stack air emission filings and disclosures",
    },
    {
        id: "system",
        label: "System & Governance",
        icon: "settings_suggest",
        description: "ESG configuration updates, factor deprecations, and platform announcements",
    },
    {
        id: "digest",
        label: "Summary Digests",
        icon: "mark_email_unread",
        description: "Scheduled digest summaries and rollup reports",
    },
];

export interface SeverityMeta {
    id: NotificationSeverity;
    label: string;
    icon: string;
    badgeVariant: "neutral" | "positive" | "negative" | "active" | "tag";
    textClass: string;
    bgClass: string;
    borderClass: string;
    dotClass: string;
}

export const NOTIFICATION_SEVERITIES: Record<NotificationSeverity, SeverityMeta> = {
    critical: {
        id: "critical",
        label: "Critical",
        icon: "error",
        badgeVariant: "negative",
        textClass: "text-error",
        bgClass: "bg-error-container/20",
        borderClass: "border-error/40",
        dotClass: "bg-error",
    },
    action_required: {
        id: "action_required",
        label: "Action Required",
        icon: "warning",
        badgeVariant: "active",
        textClass: "text-amber-600 dark:text-amber-400",
        bgClass: "bg-amber-500/10",
        borderClass: "border-amber-500/30",
        dotClass: "bg-amber-500",
    },
    warning: {
        id: "warning",
        label: "Warning",
        icon: "report_problem",
        badgeVariant: "neutral",
        textClass: "text-amber-500",
        bgClass: "bg-amber-500/10",
        borderClass: "border-amber-500/30",
        dotClass: "bg-amber-500",
    },
    success: {
        id: "success",
        label: "Success",
        icon: "check_circle",
        badgeVariant: "positive",
        textClass: "text-secondary",
        bgClass: "bg-secondary-container/20",
        borderClass: "border-secondary/30",
        dotClass: "bg-secondary",
    },
    info: {
        id: "info",
        label: "Info",
        icon: "info",
        badgeVariant: "neutral",
        textClass: "text-blue-500",
        bgClass: "bg-blue-500/10",
        borderClass: "border-blue-500/30",
        dotClass: "bg-blue-500",
    },
};
