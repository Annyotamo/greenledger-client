"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { OLA_LIGHT_STYLE_URL, type OlaMapInstance } from "@/lib/facility/olaMaps";
import {
    FACILITY_STATUS_LABELS,
    formatFacilityTypeLabel,
    type FacilityMapItem,
    type FacilityStatus,
} from "@/lib/facility/types";

interface FacilitiesMapOverviewProps {
    items: FacilityMapItem[];
    isLoading: boolean;
    isError: boolean;
}

const DEFAULT_CENTER: [number, number] = [78.9629, 20.5937]; // India centroid

export function FacilitiesMapOverview({ items, isLoading, isError }: FacilitiesMapOverviewProps) {
    const apiKey = process.env.NEXT_PUBLIC_OLA_MAPS_API_KEY || "";
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<OlaMapInstance | null>(null);
    const [selectedItem, setSelectedItem] = useState<FacilityMapItem | null>(null);
    const [mapInitError, setMapInitError] = useState<string | null>(null);

    const pinnedItems = items.filter((item) => item.latitude !== null && item.longitude !== null);
    const unpinnedItems = items.filter((item) => item.latitude === null || item.longitude === null);

    useEffect(() => {
        if (!apiKey || !containerRef.current || isLoading) return;
        let active = true;

        async function initOverviewMap() {
            try {
                const { OlaMaps } = await import("olamaps-web-sdk");
                if (!active || !containerRef.current) return;

                const firstPinned = pinnedItems[0];
                const center: [number, number] = firstPinned
                    ? [Number(firstPinned.longitude), Number(firstPinned.latitude)]
                    : DEFAULT_CENTER;

                const olaMaps = new OlaMaps({ apiKey });
                const map = await olaMaps.init({
                    style: OLA_LIGHT_STYLE_URL,
                    container: containerRef.current,
                    center,
                    zoom: pinnedItems.length === 1 ? 13 : 4.5,
                });

                if (!active) return;
                mapRef.current = map;

                map.on("load", () => {
                    if (!active) return;
                    pinnedItems.forEach((item) => {
                        const marker = olaMaps
                            .addMarker({ offset: [0, -15], anchor: "bottom", draggable: false })
                            .setLngLat([Number(item.longitude), Number(item.latitude)])
                            .addTo(map);

                        const el = marker.getElement?.();
                        if (el) {
                            el.style.cursor = "pointer";
                            el.addEventListener("click", (e: Event) => {
                                e.stopPropagation();
                                setSelectedItem(item);
                                map.flyTo?.({
                                    center: [Number(item.longitude), Number(item.latitude)],
                                    zoom: 13,
                                });
                            });
                        }
                    });
                });
            } catch (err) {
                console.error("Facilities map overview error:", err);
                if (active) {
                    setMapInitError("Unable to initialize map overview.");
                }
            }
        }

        void initOverviewMap();
        return () => {
            active = false;
            try {
                mapRef.current?.remove?.();
            } catch {
                // Ignore cleanup error
            }
            mapRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [apiKey, isLoading, pinnedItems.length]);

    if (isLoading) {
        return (
            <Card className="p-12 text-center text-on-surface-variant font-sans text-body-md">
                Loading facility map pins...
            </Card>
        );
    }

    if (isError) {
        return (
            <Card className="p-12 text-center text-error font-sans text-body-md">
                Unable to load facility map data. Please try again.
            </Card>
        );
    }

    return (
        <div className="space-y-4">
            {unpinnedItems.length > 0 && (
                <div className="rounded-xl border border-outline-variant bg-surface-container-low px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <MaterialIcon name="location_off" size="sm" className="text-on-surface-variant" />
                        <p className="font-sans text-body-sm text-on-surface">
                            <span className="font-semibold">{unpinnedItems.length}</span>{" "}
                            {unpinnedItems.length === 1 ? "facility does" : "facilities do"} not have map
                            coordinates yet.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {unpinnedItems.slice(0, 3).map((item) => (
                            <Link
                                key={item.id}
                                href={`/facilities/${item.id}`}
                                className="inline-flex items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 py-1 text-xs font-medium text-primary hover:border-primary transition-colors">
                                <MaterialIcon name="add_location_alt" size="xs" className="text-secondary" />
                                <span>Pin {item.name}</span>
                            </Link>
                        ))}
                    </div>
                </div>
            )}

            <Card className="overflow-hidden relative">
                {!apiKey || mapInitError ? (
                    <div className="p-8 space-y-4">
                        <div className="flex items-center gap-2 text-on-surface-variant">
                            <MaterialIcon name="map" size="md" />
                            <p className="font-sans text-body-md font-medium">
                                {mapInitError ||
                                    "Configure NEXT_PUBLIC_OLA_MAPS_API_KEY to view interactive map pins."}
                            </p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {pinnedItems.map((item) => (
                                <Link
                                    key={item.id}
                                    href={`/facilities/${item.id}`}
                                    className="rounded-lg border border-outline-variant bg-surface-container-low p-3 hover:border-primary transition-colors">
                                    <p className="font-sans text-body-md font-semibold text-primary">{item.name}</p>
                                    <p className="font-mono text-xs text-on-surface-variant mt-1 tabular-nums">
                                        {item.latitude?.toFixed(6)}, {item.longitude?.toFixed(6)}
                                    </p>
                                </Link>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="relative">
                        <div ref={containerRef} className="h-[520px] w-full" />

                        {selectedItem && (
                            <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:w-96 z-20 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-lg">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="font-mono text-[11px] text-on-surface-variant uppercase">
                                            {selectedItem.facilityCode}
                                        </p>
                                        <h4 className="font-display text-headline-sm font-semibold text-primary">
                                            {selectedItem.name}
                                        </h4>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedItem(null)}
                                        className="rounded-full p-1 text-on-surface-variant hover:bg-surface-container-high cursor-pointer">
                                        <MaterialIcon name="close" size="sm" />
                                    </button>
                                </div>
                                <p className="mt-1 font-sans text-body-sm text-on-surface-variant">
                                    {selectedItem.formattedAddress ||
                                        `${selectedItem.city}, ${selectedItem.country}`}
                                </p>
                                <div className="mt-3 flex flex-wrap items-center gap-2">
                                    <Badge
                                        variant={selectedItem.facilityStatus === "active" ? "positive" : "neutral"}
                                        size="sm">
                                        {FACILITY_STATUS_LABELS[selectedItem.facilityStatus as FacilityStatus] ||
                                            selectedItem.facilityStatus}
                                    </Badge>
                                    <Badge variant="tag" size="sm">
                                        {formatFacilityTypeLabel(selectedItem.facilityType)}
                                    </Badge>
                                    {selectedItem.isReportingBoundary && (
                                        <Badge variant="active" size="sm">
                                            In Boundary
                                        </Badge>
                                    )}
                                </div>
                                <div className="mt-3 pt-3 border-t border-outline-variant/60 flex items-center justify-between">
                                    <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                                        {selectedItem.latitude?.toFixed(6)}, {selectedItem.longitude?.toFixed(6)}
                                    </span>
                                    <Link
                                        href={`/facilities/${selectedItem.id}`}
                                        className="inline-flex items-center gap-1 font-sans text-xs font-semibold text-secondary hover:underline">
                                        <span>Open Facility</span>
                                        <MaterialIcon name="arrow_forward" size="xs" />
                                    </Link>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </Card>
        </div>
    );
}
