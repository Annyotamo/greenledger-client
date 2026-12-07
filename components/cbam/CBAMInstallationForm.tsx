"use client";

import { useMemo, useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { FormErrorSummary } from "@/components/ui/FormErrorSummary";
import { useCbamCategories, useCbamCountries } from "@/lib/cbam/hooks";
import type {
    CBAMInstallationGood,
    CBAMInstallationResponse,
    CBAMProductionProcess,
    CBAMPurchasedPrecursor,
    CreateCBAMInstallationPayload,
} from "@/lib/cbam/types";
import {
    CBAM_EMAIL_REGEX,
    CBAM_MAX_BUBBLE_PRECURSORS,
    CBAM_MAX_GOOD_ROUTES,
    CBAM_MAX_GOODS,
    CBAM_MAX_PRECURSOR_ROUTES,
    CBAM_MAX_PROCESSES,
    CBAM_MAX_PURCHASED_PRECURSORS,
    CBAM_PRECURSOR_ID_REGEX,
    CBAM_PROCESS_ID_REGEX,
    CBAM_UNLOCODE_REGEX,
    emptyToNull,
    getEligibleBubblePrecursors,
    getNextProcessId,
    getNextPurchasedPrecursorId,
    parseCbamApiError,
} from "@/lib/cbam/validation";
import { useReportingPeriods } from "@/lib/reportingPeriods/hooks";
import {
    GoodSlotRow,
    ProcessRow,
    PurchasedPrecursorRow,
} from "./CBAMInstallationSections";

interface CBAMInstallationFormProps {
    initialData?: CBAMInstallationResponse | null;
    onSubmit: (payload: CreateCBAMInstallationPayload) => Promise<void>;
    isSubmitting?: boolean;
    readOnly?: boolean;
}

const CBAM_FIELD_LABELS: Record<string, string> = {
    reporting_period_id: "Reporting Period",
    start_date: "Start Date",
    end_date: "End Date",
    installation_name_english: "Installation Name (English)",
    unlocode: "UN/LOCODE",
    country: "Country",
    street_number: "Street & Number",
    city: "City",
    post_code: "Postal Code",
    latitude: "Latitude",
    longitude: "Longitude",
    authorized_rep_email: "Authorized Representative Email",
    verifier_country: "Verifier Country",
    verifier_rep_email: "Verifier Representative Email",
    goods: "Declared Produced Goods",
    processes: "Production Processes",
    purchased_precursors: "Purchased Precursors",
};

function getDefaultPeriodBounds(): { start: string; end: string } {
    const year = new Date().getFullYear();
    return { start: `${year}-01-01`, end: `${year}-12-31` };
}

export function CBAMInstallationForm({
    initialData,
    onSubmit,
    isSubmitting = false,
    readOnly = false,
}: CBAMInstallationFormProps) {
    const isEdit = Boolean(initialData?.id);
    const { data: categories = [] } = useCbamCategories();
    const { data: countries = [] } = useCbamCountries();
    const { data: reportingPeriods = [] } = useReportingPeriods();

    const eligiblePeriods = useMemo(
        () =>
            reportingPeriods.filter((period) => {
                const status = String(period.periodStatus || "").toLowerCase();
                return status !== "locked" && status !== "archived";
            }),
        [reportingPeriods],
    );

    const defaults = useMemo(() => getDefaultPeriodBounds(), []);

    // Section 0: Reporting Period & Dates
    const [reportingPeriodId, setReportingPeriodId] = useState<string>(
        initialData?.reporting_period_id || "",
    );
    const [startDate, setStartDate] = useState<string>(
        initialData?.start_date || defaults.start,
    );
    const [endDate, setEndDate] = useState<string>(initialData?.end_date || defaults.end);

    // Section 1: Installation Metadata & Location
    const [nameEnglish, setNameEnglish] = useState(
        initialData?.installation_name_english || "",
    );
    const [nameLocal, setNameLocal] = useState(initialData?.installation_name_local || "");
    const [economicActivity, setEconomicActivity] = useState(
        initialData?.economic_activity || "",
    );
    const [streetNumber, setStreetNumber] = useState(initialData?.street_number || "");
    const [postCode, setPostCode] = useState(initialData?.post_code || "");
    const [poBox, setPoBox] = useState(initialData?.po_box || "");
    const [city, setCity] = useState(initialData?.city || "");
    const [country, setCountry] = useState(initialData?.country || "");
    const [unlocode, setUnlocode] = useState(initialData?.unlocode || "");
    const [latitude, setLatitude] = useState(
        initialData?.latitude !== undefined ? String(initialData.latitude) : "",
    );
    const [longitude, setLongitude] = useState(
        initialData?.longitude !== undefined ? String(initialData.longitude) : "",
    );

    // Section 2: Authorized Representative & Accredited Verifier
    const [repName, setRepName] = useState(initialData?.authorized_rep_name || "");
    const [repEmail, setRepEmail] = useState(initialData?.authorized_rep_email || "");
    const [repPhone, setRepPhone] = useState(initialData?.authorized_rep_telephone || "");

    const [verifierCompany, setVerifierCompany] = useState(
        initialData?.verifier_company_name || "",
    );
    const [verifierStreet, setVerifierStreet] = useState(
        initialData?.verifier_street_number || "",
    );
    const [verifierCity, setVerifierCity] = useState(initialData?.verifier_city || "");
    const [verifierPostCode, setVerifierPostCode] = useState(
        initialData?.verifier_post_code || "",
    );
    const [verifierCountry, setVerifierCountry] = useState(
        initialData?.verifier_country || "",
    );
    const [verifierRepName, setVerifierRepName] = useState(
        initialData?.verifier_rep_name || "",
    );
    const [verifierRepEmail, setVerifierRepEmail] = useState(
        initialData?.verifier_rep_email || "",
    );
    const [verifierRepPhone, setVerifierRepPhone] = useState(
        initialData?.verifier_rep_telephone || "",
    );
    const [verifierRepFax, setVerifierRepFax] = useState(
        initialData?.verifier_rep_fax || "",
    );
    const [verifierMemberState, setVerifierMemberState] = useState(
        initialData?.verifier_accreditation_member_state || "",
    );
    const [verifierAccrBody, setVerifierAccrBody] = useState(
        initialData?.verifier_accreditation_body || "",
    );
    const [verifierAccrNum, setVerifierAccrNum] = useState(
        initialData?.verifier_accreditation_number || "",
    );

    // Section 3: Declared Produced Goods (G1..G10)
    const [goods, setGoods] = useState<CBAMInstallationGood[]>(() =>
        initialData?.goods && initialData.goods.length > 0
            ? initialData.goods
            : [],
    );

    // Section 4: Production Processes (P1..P10)
    const [processes, setProcesses] = useState<CBAMProductionProcess[]>(() =>
        initialData?.processes && initialData.processes.length > 0
            ? initialData.processes
            : [],
    );

    // Section 5: Purchased Precursors (PP1..PP20)
    const [purchasedPrecursors, setPurchasedPrecursors] = useState<CBAMPurchasedPrecursor[]>(
        () =>
            initialData?.purchased_precursors && initialData.purchased_precursors.length > 0
                ? initialData.purchased_precursors
                : [],
    );

    // Section 6: Summary_Processes Header Notes (M13 & M16)
    const [carbonPriceInstrumentDescription, setCarbonPriceInstrumentDescription] = useState(
        initialData?.carbon_price_instrument_description || "",
    );
    const [additionalInformation, setAdditionalInformation] = useState(
        initialData?.additional_information || "",
    );

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [submitError, setSubmitError] = useState<string | null>(null);

    const resolvedCountry = useMemo(() => {
        if (!country) return "";
        const match = countries.find(
            (c) =>
                c.name.toLowerCase() === country.toLowerCase() ||
                c.code.toUpperCase() === country.toUpperCase(),
        );
        return match?.name ?? country;
    }, [country, countries]);

    const resolvedVerifierCountry = useMemo(() => {
        if (!verifierCountry) return "";
        const match = countries.find(
            (c) =>
                c.name.toLowerCase() === verifierCountry.toLowerCase() ||
                c.code.toUpperCase() === verifierCountry.toUpperCase(),
        );
        return match?.name ?? verifierCountry;
    }, [verifierCountry, countries]);

    function handlePeriodChange(periodId: string) {
        setReportingPeriodId(periodId);
        if (!periodId) return;
        const period = eligiblePeriods.find((p) => p.id === periodId);
        if (period) {
            setStartDate(period.periodStart.slice(0, 10));
            setEndDate(period.periodEnd.slice(0, 10));
            setErrors((prev) => {
                const next = { ...prev };
                delete next.reporting_period_id;
                delete next.start_date;
                delete next.end_date;
                return next;
            });
        }
    }

    // Goods Handlers
    function handleAddGood() {
        if (readOnly || goods.length >= CBAM_MAX_GOODS) return;
        setGoods((prev) => [
            ...prev,
            {
                slot_number: prev.length + 1,
                category_id: categories[0]?.id || "",
                production_routes: [],
            },
        ]);
    }

    function handleRemoveGood(index: number) {
        if (readOnly) return;
        setGoods((prev) => prev.filter((_, i) => i !== index));
    }

    function handleGoodChange(index: number, updates: Partial<CBAMInstallationGood>) {
        setGoods((prev) => {
            const next = [...prev];
            next[index] = { ...next[index], ...updates };
            return next;
        });
    }

    // Process Handlers
    function handleAddProcess() {
        if (readOnly || processes.length >= CBAM_MAX_PROCESSES) return;
        const nextId = getNextProcessId(processes);
        if (!nextId) return;
        const firstGoodCat = goods.find((g) => g.category_id)?.category_id || "";
        setProcesses((prev) => [
            ...prev,
            {
                process_id: nextId,
                name: "",
                target_category_id: firstGoodCat,
                boundary_mode: "DIRECT",
                included_precursor_ids: [],
            },
        ]);
    }

    function handleRemoveProcess(index: number) {
        if (readOnly) return;
        setProcesses((prev) => prev.filter((_, i) => i !== index));
    }

    function handleProcessChange(index: number, updates: Partial<CBAMProductionProcess>) {
        setProcesses((prev) => {
            const next = [...prev];
            next[index] = { ...next[index], ...updates };
            return next;
        });
    }

    // Purchased Precursor Handlers
    function handleAddPurchasedPrecursor() {
        if (readOnly || purchasedPrecursors.length >= CBAM_MAX_PURCHASED_PRECURSORS) return;
        const nextId = getNextPurchasedPrecursorId(purchasedPrecursors);
        if (!nextId) return;
        setPurchasedPrecursors((prev) => [
            ...prev,
            {
                precursor_id: nextId,
                name: "",
                category_id: categories[0]?.id || "",
                country_code: "",
                production_routes: [],
            },
        ]);
    }

    function handleRemovePurchasedPrecursor(index: number) {
        if (readOnly) return;
        setPurchasedPrecursors((prev) => prev.filter((_, i) => i !== index));
    }

    function handlePurchasedPrecursorChange(
        index: number,
        updates: Partial<CBAMPurchasedPrecursor>,
    ) {
        setPurchasedPrecursors((prev) => {
            const next = [...prev];
            next[index] = { ...next[index], ...updates };
            return next;
        });
    }

    function validate(): boolean {
        const errs: Record<string, string> = {};

        if (!startDate) errs.start_date = "Reporting start date is required.";
        if (!endDate) errs.end_date = "Reporting end date is required.";
        if (startDate && endDate && endDate < startDate) {
            errs.end_date = "End date must be on or after start date.";
        }

        if (reportingPeriodId) {
            const selectedPeriod = reportingPeriods.find((p) => p.id === reportingPeriodId);
            if (!selectedPeriod) {
                errs.reporting_period_id = "Selected reporting period does not exist.";
            } else {
                const status = String(selectedPeriod.periodStatus || "").toLowerCase();
                if (status === "locked" || status === "archived") {
                    errs.reporting_period_id =
                        "Selected reporting period is locked or archived and cannot accept installations.";
                } else {
                    const pStart = selectedPeriod.periodStart.slice(0, 10);
                    const pEnd = selectedPeriod.periodEnd.slice(0, 10);
                    if (startDate && startDate < pStart) {
                        errs.start_date = `Start date must be within period (${pStart} to ${pEnd}).`;
                    }
                    if (endDate && endDate > pEnd) {
                        errs.end_date = `End date must be within period (${pStart} to ${pEnd}).`;
                    }
                }
            }
        }

        if (!nameEnglish.trim() || nameEnglish.trim().length > 255) {
            errs.installation_name_english = "Installation English name is required (1-255 chars).";
        }
        if (!streetNumber.trim() || streetNumber.trim().length > 255) {
            errs.street_number = "Street & number is required (1-255 chars).";
        }
        if (!postCode.trim() || postCode.trim().length > 50) {
            errs.post_code = "Postal code is required (1-50 chars).";
        }
        if (!city.trim() || city.trim().length > 100) {
            errs.city = "City is required (1-100 chars).";
        }
        if (!resolvedCountry.trim()) {
            errs.country = "Official CBAM country is required.";
        }

        const upperUnlocode = unlocode.trim().toUpperCase();
        if (!upperUnlocode || !CBAM_UNLOCODE_REGEX.test(upperUnlocode)) {
            errs.unlocode =
                "UN/LOCODE must match 5-character ISO code (e.g. 'IN NSA' or 'INNSA').";
        }

        const latNum = Number(latitude);
        const lonNum = Number(longitude);
        if (!latitude.trim() || !Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
            errs.latitude = "Valid latitude between -90 and 90 is required.";
        }
        if (!longitude.trim() || !Number.isFinite(lonNum) || lonNum < -180 || lonNum > 180) {
            errs.longitude = "Valid longitude between -180 and 180 is required.";
        }

        if (repEmail.trim() && !CBAM_EMAIL_REGEX.test(repEmail.trim())) {
            errs.authorized_rep_email = "Authorized representative email must be a valid email address.";
        }
        if (verifierRepEmail.trim() && !CBAM_EMAIL_REGEX.test(verifierRepEmail.trim())) {
            errs.verifier_rep_email = "Verifier representative email must be a valid email address.";
        }

        // Validate Goods (G1..G10)
        goods.forEach((good, idx) => {
            if (!good.category_id) {
                errs[`good_${idx}`] = `Good G${idx + 1} requires an Aggregated Category.`;
            } else if ((good.production_routes || []).length > CBAM_MAX_GOOD_ROUTES) {
                errs[`good_${idx}`] = `Good G${idx + 1} allows at most ${CBAM_MAX_GOOD_ROUTES} routes.`;
            }
        });

        // Validate Processes (P1..P10)
        const goodCategorySet = new Set(goods.map((g) => g.category_id).filter(Boolean));
        const seenProcessIds = new Set<string>();
        const seenProcessNames = new Set<string>();

        processes.forEach((proc, idx) => {
            const pid = proc.process_id.trim().toUpperCase();
            const pname = proc.name.trim();
            if (!CBAM_PROCESS_ID_REGEX.test(pid)) {
                errs[`process_${idx}`] = `Process #${idx + 1} must use ID P1..P10.`;
            } else if (seenProcessIds.has(pid)) {
                errs[`process_${idx}`] = `Duplicate Process ID '${pid}'. Each process ID must be unique.`;
            } else if (!pname) {
                errs[`process_${idx}`] = `Process ${pid} requires a name.`;
            } else if (seenProcessNames.has(pname.toLowerCase())) {
                errs[`process_${idx}`] = `Process name '${pname}' is duplicated.`;
            } else if (!proc.target_category_id) {
                errs[`process_${idx}`] = `Process ${pid} requires a target category.`;
            } else if (goodCategorySet.size > 0 && !goodCategorySet.has(proc.target_category_id)) {
                errs[`process_${idx}`] =
                    `Process ${pid} target category must be included in Section 3 Declared Produced Goods.`;
            } else if (proc.boundary_mode === "BUBBLE") {
                const targetCat = categories.find((c) => c.id === proc.target_category_id);
                const eligibleIds = new Set(
                    getEligibleBubblePrecursors(targetCat, goods, categories).map((c) => c.id),
                );
                const selectedPrecursors = proc.included_precursor_ids || [];
                if (
                    selectedPrecursors.length < 1 ||
                    selectedPrecursors.length > CBAM_MAX_BUBBLE_PRECURSORS
                ) {
                    errs[`process_${idx}`] =
                        `Process ${pid} (BUBBLE) requires 1 to ${CBAM_MAX_BUBBLE_PRECURSORS} in-house precursors.`;
                } else if (selectedPrecursors.some((id) => !eligibleIds.has(id))) {
                    errs[`process_${idx}`] =
                        `Process ${pid} includes precursors incompatible with its target category or missing from Section 3 Goods.`;
                }
            }
            seenProcessIds.add(pid);
            if (pname) seenProcessNames.add(pname.toLowerCase());
        });

        // Validate Purchased Precursors (PP1..PP20)
        const seenPrecursorIds = new Set<string>();
        purchasedPrecursors.forEach((pp, idx) => {
            const ppid = pp.precursor_id.trim().toUpperCase();
            if (!CBAM_PRECURSOR_ID_REGEX.test(ppid)) {
                errs[`precursor_${idx}`] = `Precursor #${idx + 1} must use ID PP1..PP20.`;
            } else if (seenPrecursorIds.has(ppid)) {
                errs[`precursor_${idx}`] = `Duplicate Precursor ID '${ppid}'.`;
            } else if (!pp.name.trim()) {
                errs[`precursor_${idx}`] = `Precursor ${ppid} requires a name.`;
            } else if (!pp.category_id) {
                errs[`precursor_${idx}`] = `Precursor ${ppid} requires a category.`;
            } else if (!pp.country_code || pp.country_code.trim().length !== 2) {
                errs[`precursor_${idx}`] = `Precursor ${ppid} requires an origin country (ISO code).`;
            } else if ((pp.production_routes || []).length > CBAM_MAX_PRECURSOR_ROUTES) {
                errs[`precursor_${idx}`] =
                    `Precursor ${ppid} allows at most ${CBAM_MAX_PRECURSOR_ROUTES} routes.`;
            }
            seenPrecursorIds.add(ppid);
        });

        setErrors(errs);
        return Object.keys(errs).length === 0;
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (readOnly) return;
        setSubmitError(null);
        if (!validate()) return;

        const payload: CreateCBAMInstallationPayload = {
            reporting_period_id: reportingPeriodId || null,
            start_date: startDate,
            end_date: endDate,
            installation_name_english: nameEnglish.trim(),
            installation_name_local: emptyToNull(nameLocal),
            economic_activity: emptyToNull(economicActivity),
            street_number: streetNumber.trim(),
            post_code: postCode.trim(),
            po_box: emptyToNull(poBox),
            city: city.trim(),
            country: resolvedCountry.trim(),
            unlocode: unlocode.trim().toUpperCase(),
            latitude: Number(latitude),
            longitude: Number(longitude),

            authorized_rep_name: emptyToNull(repName),
            authorized_rep_email: emptyToNull(repEmail),
            authorized_rep_telephone: emptyToNull(repPhone),

            verifier_company_name: emptyToNull(verifierCompany),
            verifier_street_number: emptyToNull(verifierStreet),
            verifier_city: emptyToNull(verifierCity),
            verifier_post_code: emptyToNull(verifierPostCode),
            verifier_country: emptyToNull(resolvedVerifierCountry),
            verifier_rep_name: emptyToNull(verifierRepName),
            verifier_rep_email: emptyToNull(verifierRepEmail),
            verifier_rep_telephone: emptyToNull(verifierRepPhone),
            verifier_rep_fax: emptyToNull(verifierRepFax),
            verifier_accreditation_member_state: emptyToNull(verifierMemberState),
            verifier_accreditation_body: emptyToNull(verifierAccrBody),
            verifier_accreditation_number: emptyToNull(verifierAccrNum),

            goods: goods.map((g, idx) => ({
                slot_number: idx + 1,
                category_id: g.category_id,
                production_routes: g.production_routes || [],
            })),
            processes: processes.map((p) => {
                const mode = p.boundary_mode || "DIRECT";
                return {
                    process_id: p.process_id.trim().toUpperCase(),
                    name: p.name.trim(),
                    target_category_id: p.target_category_id,
                    boundary_mode: mode,
                    included_precursor_ids:
                        mode === "DIRECT" ? [] : p.included_precursor_ids || [],
                };
            }),
            purchased_precursors: purchasedPrecursors.map((pp) => ({
                precursor_id: pp.precursor_id.trim().toUpperCase(),
                name: pp.name.trim(),
                category_id: pp.category_id,
                country_code: pp.country_code.trim().toUpperCase(),
                production_routes: pp.production_routes || [],
            })),
            carbon_price_instrument_description: emptyToNull(
                carbonPriceInstrumentDescription,
            ),
            additional_information: emptyToNull(additionalInformation),
        };

        try {
            await onSubmit(payload);
        } catch (err) {
            const parsed = parseCbamApiError(err, "Failed to save CBAM installation.");
            setSubmitError(parsed.message);
            if (Object.keys(parsed.fieldErrors).length > 0) {
                setErrors((prev) => ({ ...prev, ...parsed.fieldErrors }));
            }
        }
    }

    const fieldLabels = useMemo(() => {
        const dynamic: Record<string, string> = { ...CBAM_FIELD_LABELS };
        goods.forEach((_, idx) => {
            dynamic[`good_${idx}`] = `Produced Good G${idx + 1}`;
        });
        processes.forEach((proc, idx) => {
            dynamic[`process_${idx}`] = `Process ${proc.process_id || `P${idx + 1}`}`;
        });
        purchasedPrecursors.forEach((pp, idx) => {
            dynamic[`precursor_${idx}`] = `Purchased Precursor ${pp.precursor_id || `PP${idx + 1}`}`;
        });
        return dynamic;
    }, [goods, processes, purchasedPrecursors]);

    return (
        <form onSubmit={handleSubmit} className="space-y-6 font-sans">
            <FormErrorSummary
                errors={errors}
                submitError={submitError}
                fieldLabels={fieldLabels}
            />

            <fieldset disabled={readOnly} className="space-y-6 min-w-0 border-0 p-0 m-0">
                {/* 1. Installation Metadata, Reporting Period & Location */}
                <Card className="p-6 border-outline-variant/60 shadow-sm space-y-5">
                    <div className="flex items-center gap-2.5 border-b border-outline-variant/30 pb-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                            <MaterialIcon name="domain" size="sm" />
                        </div>
                        <div>
                            <h3 className="font-display text-base font-bold text-slate-900">
                                1. Reporting Period, Master Data & Location (Sheet A_InstData)
                            </h3>
                            <p className="text-xs text-slate-500">
                                Official reporting period boundaries, installation address, normalized CBAM country, and UN/LOCODE.
                            </p>
                        </div>
                    </div>

                    {/* Reporting Period & Dates */}
                    <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
                        <div id="form-field-reporting_period_id" className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                                Reporting Period (Optional)
                            </label>
                            <select
                                value={reportingPeriodId}
                                onChange={(e) => handlePeriodChange(e.target.value)}
                                className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100">
                                <option value="">Unlinked (Custom Date Range)</option>
                                {eligiblePeriods.map((period) => (
                                    <option key={period.id} value={period.id}>
                                        {period.name} ({period.periodStart.slice(0, 10)} →{" "}
                                        {period.periodEnd.slice(0, 10)})
                                    </option>
                                ))}
                            </select>
                            {errors.reporting_period_id && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.reporting_period_id}
                                </p>
                            )}
                        </div>

                        <div id="form-field-start_date" className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                                Start Date <span className="text-rose-500">*</span>
                            </label>
                            {readOnly ? (
                                <input
                                    type="text"
                                    readOnly
                                    value={startDate}
                                    className="w-full rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs text-slate-900 tabular-nums"
                                />
                            ) : (
                                <DatePicker
                                    value={startDate}
                                    onChange={(val) => setStartDate(val)}
                                    error={Boolean(errors.start_date)}
                                    placeholder="YYYY-MM-DD"
                                    className="[&_button]:h-[38px] [&_button]:py-0 [&_button]:text-xs"
                                />
                            )}
                            {errors.start_date && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.start_date}
                                </p>
                            )}
                        </div>

                        <div id="form-field-end_date" className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                                End Date <span className="text-rose-500">*</span>
                            </label>
                            {readOnly ? (
                                <input
                                    type="text"
                                    readOnly
                                    value={endDate}
                                    className="w-full rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs text-slate-900 tabular-nums"
                                />
                            ) : (
                                <DatePicker
                                    value={endDate}
                                    onChange={(val) => setEndDate(val)}
                                    error={Boolean(errors.end_date)}
                                    placeholder="YYYY-MM-DD"
                                    className="[&_button]:h-[38px] [&_button]:py-0 [&_button]:text-xs"
                                />
                            )}
                            {errors.end_date && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.end_date}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Names */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div id="form-field-installation_name_english" className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Installation Name (English) <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={nameEnglish}
                                onChange={(e) => setNameEnglish(e.target.value)}
                                placeholder="e.g. Mumbai EAF Steel Plant"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                            />
                            {errors.installation_name_english && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.installation_name_english}
                                </p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Installation Name (Local Language)
                            </label>
                            <input
                                type="text"
                                value={nameLocal}
                                onChange={(e) => setNameLocal(e.target.value)}
                                placeholder="Optional local script name"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                            />
                        </div>
                    </div>

                    {/* NACE, UNLOCODE, Country */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Economic Activity (NACE / Industry)
                            </label>
                            <input
                                type="text"
                                value={economicActivity}
                                onChange={(e) => setEconomicActivity(e.target.value)}
                                placeholder="e.g. 24.10 - Manufacture of basic iron and steel"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                            />
                        </div>

                        <div id="form-field-unlocode" className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                UN/LOCODE <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={unlocode}
                                onChange={(e) => setUnlocode(e.target.value.toUpperCase())}
                                placeholder="e.g. IN NSA or INNSA"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono uppercase focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                            />
                            {errors.unlocode && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.unlocode}
                                </p>
                            )}
                        </div>

                        <div id="form-field-country" className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Country <span className="text-rose-500">*</span>
                            </label>
                            <select
                                value={resolvedCountry}
                                onChange={(e) => setCountry(e.target.value)}
                                className="w-full h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100">
                                <option value="">Select Official CBAM Country</option>
                                {resolvedCountry &&
                                    !countries.some((c) => c.name === resolvedCountry) && (
                                        <option value={resolvedCountry}>{resolvedCountry}</option>
                                    )}
                                {countries.map((c) => (
                                    <option key={c.code} value={c.name}>
                                        {c.name} ({c.code})
                                    </option>
                                ))}
                            </select>
                            {errors.country && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.country}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Street, City, Postal, PO Box */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                        <div id="form-field-street_number" className="sm:col-span-2 space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Street & Number <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={streetNumber}
                                onChange={(e) => setStreetNumber(e.target.value)}
                                placeholder="e.g. Plot 12, MIDC Industrial Area"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                            />
                            {errors.street_number && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.street_number}
                                </p>
                            )}
                        </div>

                        <div id="form-field-city" className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                City <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                placeholder="e.g. Navi Mumbai"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                            />
                            {errors.city && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.city}
                                </p>
                            )}
                        </div>

                        <div id="form-field-post_code" className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Postal Code <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={postCode}
                                onChange={(e) => setPostCode(e.target.value)}
                                placeholder="e.g. 400707"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                            />
                            {errors.post_code && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.post_code}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Coordinates & PO Box */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                P.O. Box (Optional)
                            </label>
                            <input
                                type="text"
                                value={poBox}
                                onChange={(e) => setPoBox(e.target.value)}
                                placeholder="Optional P.O. Box"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                            />
                        </div>

                        <div id="form-field-latitude" className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Latitude (-90 to 90) <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="number"
                                step="any"
                                value={latitude}
                                onChange={(e) => setLatitude(e.target.value)}
                                placeholder="e.g. 18.95"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 tabular-nums focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                            />
                            {errors.latitude && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.latitude}
                                </p>
                            )}
                        </div>

                        <div id="form-field-longitude" className="space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Longitude (-180 to 180) <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="number"
                                step="any"
                                value={longitude}
                                onChange={(e) => setLongitude(e.target.value)}
                                placeholder="e.g. 72.95"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 tabular-nums focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                            />
                            {errors.longitude && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.longitude}
                                </p>
                            )}
                        </div>
                    </div>
                </Card>

                {/* 2. Representative & Verifier Card */}
                <Card className="p-6 border-outline-variant/60 shadow-sm space-y-4">
                    <div className="flex items-center gap-2.5 border-b border-outline-variant/30 pb-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-800">
                            <MaterialIcon name="badge" size="sm" />
                        </div>
                        <div>
                            <h3 className="font-display text-base font-bold text-slate-900">
                                2. Authorized Representative & Accredited Verifier
                            </h3>
                            <p className="text-xs text-slate-500">
                                Contact details of authorized operator and third-party verification body.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                        {/* Representative Column */}
                        <div className="space-y-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
                            <span className="block text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-200 pb-1">
                                Authorized Representative
                            </span>

                            <div className="space-y-1">
                                <label className="block text-[11px] font-semibold text-slate-500">
                                    Full Name
                                </label>
                                <input
                                    type="text"
                                    value={repName}
                                    onChange={(e) => setRepName(e.target.value)}
                                    placeholder="e.g. Jane Doe"
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                />
                            </div>

                            <div id="form-field-authorized_rep_email" className="space-y-1">
                                <label className="block text-[11px] font-semibold text-slate-500">
                                    Email Address
                                </label>
                                <input
                                    type="email"
                                    value={repEmail}
                                    onChange={(e) => setRepEmail(e.target.value)}
                                    placeholder="e.g. jane@plant.com"
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                />
                                {errors.authorized_rep_email && (
                                    <p className="text-[11px] text-rose-600 font-medium">
                                        {errors.authorized_rep_email}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <label className="block text-[11px] font-semibold text-slate-500">
                                    Telephone
                                </label>
                                <input
                                    type="text"
                                    value={repPhone}
                                    onChange={(e) => setRepPhone(e.target.value)}
                                    placeholder="e.g. +91-22-12345678"
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                />
                            </div>
                        </div>

                        {/* Verifier Column */}
                        <div className="space-y-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
                            <span className="block text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-200 pb-1">
                                Accredited Verifier (Optional)
                            </span>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <div className="space-y-1">
                                    <label className="block text-[11px] font-semibold text-slate-500">
                                        Verifier Company
                                    </label>
                                    <input
                                        type="text"
                                        value={verifierCompany}
                                        onChange={(e) => setVerifierCompany(e.target.value)}
                                        placeholder="e.g. TUV Rheinland"
                                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                    />
                                </div>

                                <div id="form-field-verifier_country" className="space-y-1">
                                    <label className="block text-[11px] font-semibold text-slate-500">
                                        Verifier Country
                                    </label>
                                    <select
                                        value={resolvedVerifierCountry}
                                        onChange={(e) => setVerifierCountry(e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100">
                                        <option value="">None / Not Specified</option>
                                        {resolvedVerifierCountry &&
                                            !countries.some(
                                                (c) => c.name === resolvedVerifierCountry,
                                            ) && (
                                                <option value={resolvedVerifierCountry}>
                                                    {resolvedVerifierCountry}
                                                </option>
                                            )}
                                        {countries.map((c) => (
                                            <option key={c.code} value={c.name}>
                                                {c.name} ({c.code})
                                            </option>
                                        ))}
                                    </select>
                                    {errors.verifier_country && (
                                        <p className="text-[11px] text-rose-600 font-medium">
                                            {errors.verifier_country}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                <input
                                    type="text"
                                    value={verifierStreet}
                                    onChange={(e) => setVerifierStreet(e.target.value)}
                                    placeholder="Verifier Street"
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                />
                                <input
                                    type="text"
                                    value={verifierCity}
                                    onChange={(e) => setVerifierCity(e.target.value)}
                                    placeholder="Verifier City"
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                />
                                <input
                                    type="text"
                                    value={verifierPostCode}
                                    onChange={(e) => setVerifierPostCode(e.target.value)}
                                    placeholder="Verifier Post Code"
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                <div className="space-y-1">
                                    <label className="block text-[11px] font-semibold text-slate-500">
                                        Member State
                                    </label>
                                    <input
                                        type="text"
                                        value={verifierMemberState}
                                        onChange={(e) => setVerifierMemberState(e.target.value)}
                                        placeholder="e.g. Germany"
                                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="block text-[11px] font-semibold text-slate-500">
                                        Accreditation Body
                                    </label>
                                    <input
                                        type="text"
                                        value={verifierAccrBody}
                                        onChange={(e) => setVerifierAccrBody(e.target.value)}
                                        placeholder="e.g. DAkkS"
                                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="block text-[11px] font-semibold text-slate-500">
                                        Accreditation No.
                                    </label>
                                    <input
                                        type="text"
                                        value={verifierAccrNum}
                                        onChange={(e) => setVerifierAccrNum(e.target.value)}
                                        placeholder="e.g. D-VS-12345"
                                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                    />
                                </div>
                            </div>

                            <div id="form-field-verifier_rep_email" className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                                <input
                                    type="text"
                                    value={verifierRepName}
                                    onChange={(e) => setVerifierRepName(e.target.value)}
                                    placeholder="Verifier Rep Name"
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                />
                                <input
                                    type="email"
                                    value={verifierRepEmail}
                                    onChange={(e) => setVerifierRepEmail(e.target.value)}
                                    placeholder="Verifier Rep Email"
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                />
                                <input
                                    type="text"
                                    value={verifierRepPhone}
                                    onChange={(e) => setVerifierRepPhone(e.target.value)}
                                    placeholder="Verifier Telephone"
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                />
                                <input
                                    type="text"
                                    value={verifierRepFax}
                                    onChange={(e) => setVerifierRepFax(e.target.value)}
                                    placeholder="Fax (Optional)"
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                                />
                            </div>
                            {errors.verifier_rep_email && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                    {errors.verifier_rep_email}
                                </p>
                            )}
                        </div>
                    </div>
                </Card>

                {/* 3. Declared Produced Goods (G1..G10) */}
                <div id="form-field-goods">
                <Card className="p-6 border-outline-variant/60 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/30 pb-3">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-100 text-teal-800">
                                <MaterialIcon name="inventory_2" size="sm" />
                            </div>
                            <div>
                                <h3 className="font-display text-base font-bold text-slate-900">
                                    3. Declared Produced Goods (G1..G10)
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Declare up to {CBAM_MAX_GOODS} aggregated categories with up to{" "}
                                    {CBAM_MAX_GOOD_ROUTES} production routes each.
                                </p>
                            </div>
                        </div>

                        {!readOnly && (
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={handleAddGood}
                                disabled={goods.length >= CBAM_MAX_GOODS}
                                className="gap-1 font-sans text-xs">
                                <MaterialIcon name="add" size="xs" />
                                <span>
                                    Add Good Slot ({goods.length}/{CBAM_MAX_GOODS})
                                </span>
                            </Button>
                        )}
                    </div>

                    {errors.goods && (
                        <p className="text-[11px] text-rose-600 font-medium">{errors.goods}</p>
                    )}

                    {goods.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
                            No produced goods declared yet. Click &ldquo;Add Good Slot&rdquo; to declare CBAM aggregated goods categories.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {goods.map((good, idx) => (
                                <GoodSlotRow
                                    key={good.id || `good-${idx}`}
                                    index={idx}
                                    good={good}
                                    categories={categories}
                                    readOnly={readOnly}
                                    error={errors[`good_${idx}`]}
                                    onUpdate={(updates) => handleGoodChange(idx, updates)}
                                    onRemove={() => handleRemoveGood(idx)}
                                />
                            ))}
                        </div>
                    )}
                </Card>
                </div>

                {/* 4. Production Processes (P1..P10) */}
                <div id="form-field-processes">
                <Card className="p-6 border-outline-variant/60 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/30 pb-3">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-800">
                                <MaterialIcon name="precision_manufacturing" size="sm" />
                            </div>
                            <div>
                                <h3 className="font-display text-base font-bold text-slate-900">
                                    4. Production Processes & Boundaries (P1..P10)
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Define processes with target categories from Section 3 Goods and select DIRECT or BUBBLE (1..{CBAM_MAX_BUBBLE_PRECURSORS} in-house precursors).
                                </p>
                            </div>
                        </div>

                        {!readOnly && (
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={handleAddProcess}
                                disabled={processes.length >= CBAM_MAX_PROCESSES}
                                className="gap-1 font-sans text-xs">
                                <MaterialIcon name="add" size="xs" />
                                <span>
                                    Add Process ({processes.length}/{CBAM_MAX_PROCESSES})
                                </span>
                            </Button>
                        )}
                    </div>

                    {errors.processes && (
                        <p className="text-[11px] text-rose-600 font-medium">{errors.processes}</p>
                    )}

                    {processes.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
                            No production processes added yet. Declare your produced goods in Section 3 before mapping processes (P1..P10).
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {processes.map((proc, idx) => (
                                <ProcessRow
                                    key={proc.id || `proc-${idx}`}
                                    index={idx}
                                    process={proc}
                                    goods={goods}
                                    categories={categories}
                                    readOnly={readOnly}
                                    error={errors[`process_${idx}`]}
                                    onUpdate={(updates) => handleProcessChange(idx, updates)}
                                    onRemove={() => handleRemoveProcess(idx)}
                                />
                            ))}
                        </div>
                    )}
                </Card>
                </div>

                {/* 5. Purchased Precursors (PP1..PP20) */}
                <div id="form-field-purchased_precursors">
                <Card className="p-6 border-outline-variant/60 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/30 pb-3">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
                                <MaterialIcon name="local_shipping" size="sm" />
                            </div>
                            <div>
                                <h3 className="font-display text-base font-bold text-slate-900">
                                    5. Purchased Precursors (PP1..PP20)
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Declare up to {CBAM_MAX_PURCHASED_PRECURSORS} imported precursor materials with origin ISO country and up to {CBAM_MAX_PRECURSOR_ROUTES} production routes.
                                </p>
                            </div>
                        </div>

                        {!readOnly && (
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={handleAddPurchasedPrecursor}
                                disabled={
                                    purchasedPrecursors.length >= CBAM_MAX_PURCHASED_PRECURSORS
                                }
                                className="gap-1 font-sans text-xs">
                                <MaterialIcon name="add" size="xs" />
                                <span>
                                    Add Precursor ({purchasedPrecursors.length}/
                                    {CBAM_MAX_PURCHASED_PRECURSORS})
                                </span>
                            </Button>
                        )}
                    </div>

                    {errors.purchased_precursors && (
                        <p className="text-[11px] text-rose-600 font-medium">
                            {errors.purchased_precursors}
                        </p>
                    )}

                    {purchasedPrecursors.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
                            No purchased precursors declared yet. Add imported precursor materials when inputs come from external suppliers.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {purchasedPrecursors.map((pp, idx) => (
                                <PurchasedPrecursorRow
                                    key={pp.id || `pp-${idx}`}
                                    index={idx}
                                    precursor={pp}
                                    categories={categories}
                                    countries={countries}
                                    readOnly={readOnly}
                                    error={errors[`precursor_${idx}`]}
                                    onUpdate={(updates) =>
                                        handlePurchasedPrecursorChange(idx, updates)
                                    }
                                    onRemove={() => handleRemovePurchasedPrecursor(idx)}
                                />
                            ))}
                        </div>
                    )}
                </Card>
                </div>

                {/* 6. Summary_Processes Header Notes (M13 & M16) */}
                <Card className="p-6 border-outline-variant/60 shadow-sm space-y-4">
                    <div className="flex items-center gap-2.5 border-b border-outline-variant/30 pb-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
                            <MaterialIcon name="description" size="sm" />
                        </div>
                        <div>
                            <h3 className="font-display text-base font-bold text-slate-900">
                                6. Summary_Processes Declarations (M13 &amp; M16)
                            </h3>
                            <p className="text-xs text-slate-500">
                                Optional narrative descriptions written directly to Summary_Processes!M13 and Summary_Processes!M16 in the EU CBAM workbook.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                    Carbon Price Instrument Description (M13)
                                </label>
                                <span className="text-[10px] text-slate-400 tabular-nums">
                                    {carbonPriceInstrumentDescription.length}/1000
                                </span>
                            </div>
                            <textarea
                                rows={3}
                                maxLength={1000}
                                value={carbonPriceInstrumentDescription}
                                onChange={(e) =>
                                    setCarbonPriceInstrumentDescription(e.target.value)
                                }
                                placeholder="Describe applicable carbon pricing instruments (e.g. EU ETS, domestic carbon tax, rebates)..."
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                    Additional Information (M16)
                                </label>
                                <span className="text-[10px] text-slate-400 tabular-nums">
                                    {additionalInformation.length}/2000
                                </span>
                            </div>
                            <textarea
                                rows={3}
                                maxLength={2000}
                                value={additionalInformation}
                                onChange={(e) => setAdditionalInformation(e.target.value)}
                                placeholder="Additional methodology notes, system boundary clarifications, or verifier remarks..."
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:bg-slate-100"
                            />
                        </div>
                    </div>
                </Card>
            </fieldset>

            {/* Submission Action Bar */}
            {!readOnly && (
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                    <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        disabled={isSubmitting}
                        className="gap-2 font-sans text-xs font-semibold shadow-md">
                        <MaterialIcon name="save" size="sm" />
                        <span>
                            {isSubmitting
                                ? "Saving Installation Profile..."
                                : isEdit
                                  ? "Update Installation Profile (Sheet A)"
                                  : "Save & Create Installation Profile"}
                        </span>
                    </Button>
                </div>
            )}
        </form>
    );
}
