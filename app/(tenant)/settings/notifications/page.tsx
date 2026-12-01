"use client";

import { useState } from "react";
import Link from "next/link";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import {
    useNotificationPreferences,
    useUpdateNotificationPreferences,
} from "@/lib/notifications/hooks";
import {
    BYPASS_QUIET_HOURS_EVENTS,
    NOTIFICATION_CATEGORIES,
    SECURITY_CRITICAL_EVENTS,
} from "@/lib/notifications/constants";
import type {
    NotificationCategory,
    NotificationDigestFrequency,
    NotificationEffectivePreferencesResponse,
    NotificationEventType,
    NotificationPreferenceUpsertItem,
} from "@/lib/notifications/types";
import { getErrorMessage } from "@/lib/utils/error";
import { cn } from "@/lib/utils/cn";

const COMMON_TIMEZONES = [
    "UTC",
    "Asia/Kolkata",
    "America/New_York",
    "America/Chicago",
    "America/Denver",
    "America/Los_Angeles",
    "Europe/London",
    "Europe/Paris",
    "Europe/Berlin",
    "Asia/Dubai",
    "Asia/Singapore",
    "Asia/Tokyo",
    "Australia/Sydney",
];

const DIGEST_OPTIONS: { id: NotificationDigestFrequency; label: string }[] = [
    { id: "immediate", label: "Immediate (Real-Time)" },
    { id: "hourly", label: "Hourly Digest" },
    { id: "daily", label: "Daily Digest" },
    { id: "weekly", label: "Weekly Digest" },
    { id: "none", label: "None (Disabled)" },
];

