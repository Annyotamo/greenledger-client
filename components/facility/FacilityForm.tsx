"use client";

import { useState, type FormEvent } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { FormErrorSummary } from "@/components/ui/FormErrorSummary";
import { Input } from "@/components/ui/input";
import { CustomSelect } from "@/components/ui/select";
import { useEmissionSources } from "@/lib/emissionSource/hooks";
import type { FacilityLocationPayload } from "@/lib/facility/olaMaps";
import {
    FACILITY_STATUS_LABELS,
    FACILITY_TYPE_LABELS,
    LEASE_TYPE_LABELS,
    type CreateFacilityPayload,
    type Facility,
    type FacilityStatus,
    type FacilityType,
    type FloorAreaUnit,
    type LeaseType,
    type LocationPrecision,
    type UpdateFacilityPayload,
} from "@/lib/facility/types";
import { OlaFacilityPicker } from "./OlaFacilityPicker";

interface FacilityFormState {
    name: string;
    facilityCode: string;
    description: string;
    facilityType: FacilityType;
    facilityStatus: FacilityStatus;
    ownershipPercent: string;

    country: string;
    countryCode: string;
    state: string;
    city: string;
    addressLine1: string;
    addressLine2: string;
    postalCode: string;
    timezone: string;
    latitude: string;
    longitude: string;
    mapPlaceId: string;
    formattedAddress: string;
    locationPrecision: LocationPrecision | "";

    operationalSince: string;
    operationalUntil: string;
    floorArea: string;
    floorAreaUnit: FloorAreaUnit | "";
    employeeCount: string;

    electricityGridRegion: string;
    defaultElectricitySourceId: string;
    utilityProvider: string;
    leaseType: LeaseType | "";
    isReportingBoundary: boolean;
    productionCapacity: string;
    productionCapacityUnit: string;
    annualOperatingHours: string;
    industrySectorCode: string;
    certifications: string[];
    externalErpId: string;

    scope1Enabled: "inherit" | "true" | "false";
    scope2Enabled: "inherit" | "true" | "false";
    scope3Enabled: "inherit" | "true" | "false";
}

function boolToTriState(val: boolean | null | undefined): "inherit" | "true" | "false" {
    if (val === true) return "true";
    if (val === false) return "false";
    return "inherit";
}

function triStateToBool(val: "inherit" | "true" | "false"): boolean | null {
    if (val === "true") return true;
    if (val === "false") return false;
    return null;
}

function buildInitialState(facility?: Facility): FacilityFormState {
    if (!facility) {
        return {
            name: "",
            facilityCode: "",
            description: "",
            facilityType: "manufacturing",
            facilityStatus: "active",
            ownershipPercent: "100",
            country: "India",
            countryCode: "IN",
            state: "",
            city: "",
            addressLine1: "",
            addressLine2: "",
            postalCode: "",
            timezone: "Asia/Kolkata",
            latitude: "",
            longitude: "",
            mapPlaceId: "",
            formattedAddress: "",
            locationPrecision: "",
            operationalSince: "",
            operationalUntil: "",
            floorArea: "",
            floorAreaUnit: "sqm",
            employeeCount: "",
            electricityGridRegion: "",
            defaultElectricitySourceId: "",
            utilityProvider: "",
            leaseType: "",
            isReportingBoundary: true,
            productionCapacity: "",
            productionCapacityUnit: "",
            annualOperatingHours: "",
            industrySectorCode: "",
            certifications: [],
            externalErpId: "",
            scope1Enabled: "inherit",
            scope2Enabled: "inherit",
            scope3Enabled: "inherit",
        };
    }

    return {
        name: facility.name,
        facilityCode: facility.facilityCode,
        description: facility.description ?? "",
        facilityType: (facility.facilityType as FacilityType) || "manufacturing",
        facilityStatus: (facility.facilityStatus as FacilityStatus) || "active",
        ownershipPercent: String(facility.ownershipPercent ?? 100),
        country: facility.country,
        countryCode: facility.countryCode ?? "",
        state: facility.state ?? "",
        city: facility.city,
        addressLine1: facility.addressLine1,
        addressLine2: facility.addressLine2 ?? "",
        postalCode: facility.postalCode ?? "",
        timezone: facility.timezone || "UTC",
        latitude: facility.latitude !== null ? String(facility.latitude) : "",
        longitude: facility.longitude !== null ? String(facility.longitude) : "",
        mapPlaceId: facility.mapPlaceId ?? "",
        formattedAddress: facility.formattedAddress ?? "",
        locationPrecision: facility.locationPrecision ?? "",
        operationalSince: facility.operationalSince ?? "",
        operationalUntil: facility.operationalUntil ?? "",
        floorArea: facility.floorArea !== null ? String(facility.floorArea) : "",
        floorAreaUnit: (facility.floorAreaUnit as FloorAreaUnit) || "",
        employeeCount: facility.employeeCount !== null ? String(facility.employeeCount) : "",
        electricityGridRegion: facility.electricityGridRegion ?? "",
        defaultElectricitySourceId: facility.defaultElectricitySourceId ?? "",
        utilityProvider: facility.utilityProvider ?? "",
        leaseType: facility.leaseType ?? "",
        isReportingBoundary: facility.isReportingBoundary ?? true,
        productionCapacity: facility.productionCapacity !== null ? String(facility.productionCapacity) : "",
        productionCapacityUnit: facility.productionCapacityUnit ?? "",
        annualOperatingHours:
            facility.annualOperatingHours !== null ? String(facility.annualOperatingHours) : "",
        industrySectorCode: facility.industrySectorCode ?? "",
        certifications: facility.certifications ?? [],
        externalErpId: facility.externalErpId ?? "",
        scope1Enabled: boolToTriState(facility.scope1Enabled),
        scope2Enabled: boolToTriState(facility.scope2Enabled),
        scope3Enabled: boolToTriState(facility.scope3Enabled),
    };
}

const FACILITY_TYPE_OPTIONS = (Object.keys(FACILITY_TYPE_LABELS) as FacilityType[]).map((key) => ({
    value: key,
    label: FACILITY_TYPE_LABELS[key],
}));

const FACILITY_STATUS_OPTIONS = (Object.keys(FACILITY_STATUS_LABELS) as FacilityStatus[]).map((key) => ({
    value: key,
    label: FACILITY_STATUS_LABELS[key],
}));

const LEASE_TYPE_OPTIONS = [
    { value: "", label: "Not specified" },
    ...(Object.keys(LEASE_TYPE_LABELS) as LeaseType[]).map((key) => ({
        value: key,
        label: LEASE_TYPE_LABELS[key],
    })),
];

const FLOOR_AREA_UNIT_OPTIONS = [
    { value: "sqm", label: "Square Meters (sqm)" },
    { value: "sqft", label: "Square Feet (sqft)" },
];

const SCOPE_OVERRIDE_OPTIONS = [
    { value: "inherit", label: "Inherit from Organization" },
    { value: "true", label: "Enabled" },
    { value: "false", label: "Disabled" },
];

interface FacilityFormProps {
    mode: "create" | "edit";
    initialFacility?: Facility;
    onSubmit: (payload: CreateFacilityPayload | UpdateFacilityPayload) => Promise<void> | void;
    isSubmitting: boolean;
    submitError?: string | null;
    onCancel?: () => void;
}