function NotificationPreferencesForm({
    prefData,
}: {
    prefData: NotificationEffectivePreferencesResponse;
}) {
    const updatePrefMutation = useUpdateNotificationPreferences();

    const globalRule = prefData.stored_rules.find(
        (r) => r.category === null && r.event_type === null,
    );

    // 1. Global state initialized directly from prefData without cascading renders
    const [globalInApp, setGlobalInApp] = useState(globalRule ? globalRule.in_app_enabled : true);
    const [globalEmail, setGlobalEmail] = useState(globalRule ? globalRule.email_enabled : true);
    const [globalDigest, setGlobalDigest] = useState<NotificationDigestFrequency>(
        globalRule ? globalRule.digest_frequency : "immediate",
    );
    const [quietHoursEnabled, setQuietHoursEnabled] = useState(
        Boolean(globalRule?.quiet_hours_start && globalRule?.quiet_hours_end),
    );
    const [quietHoursStart, setQuietHoursStart] = useState(
        globalRule?.quiet_hours_start ? globalRule.quiet_hours_start.slice(0, 5) : "22:00",
    );
    const [quietHoursEnd, setQuietHoursEnd] = useState(
        globalRule?.quiet_hours_end ? globalRule.quiet_hours_end.slice(0, 5) : "07:00",
    );
    const [timezone, setTimezone] = useState(() => {
        if (globalRule?.timezone) return globalRule.timezone;
        try {
            return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        } catch {
            return "UTC";
        }
    });
    const [mutedUntil, setMutedUntil] = useState<string | null>(globalRule?.muted_until ?? null);

    // 2. Category overrides state
    const [categoryPrefs, setCategoryPrefs] = useState<
        Record<
            string,
            {
                in_app_enabled: boolean;
                email_enabled: boolean;
                digest_frequency: NotificationDigestFrequency;
            }
        >
    >(() => {
        const catMap: Record<
            string,
            {
                in_app_enabled: boolean;
                email_enabled: boolean;
                digest_frequency: NotificationDigestFrequency;
            }
        > = {};
        for (const rule of prefData.stored_rules) {
            if (rule.category && !rule.event_type) {
                catMap[rule.category] = {
                    in_app_enabled: rule.in_app_enabled,
                    email_enabled: rule.email_enabled,
                    digest_frequency: rule.digest_frequency,
                };
            }
        }
        return catMap;
    });

    // 3. Event overrides state
    const [eventOverrides] = useState<
        Record<
            string,
            {
                in_app_enabled: boolean;
                email_enabled: boolean;
                digest_frequency: NotificationDigestFrequency;
            }
        >
    >(() => {
        const evtMap: Record<
            string,
            {
                in_app_enabled: boolean;
                email_enabled: boolean;
                digest_frequency: NotificationDigestFrequency;
            }
        > = {};
        for (const rule of prefData.stored_rules) {
            if (rule.event_type) {
                evtMap[rule.event_type] = {
                    in_app_enabled: rule.in_app_enabled,
                    email_enabled: rule.email_enabled,
                    digest_frequency: rule.digest_frequency,
                };
            }
        }
        return evtMap;
    });

    const [saveSuccess, setSaveSuccess] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [eventSearch, setEventSearch] = useState("");

    const handleSnooze = (hours: number | null) => {
        if (hours === null) {
            setMutedUntil(null);
            return;
        }
        const until = new Date(Date.now() + hours * 3600 * 1000).toISOString();
        setMutedUntil(until);
    };

    const handleCategoryToggle = (
        categoryId: NotificationCategory,
        key: "in_app_enabled" | "email_enabled",
        value: boolean,
    ) => {
        setCategoryPrefs((prev) => {
            const current = prev[categoryId] ?? {
                in_app_enabled: globalInApp,
                email_enabled: globalEmail,
                digest_frequency: globalDigest,
            };
            return {
                ...prev,
                [categoryId]: {
                    ...current,
                    [key]: value,
                    digest_frequency:
                        key === "email_enabled" && !value ? "none" : current.digest_frequency,
                },
            };
        });
    };

    const handleCategoryDigestChange = (
        categoryId: NotificationCategory,
        frequency: NotificationDigestFrequency,
    ) => {
        setCategoryPrefs((prev) => {
            const current = prev[categoryId] ?? {
                in_app_enabled: globalInApp,
                email_enabled: globalEmail,
                digest_frequency: globalDigest,
            };
            return {
                ...prev,
                [categoryId]: {
                    ...current,
                    digest_frequency: frequency,
                    email_enabled: frequency !== "none",
                },
            };
        });
    };

    const handleSave = async () => {
        setSaveSuccess(false);
        setSaveError(null);

        const items: NotificationPreferenceUpsertItem[] = [];

        // 1. Global Rule
        const globalItem: NotificationPreferenceUpsertItem = {
            category: null,
            event_type: null,
            in_app_enabled: globalInApp,
            email_enabled: globalEmail,
            digest_frequency: globalEmail ? globalDigest : "none",
            timezone: timezone || "UTC",
            muted_until: mutedUntil,
            quiet_hours_start: quietHoursEnabled ? `${quietHoursStart}:00` : null,
            quiet_hours_end: quietHoursEnabled ? `${quietHoursEnd}:00` : null,
        };
        items.push(globalItem);

        // 2. Category Rules
        for (const [catId, p] of Object.entries(categoryPrefs)) {
            items.push({
                category: catId as NotificationCategory,
                event_type: null,
                in_app_enabled: p.in_app_enabled,
                email_enabled: p.email_enabled,
                digest_frequency: p.email_enabled ? p.digest_frequency : "none",
            });
        }

        // 3. Event Rules (exclude security-critical from being overridden to disabled)
        for (const [evtType, p] of Object.entries(eventOverrides)) {
            const isSecurity = SECURITY_CRITICAL_EVENTS.has(evtType as NotificationEventType);
            items.push({
                category: null,
                event_type: evtType as NotificationEventType,
                in_app_enabled: isSecurity ? true : p.in_app_enabled,
                email_enabled: p.email_enabled,
                digest_frequency: isSecurity ? "immediate" : p.digest_frequency,
            });
        }

        try {
            await updatePrefMutation.mutateAsync({ preferences: items });
            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 5000);
        } catch (err: unknown) {
            setSaveError(getErrorMessage(err, "Failed to update notification preferences."));
        }
    };

    // Filtered effective events for the advanced table
    const effectiveEvents = prefData.effective_by_event.filter((item) => {
        if (!eventSearch.trim()) return true;
        const q = eventSearch.toLowerCase();
        return item.event_type.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
    });

    return (
        <div className="space-y-6">
            {/* Action Bar */}
            <div className="flex items-center justify-end">
                <button
                    type="button"
                    onClick={handleSave}
                    disabled={updatePrefMutation.isPending}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-2.5 font-sans text-xs font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-50 shadow-sm cursor-pointer">
                    {updatePrefMutation.isPending ? (
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                        <MaterialIcon name="save" size="xs" />
                    )}
                    <span>{updatePrefMutation.isPending ? "Saving..." : "Save Preferences"}</span>
                </button>
            </div>

            {/* Notification Alert Banner */}
            {saveSuccess && (
                <div className="flex items-center gap-2.5 rounded-xl border border-secondary/40 bg-secondary-container/20 p-4 text-xs font-semibold text-secondary animate-fade-up">
                    <MaterialIcon name="check_circle" size="sm" />
                    <span>Your notification preferences have been saved and applied across all delivery channels.</span>
                </div>
            )}
            {saveError && (
                <div className="flex items-center gap-2.5 rounded-xl border border-error/40 bg-error-container/20 p-4 text-xs font-semibold text-error animate-fade-up">
                    <MaterialIcon name="error" size="sm" />
                    <span>{saveError}</span>
                </div>
            )}

            {/* SECTION 1: GLOBAL PREFERENCES CARD */}
            <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 shadow-2xs space-y-6">
                <div className="flex items-center gap-3 border-b border-outline-variant/60 pb-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-container-high text-primary">
                        <MaterialIcon name="tune" size="sm" />
                    </div>
                    <div>
                        <h3 className="font-sans text-sm font-bold text-primary">
                            Global Delivery Channels
                        </h3>
                        <p className="text-xs text-on-surface-variant">
                            Baseline settings for in-app alerts, email deliveries, and quiet schedule.
                        </p>
                    </div>
                </div>

                {/* Master Toggles Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* In-App Bell & Live Toast */}
                    <div className="flex items-center justify-between rounded-xl border border-outline-variant/60 bg-surface-container-low/50 p-4">
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                                <MaterialIcon name="notifications" size="xs" className="text-secondary" />
                                <p className="font-sans text-xs font-bold text-primary">In-App Notifications</p>
                            </div>
                            <p className="text-[11px] text-on-surface-variant">
                                Display notification bell counters and live pop-up toast banners.
                            </p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={globalInApp}
                                onChange={(e) => setGlobalInApp(e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5 bg-outline-variant peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-secondary"></div>
                        </label>
                    </div>

                    {/* Email Notifications */}
                    <div className="flex items-center justify-between rounded-xl border border-outline-variant/60 bg-surface-container-low/50 p-4">
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                                <MaterialIcon name="mail" size="xs" className="text-secondary" />
                                <p className="font-sans text-xs font-bold text-primary">Email Notifications</p>
                            </div>
                            <p className="text-[11px] text-on-surface-variant">
                                Deliver immediate alerts or batched digests to your registered email.
                            </p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={globalEmail}
                                onChange={(e) => {
                                    setGlobalEmail(e.target.checked);
                                    if (!e.target.checked) setGlobalDigest("none");
                                    else setGlobalDigest("immediate");
                                }}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5 bg-outline-variant peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-secondary"></div>
                        </label>
                    </div>
                </div>

                {/* Digest Frequency & Timezone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                        <label className="block text-xs font-semibold text-primary mb-1">
                            Email Delivery Frequency
                        </label>
                        <select
                            value={globalDigest}
                            disabled={!globalEmail}
                            onChange={(e) =>
                                setGlobalDigest(e.target.value as NotificationDigestFrequency)
                            }
                            className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2 font-sans text-xs text-on-surface focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50 cursor-pointer">
                            {DIGEST_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-primary mb-1">
                            Reporting Timezone (IANA)
                        </label>
                        <select
                            value={timezone}
                            onChange={(e) => setTimezone(e.target.value)}
                            className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2 font-sans text-xs text-on-surface focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer">
                            {COMMON_TIMEZONES.map((tz) => (
                                <option key={tz} value={tz}>
                                    {tz}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Quiet Hours Window */}
                <div className="rounded-xl border border-outline-variant/60 bg-surface-container-low/40 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                                <MaterialIcon name="bedtime" size="xs" className="text-secondary" />
                                <p className="font-sans text-xs font-bold text-primary">Quiet Hours Window</p>
                            </div>
                            <p className="text-[11px] text-on-surface-variant">
                                Suppress immediate emails and live toasts during rest hours (saved in inbox silently). Security alerts bypass this window.
                            </p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={quietHoursEnabled}
                                onChange={(e) => setQuietHoursEnabled(e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="w-10 h-5 bg-outline-variant peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-secondary"></div>
                        </label>
                    </div>

                    {quietHoursEnabled && (
                        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-outline-variant/40 animate-fade-up">
                            <div className="flex items-center gap-2 text-xs font-sans">
                                <span className="text-on-surface-variant">Start Time:</span>
                                <input
                                    type="time"
                                    value={quietHoursStart}
                                    onChange={(e) => setQuietHoursStart(e.target.value)}
                                    className="rounded-lg border border-outline-variant bg-surface px-2.5 py-1 text-xs font-mono font-medium focus:outline-none focus:ring-1 focus:ring-primary"
                                />
                            </div>
                            <div className="flex items-center gap-2 text-xs font-sans">
                                <span className="text-on-surface-variant">End Time:</span>
                                <input
                                    type="time"
                                    value={quietHoursEnd}
                                    onChange={(e) => setQuietHoursEnd(e.target.value)}
                                    className="rounded-lg border border-outline-variant bg-surface px-2.5 py-1 text-xs font-mono font-medium focus:outline-none focus:ring-1 focus:ring-primary"
                                />
                            </div>
                            <span className="text-[11px] text-on-surface-variant/70 italic">
                                ({timezone})
                            </span>
                        </div>
                    )}
                </div>

                {/* Temporary Snooze / Mute */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline-variant/60 bg-surface-container-low/40 p-4">
                    <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                            <MaterialIcon name="notifications_paused" size="xs" className="text-secondary" />
                            <p className="font-sans text-xs font-bold text-primary">Snooze All Notifications</p>
                        </div>
                        <p className="text-[11px] text-on-surface-variant">
                            {mutedUntil
                                ? `Currently snoozed until ${new Date(mutedUntil).toLocaleString()} (${timezone})`
                                : "Temporarily pause immediate alerts."}
                        </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                        {mutedUntil ? (
                            <button
                                type="button"
                                onClick={() => handleSnooze(null)}
                                className="rounded-lg border border-error/40 bg-error-container/20 px-3 py-1.5 text-xs font-semibold text-error hover:bg-error-container/30 transition-colors">
                                Cancel Snooze
                            </button>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={() => handleSnooze(1)}
                                    className="rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-1 text-xs font-medium hover:bg-surface-container-high transition-colors">
                                    1 Hour
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleSnooze(8)}
                                    className="rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-1 text-xs font-medium hover:bg-surface-container-high transition-colors">
                                    8 Hours
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleSnooze(24)}
                                    className="rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-1 text-xs font-medium hover:bg-surface-container-high transition-colors">
                                    24 Hours
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {/* SECTION 2: CATEGORY MATRIX */}
            <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 shadow-2xs space-y-4">
                <div className="flex items-center gap-3 border-b border-outline-variant/60 pb-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-container-high text-primary">
                        <MaterialIcon name="grid_view" size="sm" />
                    </div>
                    <div>
                        <h3 className="font-sans text-sm font-bold text-primary">
                            Category Notification Matrix
                        </h3>
                        <p className="text-xs text-on-surface-variant">
                            Customize notifications by operational domain. Overrides global defaults.
                        </p>
                    </div>
                </div>

                <div className="divide-y divide-outline-variant/40">
                    {NOTIFICATION_CATEGORIES.map((cat) => {
                        const current = categoryPrefs[cat.id] ?? {
                            in_app_enabled: globalInApp,
                            email_enabled: globalEmail,
                            digest_frequency: globalDigest,
                        };

                        return (
                            <div
                                key={cat.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-3.5 first:pt-0">
                                <div className="flex items-start gap-3 min-w-0 flex-1">
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-container-high text-primary">
                                        <MaterialIcon name={cat.icon} size="xs" />
                                    </div>
                                    <div>
                                        <p className="font-sans text-xs font-bold text-primary">{cat.label}</p>
                                        <p className="text-[11px] text-on-surface-variant">
                                            {cat.description}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-6 shrink-0">
                                    {/* In-app toggle */}
                                    <div className="flex items-center gap-2">
                                        <span className="text-[11px] text-on-surface-variant font-medium">In-App</span>
                                        <input
                                            type="checkbox"
                                            checked={current.in_app_enabled}
                                            onChange={(e) =>
                                                handleCategoryToggle(cat.id, "in_app_enabled", e.target.checked)
                                            }
                                            className="h-4 w-4 rounded border-outline-variant text-secondary focus:ring-secondary cursor-pointer"
                                        />
                                    </div>

                                    {/* Email toggle */}
                                    <div className="flex items-center gap-2">
                                        <span className="text-[11px] text-on-surface-variant font-medium">Email</span>
                                        <input
                                            type="checkbox"
                                            checked={current.email_enabled}
                                            onChange={(e) =>
                                                handleCategoryToggle(cat.id, "email_enabled", e.target.checked)
                                            }
                                            className="h-4 w-4 rounded border-outline-variant text-secondary focus:ring-secondary cursor-pointer"
                                        />
                                    </div>

                                    {/* Digest Frequency select */}
                                    <select
                                        value={current.digest_frequency}
                                        disabled={!current.email_enabled}
                                        onChange={(e) =>
                                            handleCategoryDigestChange(
                                                cat.id,
                                                e.target.value as NotificationDigestFrequency,
                                            )
                                        }
                                        className="rounded-lg border border-outline-variant bg-surface-container-low px-2 py-1 font-sans text-xs text-on-surface focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-40 cursor-pointer">
                                        <option value="immediate">Immediate</option>
                                        <option value="hourly">Hourly</option>
                                        <option value="daily">Daily</option>
                                        <option value="weekly">Weekly</option>
                                        <option value="none">Off</option>
                                    </select>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* SECTION 3: ADVANCED PER-EVENT EFFECTIVE RULES & SECURITY LOCK */}
            <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant/60 pb-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-container-high text-primary">
                            <MaterialIcon name="security" size="sm" />
                        </div>
                        <div>
                            <h3 className="font-sans text-sm font-bold text-primary">
                                Effective Event Rules & Security Safeguards
                            </h3>
                            <p className="text-xs text-on-surface-variant">
                                Audit computed delivery rules. Security-critical events cannot be disabled.
                            </p>
                        </div>
                    </div>

                    <div className="relative w-64">
                        <MaterialIcon
                            name="search"
                            size="xs"
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
                        />
                        <input
                            type="text"
                            value={eventSearch}
                            onChange={(e) => setEventSearch(e.target.value)}
                            placeholder="Filter events..."
                            className="w-full rounded-lg border border-outline-variant bg-surface-container-low pl-8 pr-3 py-1 font-sans text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                    </div>
                </div>

                <div className="max-h-[420px] overflow-y-auto divide-y divide-outline-variant/40 gl-dashboard-scroll">
                    {effectiveEvents.map((item) => {
                        const isSecurity = SECURITY_CRITICAL_EVENTS.has(item.event_type);
                        const isBypass = BYPASS_QUIET_HOURS_EVENTS.has(item.event_type);

                        return (
                            <div
                                key={item.event_type}
                                className="flex items-center justify-between py-2.5 px-1 text-xs font-sans hover:bg-surface-container-low/40 transition-colors">
                                <div className="space-y-0.5">
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-primary">
                                            {item.event_type}
                                        </span>
                                        {isSecurity && (
                                            <span
                                                className="inline-flex items-center gap-1 rounded bg-error-container/30 text-error px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase"
                                                title="Security Critical: Cannot be disabled; ignores quiet hours">
                                                <MaterialIcon name="lock" size="xs" />
                                                Security Locked
                                            </span>
                                        )}
                                        {isBypass && !isSecurity && (
                                            <span
                                                className="inline-flex items-center rounded bg-amber-500/10 text-amber-600 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase"
                                                title="Bypasses quiet hours">
                                                Bypass Quiet Hours
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 text-[10px] text-on-surface-variant">
                                        <span className="capitalize">Category: {item.category}</span>
                                        <span>•</span>
                                        <span className="font-mono">
                                            Source:{" "}
                                            {item.source_scope === "catalog_default"
                                                ? "Default"
                                                : item.source_scope}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-4 shrink-0 text-xs">
                                    <span
                                        className={cn(
                                            "font-medium",
                                            item.in_app_enabled ? "text-secondary" : "text-on-surface-variant/60",
                                        )}>
                                        In-App: {item.in_app_enabled ? "Yes" : "No"}
                                    </span>
                                    <span
                                        className={cn(
                                            "font-medium",
                                            item.email_enabled ? "text-secondary" : "text-on-surface-variant/60",
                                        )}>
                                        Email: {item.email_enabled ? item.digest_frequency : "No"}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

export default function NotificationPreferencesPage() {
    const { data: prefData, isLoading, isError, refetch } = useNotificationPreferences();

    return (
        <div className="space-y-6 max-w-5xl mx-auto pb-16">
            {/* Header Section */}
            <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-secondary uppercase tracking-wider">
                    <Link href="/notifications" className="hover:underline">
                        Notification Center
                    </Link>
                    <span>/</span>
                    <span className="text-on-surface-variant">Preferences</span>
                </div>
                <h2 className="mt-1 font-headline-lg text-headline-lg text-primary tracking-tight">
                    Notification Preferences
                </h2>
                <p className="mt-1 text-body-md text-on-surface-variant">
                    Configure in-app bells, real-time toasts, email digests, quiet hours, and event overrides.
                </p>
            </div>

            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-24 text-on-surface-variant gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest">
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-secondary border-t-transparent" />
                    <span className="text-xs font-medium">Loading preferences matrix...</span>
                </div>
            ) : isError || !prefData ? (
                <div className="flex flex-col items-center justify-center py-16 text-center text-error rounded-2xl border border-error/30 bg-surface-container-lowest">
                    <MaterialIcon name="error_outline" size="md" className="mb-2" />
                    <p className="text-sm font-semibold">Failed to load notification preferences</p>
                    <button
                        type="button"
                        onClick={() => refetch()}
                        className="mt-3 rounded-lg border border-outline-variant bg-surface-container-low px-4 py-1.5 text-xs font-semibold text-primary hover:bg-surface-container-high transition-colors">
                        Retry
                    </button>
                </div>
            ) : (
                <NotificationPreferencesForm
                    key={prefData.stored_rules.map((r) => r.id).join("-")}
                    prefData={prefData}
                />
            )}
        </div>
    );
}