export function FacilityForm({
    mode,
    initialFacility,
    onSubmit,
    isSubmitting,
    submitError,
    onCancel,
}: FacilityFormProps) {
    const [form, setForm] = useState<FacilityFormState>(() => buildInitialState(initialFacility));
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [certInput, setCertInput] = useState("");

    const { data: electricitySources = [] } = useEmissionSources("electricity");
    const electricitySourceOptions = [
        { value: "", label: "Inherit / Default" },
        ...electricitySources.map((src) => ({
            value: src.id,
            label: `${src.standard} (${src.version}${src.region ? ` · ${src.region}` : ""})`,
        })),
    ];

    const isDecommissioned = mode === "edit" && initialFacility?.facilityStatus === "decommissioned";

    const updateField = <K extends keyof FacilityFormState>(key: K, value: FacilityFormState[K]) => {
        setForm((prev) => {
            const next = { ...prev, [key]: value };
            if (key === "countryCode" && typeof value === "string" && value.trim().toUpperCase() === "IN") {
                next.timezone = "Asia/Kolkata";
            }
            return next;
        });
        setErrors((prev) => {
            if (!prev[key]) return prev;
            const copy = { ...prev };
            delete copy[key];
            return copy;
        });
    };

    const handleLocationSelect = (loc: FacilityLocationPayload) => {
        setForm((prev) => ({
            ...prev,
            country: loc.country || prev.country,
            countryCode: loc.country_code || prev.countryCode,
            state: loc.state ?? "",
            city: loc.city || prev.city,
            addressLine1: loc.address_line_1 || prev.addressLine1,
            addressLine2: loc.address_line_2 ?? "",
            postalCode: loc.postal_code ?? "",
            timezone: loc.timezone || prev.timezone,
            latitude: String(loc.latitude),
            longitude: String(loc.longitude),
            mapPlaceId: loc.map_place_id ?? "",
            formattedAddress: loc.formatted_address,
            locationPrecision: loc.location_precision,
        }));
        setErrors((prev) => {
            const copy = { ...prev };
            delete copy.addressLine1;
            delete copy.city;
            delete copy.country;
            delete copy.latitude;
            delete copy.longitude;
            return copy;
        });
    };

    const handleClearPin = () => {
        setForm((prev) => ({
            ...prev,
            latitude: "",
            longitude: "",
            mapPlaceId: "",
            formattedAddress: "",
            locationPrecision: "",
        }));
    };

    const handleAddCertification = () => {
        const trimmed = certInput.trim();
        if (!trimmed) return;
        const exists = form.certifications.some((c) => c.toLowerCase() === trimmed.toLowerCase());
        if (!exists) {
            updateField("certifications", [...form.certifications, trimmed]);
        }
        setCertInput("");
    };

    const handleRemoveCertification = (cert: string) => {
        updateField(
            "certifications",
            form.certifications.filter((c) => c !== cert),
        );
    };

    const validate = (): boolean => {
        const nextErrors: Record<string, string> = {};

        if (!form.name.trim()) nextErrors.name = "Facility name is required.";
        if (!form.facilityType) nextErrors.facilityType = "Facility type is required.";
        if (!form.country.trim()) nextErrors.country = "Country is required.";
        if (!form.city.trim()) nextErrors.city = "City is required.";
        if (!form.addressLine1.trim()) nextErrors.addressLine1 = "Address line 1 is required.";

        if (form.ownershipPercent.trim() !== "") {
            const pct = Number(form.ownershipPercent);
            if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
                nextErrors.ownershipPercent = "Ownership percentage must be between 0 and 100.";
            }
        }

        const hasLat = form.latitude.trim() !== "";
        const hasLng = form.longitude.trim() !== "";
        if (hasLat !== hasLng) {
            nextErrors.latitude = "Latitude and longitude must both be provided together.";
            nextErrors.longitude = "Latitude and longitude must both be provided together.";
        } else if (hasLat && hasLng) {
            const lat = Number(form.latitude);
            const lng = Number(form.longitude);
            if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
                nextErrors.latitude = "Latitude must be between -90 and 90.";
            }
            if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
                nextErrors.longitude = "Longitude must be between -180 and 180.";
            }
        }

        if (form.operationalSince && form.operationalUntil && form.operationalUntil <= form.operationalSince) {
            nextErrors.operationalUntil = "Operational until date must be after operational since date.";
        }

        if (form.floorArea.trim() !== "") {
            const area = Number(form.floorArea);
            if (!Number.isFinite(area) || area <= 0) {
                nextErrors.floorArea = "Floor area must be greater than 0.";
            }
            if (!form.floorAreaUnit) {
                nextErrors.floorAreaUnit = "Floor area unit is required when floor area is set.";
            }
        }

        if (form.productionCapacity.trim() !== "") {
            const cap = Number(form.productionCapacity);
            if (!Number.isFinite(cap) || cap <= 0) {
                nextErrors.productionCapacity = "Production capacity must be greater than 0.";
            }
            if (!form.productionCapacityUnit.trim()) {
                nextErrors.productionCapacityUnit = "Unit is required when production capacity is set.";
            }
        }

        if (form.annualOperatingHours.trim() !== "") {
            const hrs = Number(form.annualOperatingHours);
            if (!Number.isFinite(hrs) || hrs <= 0 || hrs > 8784) {
                nextErrors.annualOperatingHours = "Annual operating hours must be > 0 and <= 8784.";
            }
        }

        if (form.employeeCount.trim() !== "") {
            const emp = Number(form.employeeCount);
            if (!Number.isInteger(emp) || emp <= 0) {
                nextErrors.employeeCount = "Employee count must be a positive whole number.";
            }
        }

        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const buildCreatePayload = (): CreateFacilityPayload => ({
        name: form.name.trim(),
        facilityCode: form.facilityCode.trim() || undefined,
        description: form.description.trim() || undefined,
        facilityType: form.facilityType,
        ownershipPercent: form.ownershipPercent.trim() ? Number(form.ownershipPercent) : undefined,

        country: form.country.trim(),
        countryCode: form.countryCode.trim() ? form.countryCode.trim().toUpperCase() : undefined,
        state: form.state.trim() || undefined,
        city: form.city.trim(),
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2.trim() || undefined,
        postalCode: form.postalCode.trim() || undefined,
        timezone: form.timezone.trim() || "UTC",
        latitude: form.latitude.trim() ? Number(Number(form.latitude).toFixed(6)) : undefined,
        longitude: form.longitude.trim() ? Number(Number(form.longitude).toFixed(6)) : undefined,
        mapPlaceId: form.mapPlaceId.trim() || undefined,
        formattedAddress: form.formattedAddress.trim() || undefined,
        locationPrecision: form.locationPrecision || undefined,

        operationalSince: form.operationalSince || undefined,
        operationalUntil: form.operationalUntil || undefined,
        floorArea: form.floorArea.trim() ? Number(form.floorArea) : undefined,
        floorAreaUnit: form.floorArea.trim() ? form.floorAreaUnit || "sqm" : undefined,
        employeeCount: form.employeeCount.trim() ? Number(form.employeeCount) : undefined,

        electricityGridRegion: form.electricityGridRegion.trim() || undefined,
        defaultElectricitySourceId: form.defaultElectricitySourceId || undefined,
        utilityProvider: form.utilityProvider.trim() || undefined,
        leaseType: form.leaseType || undefined,
        isReportingBoundary: form.isReportingBoundary,
        productionCapacity: form.productionCapacity.trim() ? Number(form.productionCapacity) : undefined,
        productionCapacityUnit: form.productionCapacityUnit.trim() || undefined,
        annualOperatingHours: form.annualOperatingHours.trim()
            ? Number(form.annualOperatingHours)
            : undefined,
        industrySectorCode: form.industrySectorCode.trim() || undefined,
        certifications: form.certifications.length > 0 ? form.certifications : undefined,
        externalErpId: form.externalErpId.trim() || undefined,

        scope1Enabled: triStateToBool(form.scope1Enabled),
        scope2Enabled: triStateToBool(form.scope2Enabled),
        scope3Enabled: triStateToBool(form.scope3Enabled),
    });

    const buildPatchPayload = (): UpdateFacilityPayload => {
        const initial = buildInitialState(initialFacility);
        const patch: UpdateFacilityPayload = {};

        if (form.name.trim() !== initial.name.trim()) patch.name = form.name.trim();
        if (form.facilityCode.trim() !== initial.facilityCode.trim()) {
            patch.facilityCode = form.facilityCode.trim() || null;
        }
        if (form.description.trim() !== initial.description.trim()) {
            patch.description = form.description.trim() || null;
        }
        if (form.facilityType !== initial.facilityType) patch.facilityType = form.facilityType;
        if (form.facilityStatus !== initial.facilityStatus) patch.facilityStatus = form.facilityStatus;
        if (form.ownershipPercent.trim() !== initial.ownershipPercent.trim()) {
            patch.ownershipPercent = form.ownershipPercent.trim() ? Number(form.ownershipPercent) : null;
        }

        if (form.country.trim() !== initial.country.trim()) patch.country = form.country.trim();
        if (form.countryCode.trim() !== initial.countryCode.trim()) {
            patch.countryCode = form.countryCode.trim() ? form.countryCode.trim().toUpperCase() : null;
        }
        if (form.state.trim() !== initial.state.trim()) patch.state = form.state.trim() || null;
        if (form.city.trim() !== initial.city.trim()) patch.city = form.city.trim();
        if (form.addressLine1.trim() !== initial.addressLine1.trim()) {
            patch.addressLine1 = form.addressLine1.trim();
        }
        if (form.addressLine2.trim() !== initial.addressLine2.trim()) {
            patch.addressLine2 = form.addressLine2.trim() || null;
        }
        if (form.postalCode.trim() !== initial.postalCode.trim()) {
            patch.postalCode = form.postalCode.trim() || null;
        }
        if (form.timezone.trim() !== initial.timezone.trim()) {
            patch.timezone = form.timezone.trim() || "UTC";
        }

        if (form.latitude.trim() !== initial.latitude.trim() || form.longitude.trim() !== initial.longitude.trim()) {
            patch.latitude = form.latitude.trim() ? Number(Number(form.latitude).toFixed(6)) : null;
            patch.longitude = form.longitude.trim() ? Number(Number(form.longitude).toFixed(6)) : null;
        }
        if (form.mapPlaceId.trim() !== initial.mapPlaceId.trim()) {
            patch.mapPlaceId = form.mapPlaceId.trim() || null;
        }
        if (form.formattedAddress.trim() !== initial.formattedAddress.trim()) {
            patch.formattedAddress = form.formattedAddress.trim() || null;
        }
        if (form.locationPrecision !== initial.locationPrecision) {
            patch.locationPrecision = form.locationPrecision || null;
        }

        if (form.operationalSince !== initial.operationalSince) {
            patch.operationalSince = form.operationalSince || null;
        }
        if (form.operationalUntil !== initial.operationalUntil) {
            patch.operationalUntil = form.operationalUntil || null;
        }
        if (form.floorArea.trim() !== initial.floorArea.trim()) {
            patch.floorArea = form.floorArea.trim() ? Number(form.floorArea) : null;
        }
        if (form.floorAreaUnit !== initial.floorAreaUnit) {
            patch.floorAreaUnit = form.floorAreaUnit || null;
        }
        if (form.employeeCount.trim() !== initial.employeeCount.trim()) {
            patch.employeeCount = form.employeeCount.trim() ? Number(form.employeeCount) : null;
        }

        if (form.electricityGridRegion.trim() !== initial.electricityGridRegion.trim()) {
            patch.electricityGridRegion = form.electricityGridRegion.trim() || null;
        }
        if (form.defaultElectricitySourceId !== initial.defaultElectricitySourceId) {
            patch.defaultElectricitySourceId = form.defaultElectricitySourceId || null;
        }
        if (form.utilityProvider.trim() !== initial.utilityProvider.trim()) {
            patch.utilityProvider = form.utilityProvider.trim() || null;
        }
        if (form.leaseType !== initial.leaseType) patch.leaseType = form.leaseType || null;
        if (form.isReportingBoundary !== initial.isReportingBoundary) {
            patch.isReportingBoundary = form.isReportingBoundary;
        }
        if (form.productionCapacity.trim() !== initial.productionCapacity.trim()) {
            patch.productionCapacity = form.productionCapacity.trim()
                ? Number(form.productionCapacity)
                : null;
        }
        if (form.productionCapacityUnit.trim() !== initial.productionCapacityUnit.trim()) {
            patch.productionCapacityUnit = form.productionCapacityUnit.trim() || null;
        }
        if (form.annualOperatingHours.trim() !== initial.annualOperatingHours.trim()) {
            patch.annualOperatingHours = form.annualOperatingHours.trim()
                ? Number(form.annualOperatingHours)
                : null;
        }
        if (form.industrySectorCode.trim() !== initial.industrySectorCode.trim()) {
            patch.industrySectorCode = form.industrySectorCode.trim() || null;
        }
        if (JSON.stringify(form.certifications) !== JSON.stringify(initial.certifications)) {
            patch.certifications = form.certifications;
        }
        if (form.externalErpId.trim() !== initial.externalErpId.trim()) {
            patch.externalErpId = form.externalErpId.trim() || null;
        }

        if (form.scope1Enabled !== initial.scope1Enabled) {
            patch.scope1Enabled = triStateToBool(form.scope1Enabled);
        }
        if (form.scope2Enabled !== initial.scope2Enabled) {
            patch.scope2Enabled = triStateToBool(form.scope2Enabled);
        }
        if (form.scope3Enabled !== initial.scope3Enabled) {
            patch.scope3Enabled = triStateToBool(form.scope3Enabled);
        }

        return patch;
    };

    const handleFormSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!validate()) return;
        const payload = mode === "create" ? buildCreatePayload() : buildPatchPayload();
        await onSubmit(payload);
    };

    return (
        <form onSubmit={handleFormSubmit} className="space-y-6">
            <FormErrorSummary errors={errors} submitError={submitError} />

            {/* 1. Basic Information */}
            <Card>
                <CardHeader tone="strip">
                    <div className="flex items-center gap-2.5">
                        <MaterialIcon name="info" size="sm" className="text-primary" />
                        <h3 className="font-display text-headline-sm text-primary">Basic Information</h3>
                    </div>
                    <span className="font-mono text-[11px] text-on-surface-variant">* Mandatory fields</span>
                </CardHeader>
                <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div id="form-field-name" className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Facility Name <span className="text-error">*</span>
                        </label>
                        <Input
                            value={form.name}
                            onChange={(e) => updateField("name", e.target.value)}
                            placeholder="e.g. Durgapur Integrated Steel Plant"
                        />
                        {errors.name && <p className="text-xs text-error">{errors.name}</p>}
                    </div>

                    <div id="form-field-facilityCode" className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Facility Code
                        </label>
                        <Input
                            value={form.facilityCode}
                            onChange={(e) => updateField("facilityCode", e.target.value)}
                            placeholder="Auto-generated if omitted (e.g. DSP-001)"
                        />
                    </div>

                    <div id="form-field-facilityType" className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Facility Type <span className="text-error">*</span>
                        </label>
                        <CustomSelect
                            options={FACILITY_TYPE_OPTIONS}
                            value={form.facilityType}
                            onChange={(val) => updateField("facilityType", val as FacilityType)}
                            error={Boolean(errors.facilityType)}
                        />
                        {errors.facilityType && <p className="text-xs text-error">{errors.facilityType}</p>}
                    </div>

                    <div id="form-field-ownershipPercent" className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Ownership Percentage (%)
                        </label>
                        <Input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            value={form.ownershipPercent}
                            onChange={(e) => updateField("ownershipPercent", e.target.value)}
                            placeholder="100"
                        />
                        {errors.ownershipPercent && (
                            <p className="text-xs text-error">{errors.ownershipPercent}</p>
                        )}
                    </div>

                    {mode === "edit" && (
                        <div className="space-y-1.5 md:col-span-2">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                Facility Status
                            </label>
                            <CustomSelect
                                options={FACILITY_STATUS_OPTIONS}
                                value={form.facilityStatus}
                                onChange={(val) => updateField("facilityStatus", val as FacilityStatus)}
                                isDisabled={isDecommissioned}
                            />
                            {isDecommissioned && (
                                <p className="text-xs text-error">
                                    Decommissioned is terminal and cannot be reopened.
                                </p>
                            )}
                        </div>
                    )}

                    <div className="space-y-1.5 md:col-span-2">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Description
                        </label>
                        <textarea
                            rows={2}
                            value={form.description}
                            onChange={(e) => updateField("description", e.target.value)}
                            placeholder="Describe the facility's primary operations and emission boundaries..."
                            className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 font-sans text-body-md text-on-surface placeholder:text-on-surface-variant/50 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                    </div>
                </CardBody>
            </Card>

            {/* 2. Location & Geospatial */}
            <Card>
                <CardHeader tone="strip">
                    <div className="flex items-center gap-2.5">
                        <MaterialIcon name="location_on" size="sm" className="text-primary" />
                        <h3 className="font-display text-headline-sm text-primary">
                            Location &amp; Geospatial Pin
                        </h3>
                    </div>
                    <span className="font-mono text-[11px] text-on-surface-variant">
                        Search or drag pin for rooftop accuracy
                    </span>
                </CardHeader>
                <CardBody className="space-y-6">
                    <OlaFacilityPicker
                        initialLatitude={initialFacility?.latitude}
                        initialLongitude={initialFacility?.longitude}
                        initialAddress={initialFacility?.formattedAddress}
                        initialPrecision={initialFacility?.locationPrecision}
                        onLocationSelect={handleLocationSelect}
                        onClearPin={handleClearPin}
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-outline-variant/60">
                        <div id="form-field-addressLine1" className="space-y-1.5 md:col-span-2">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                Address Line 1 <span className="text-error">*</span>
                            </label>
                            <Input
                                value={form.addressLine1}
                                onChange={(e) => updateField("addressLine1", e.target.value)}
                                placeholder="Street, industrial estate, or plot number"
                            />
                            {errors.addressLine1 && (
                                <p className="text-xs text-error">{errors.addressLine1}</p>
                            )}
                        </div>

                        <div className="space-y-1.5 md:col-span-2">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                Address Line 2
                            </label>
                            <Input
                                value={form.addressLine2}
                                onChange={(e) => updateField("addressLine2", e.target.value)}
                                placeholder="Area, landmark, or phase (optional)"
                            />
                        </div>

                        <div id="form-field-city" className="space-y-1.5">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                City <span className="text-error">*</span>
                            </label>
                            <Input
                                value={form.city}
                                onChange={(e) => updateField("city", e.target.value)}
                                placeholder="e.g. Durgapur"
                            />
                            {errors.city && <p className="text-xs text-error">{errors.city}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                State / Province
                            </label>
                            <Input
                                value={form.state}
                                onChange={(e) => updateField("state", e.target.value)}
                                placeholder="e.g. West Bengal"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                Postal / PIN Code
                            </label>
                            <Input
                                value={form.postalCode}
                                onChange={(e) => updateField("postalCode", e.target.value)}
                                placeholder="e.g. 713203"
                            />
                        </div>

                        <div id="form-field-country" className="space-y-1.5">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                Country <span className="text-error">*</span>
                            </label>
                            <Input
                                value={form.country}
                                onChange={(e) => updateField("country", e.target.value)}
                                placeholder="e.g. India"
                            />
                            {errors.country && <p className="text-xs text-error">{errors.country}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                Country Code (ISO Alpha-2)
                            </label>
                            <Input
                                maxLength={2}
                                value={form.countryCode}
                                onChange={(e) => updateField("countryCode", e.target.value.toUpperCase())}
                                placeholder="e.g. IN"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                IANA Timezone
                            </label>
                            <Input
                                value={form.timezone}
                                onChange={(e) => updateField("timezone", e.target.value)}
                                placeholder="e.g. Asia/Kolkata"
                            />
                        </div>

                        <div id="form-field-latitude" className="space-y-1.5">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                Latitude
                            </label>
                            <Input
                                type="number"
                                step="0.000001"
                                value={form.latitude}
                                onChange={(e) => updateField("latitude", e.target.value)}
                                placeholder="23.520444"
                                className="font-mono tabular-nums"
                            />
                            {errors.latitude && <p className="text-xs text-error">{errors.latitude}</p>}
                        </div>

                        <div id="form-field-longitude" className="space-y-1.5">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                Longitude
                            </label>
                            <Input
                                type="number"
                                step="0.000001"
                                value={form.longitude}
                                onChange={(e) => updateField("longitude", e.target.value)}
                                placeholder="87.311922"
                                className="font-mono tabular-nums"
                            />
                            {errors.longitude && <p className="text-xs text-error">{errors.longitude}</p>}
                        </div>
                    </div>
                </CardBody>
            </Card>

            {/* 3. Operational & Physical */}
            <Card>
                <CardHeader tone="strip">
                    <div className="flex items-center gap-2.5">
                        <MaterialIcon name="precision_manufacturing" size="sm" className="text-primary" />
                        <h3 className="font-display text-headline-sm text-primary">
                            Operational &amp; Physical Profile
                        </h3>
                    </div>
                </CardHeader>
                <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Operational Since
                        </label>
                        <DatePicker
                            value={form.operationalSince}
                            onChange={(val) => updateField("operationalSince", val)}
                            placeholder="Select start date"
                        />
                    </div>

                    <div id="form-field-operationalUntil" className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                                Operational Until
                            </label>
                            {form.operationalUntil && (
                                <button
                                    type="button"
                                    onClick={() => updateField("operationalUntil", "")}
                                    className="text-xs text-on-surface-variant hover:text-error cursor-pointer">
                                    Clear
                                </button>
                            )}
                        </div>
                        <DatePicker
                            value={form.operationalUntil}
                            onChange={(val) => updateField("operationalUntil", val)}
                            placeholder="Active / ongoing"
                            error={Boolean(errors.operationalUntil)}
                        />
                        {errors.operationalUntil && (
                            <p className="text-xs text-error">{errors.operationalUntil}</p>
                        )}
                    </div>

                    <div id="form-field-floorArea" className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Floor Area
                        </label>
                        <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={form.floorArea}
                            onChange={(e) => updateField("floorArea", e.target.value)}
                            placeholder="e.g. 12500"
                        />
                        {errors.floorArea && <p className="text-xs text-error">{errors.floorArea}</p>}
                    </div>

                    <div id="form-field-floorAreaUnit" className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Floor Area Unit
                        </label>
                        <CustomSelect
                            options={FLOOR_AREA_UNIT_OPTIONS}
                            value={form.floorAreaUnit}
                            onChange={(val) => updateField("floorAreaUnit", val as FloorAreaUnit)}
                            error={Boolean(errors.floorAreaUnit)}
                        />
                        {errors.floorAreaUnit && (
                            <p className="text-xs text-error">{errors.floorAreaUnit}</p>
                        )}
                    </div>

                    <div id="form-field-employeeCount" className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Employee Headcount
                        </label>
                        <Input
                            type="number"
                            min="1"
                            step="1"
                            value={form.employeeCount}
                            onChange={(e) => updateField("employeeCount", e.target.value)}
                            placeholder="e.g. 420"
                        />
                        {errors.employeeCount && (
                            <p className="text-xs text-error">{errors.employeeCount}</p>
                        )}
                    </div>

                    <div id="form-field-annualOperatingHours" className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Annual Operating Hours (max 8784)
                        </label>
                        <Input
                            type="number"
                            step="0.01"
                            min="0"
                            max="8784"
                            value={form.annualOperatingHours}
                            onChange={(e) => updateField("annualOperatingHours", e.target.value)}
                            placeholder="e.g. 7200"
                        />
                        {errors.annualOperatingHours && (
                            <p className="text-xs text-error">{errors.annualOperatingHours}</p>
                        )}
                    </div>

                    <div id="form-field-productionCapacity" className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Production Capacity
                        </label>
                        <Input
                            type="number"
                            step="0.0001"
                            min="0"
                            value={form.productionCapacity}
                            onChange={(e) => updateField("productionCapacity", e.target.value)}
                            placeholder="e.g. 50000"
                        />
                        {errors.productionCapacity && (
                            <p className="text-xs text-error">{errors.productionCapacity}</p>
                        )}
                    </div>

                    <div id="form-field-productionCapacityUnit" className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Production Capacity Unit
                        </label>
                        <Input
                            value={form.productionCapacityUnit}
                            onChange={(e) => updateField("productionCapacityUnit", e.target.value)}
                            placeholder="e.g. tonnes/year, MWh"
                        />
                        {errors.productionCapacityUnit && (
                            <p className="text-xs text-error">{errors.productionCapacityUnit}</p>
                        )}
                    </div>
                </CardBody>
            </Card>

            {/* 4. ESG & Reporting Metadata */}
            <Card>
                <CardHeader tone="strip">
                    <div className="flex items-center gap-2.5">
                        <MaterialIcon name="verified" size="sm" className="text-primary" />
                        <h3 className="font-display text-headline-sm text-primary">
                            ESG &amp; Operational Metadata
                        </h3>
                    </div>
                </CardHeader>
                <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="md:col-span-2 flex items-center justify-between rounded-lg border border-outline-variant bg-surface-container-low px-4 py-3">
                        <div>
                            <p className="font-sans text-body-md font-semibold text-on-surface">
                                Include in GHG Reporting Boundary
                            </p>
                            <p className="font-sans text-body-sm text-on-surface-variant">
                                Determines whether this facility is rolled up into corporate GHG inventories.
                            </p>
                        </div>
                        <input
                            type="checkbox"
                            checked={form.isReportingBoundary}
                            onChange={(e) => updateField("isReportingBoundary", e.target.checked)}
                            className="h-5 w-5 rounded border-outline-variant text-secondary focus:ring-secondary cursor-pointer"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Lease / Tenure Type
                        </label>
                        <CustomSelect
                            options={LEASE_TYPE_OPTIONS}
                            value={form.leaseType}
                            onChange={(val) => updateField("leaseType", val as LeaseType | "")}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Electricity Grid Region
                        </label>
                        <Input
                            value={form.electricityGridRegion}
                            onChange={(e) => updateField("electricityGridRegion", e.target.value)}
                            placeholder="e.g. IN-CEA, US-RFCW"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Default Electricity EF Source
                        </label>
                        <CustomSelect
                            options={electricitySourceOptions}
                            value={form.defaultElectricitySourceId}
                            onChange={(val) => updateField("defaultElectricitySourceId", val)}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Utility Provider
                        </label>
                        <Input
                            value={form.utilityProvider}
                            onChange={(e) => updateField("utilityProvider", e.target.value)}
                            placeholder="e.g. DVC / WBSEDCL / Tata Power"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Industry Sector Code (NAICS / NIC / ISIC)
                        </label>
                        <Input
                            value={form.industrySectorCode}
                            onChange={(e) => updateField("industrySectorCode", e.target.value)}
                            placeholder="e.g. 2410"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            External ERP / Plant ID
                        </label>
                        <Input
                            value={form.externalErpId}
                            onChange={(e) => updateField("externalErpId", e.target.value)}
                            placeholder="e.g. SAP-PLT-104"
                        />
                    </div>

                    <div className="space-y-2 md:col-span-2">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Certifications
                        </label>
                        <div className="flex gap-2">
                            <Input
                                value={certInput}
                                onChange={(e) => setCertInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleAddCertification();
                                    }
                                }}
                                placeholder="e.g. ISO 14001, ISO 50001 (press Enter)"
                            />
                            <Button type="button" variant="secondary" onClick={handleAddCertification}>
                                Add
                            </Button>
                        </div>
                        {form.certifications.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                                {form.certifications.map((cert) => (
                                    <Badge key={cert} variant="active" size="md" className="gap-1.5">
                                        <span>{cert}</span>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveCertification(cert)}
                                            className="hover:text-error cursor-pointer">
                                            <MaterialIcon name="close" size="xs" />
                                        </button>
                                    </Badge>
                                ))}
                            </div>
                        )}
                    </div>
                </CardBody>
            </Card>

            {/* 5. Scope Overrides */}
            <Card>
                <CardHeader tone="strip">
                    <div className="flex items-center gap-2.5">
                        <MaterialIcon name="energy_savings_leaf" size="sm" className="text-primary" />
                        <h3 className="font-display text-headline-sm text-primary">GHG Scope Overrides</h3>
                    </div>
                    <span className="font-mono text-[11px] text-on-surface-variant">
                        Null inherits tenant default
                    </span>
                </CardHeader>
                <CardBody className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Scope 1 (Direct)
                        </label>
                        <CustomSelect
                            options={SCOPE_OVERRIDE_OPTIONS}
                            value={form.scope1Enabled}
                            onChange={(val) =>
                                updateField("scope1Enabled", val as "inherit" | "true" | "false")
                            }
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Scope 2 (Energy)
                        </label>
                        <CustomSelect
                            options={SCOPE_OVERRIDE_OPTIONS}
                            value={form.scope2Enabled}
                            onChange={(val) =>
                                updateField("scope2Enabled", val as "inherit" | "true" | "false")
                            }
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="block font-mono text-label-md text-on-surface-variant uppercase">
                            Scope 3 (Value Chain)
                        </label>
                        <CustomSelect
                            options={SCOPE_OVERRIDE_OPTIONS}
                            value={form.scope3Enabled}
                            onChange={(val) =>
                                updateField("scope3Enabled", val as "inherit" | "true" | "false")
                            }
                        />
                    </div>
                </CardBody>
            </Card>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
                {onCancel && (
                    <Button type="button" variant="secondary" onClick={onCancel}>
                        Cancel
                    </Button>
                )}
                <Button type="submit" variant="primary" size="lg" disabled={isSubmitting}>
                    {isSubmitting
                        ? mode === "create"
                            ? "Registering Facility..."
                            : "Saving Changes..."
                        : mode === "create"
                          ? "Register Facility"
                          : "Save Facility Changes"}
                </Button>
            </div>
        </form>
    );
}
