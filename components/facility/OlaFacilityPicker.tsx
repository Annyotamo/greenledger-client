"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Badge } from "@/components/ui/badge";
import {
    fetchOlaAutocomplete,
    fetchOlaPlaceDetails,
    fetchOlaReverseGeocode,
    OLA_LIGHT_STYLE_URL,
    parseOlaAddressComponents,
    type FacilityLocationPayload,
    type OlaMapInstance,
    type OlaMarkerInstance,
    type OlaPlacePrediction,
} from "@/lib/facility/olaMaps";
import { LOCATION_PRECISION_LABELS, type LocationPrecision } from "@/lib/facility/types";

interface OlaFacilityPickerProps {
    initialLatitude?: number | null;
    initialLongitude?: number | null;
    initialAddress?: string | null;
    initialPrecision?: LocationPrecision | null;
    onLocationSelect: (payload: FacilityLocationPayload) => void;
    onClearPin?: () => void;
}

const DEFAULT_COORDS = { lat: 22.5726, lng: 88.3639 }; // Kolkata

export function OlaFacilityPicker({
    initialLatitude,
    initialLongitude,
    initialAddress,
    initialPrecision,
    onLocationSelect,
    onClearPin,
}: OlaFacilityPickerProps) {
    const apiKey = process.env.NEXT_PUBLIC_OLA_MAPS_API_KEY || "";

    const containerRef = useRef<HTMLDivElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<OlaMapInstance | null>(null);
    const markerRef = useRef<OlaMarkerInstance | null>(null);

    const hasInitialCoords =
        initialLatitude !== null &&
        initialLatitude !== undefined &&
        initialLongitude !== null &&
        initialLongitude !== undefined;

    const [query, setQuery] = useState(initialAddress || "");
    const [suggestions, setSuggestions] = useState<OlaPlacePrediction[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [isGeocoding, setIsGeocoding] = useState(false);
    const [mapError, setMapError] = useState<string | null>(null);
    const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
        hasInitialCoords ? { lat: Number(initialLatitude), lng: Number(initialLongitude) } : null,
    );
    const [statusText, setStatusText] = useState(
        initialAddress || "Search a facility address or drag the pin on the map",
    );
    const [precision, setPrecision] = useState<LocationPrecision | null>(initialPrecision ?? null);

    const onLocationSelectRef = useRef(onLocationSelect);
    useEffect(() => {
        onLocationSelectRef.current = onLocationSelect;
    }, [onLocationSelect]);

    const reverseGeocodeCoords = useCallback(
        async (lat: number, lng: number) => {
            setCoords({ lat, lng });
            setPrecision("manual");

            if (!apiKey) return;
            setIsGeocoding(true);
            try {
                const topResult = await fetchOlaReverseGeocode(lat, lng, apiKey);
                if (topResult) {
                    const payload = parseOlaAddressComponents(topResult, lat, lng, "manual");
                    setQuery(payload.formatted_address);
                    setStatusText(payload.formatted_address || `${lat.toFixed(6)}, ${lng.toFixed(6)}`);
                    onLocationSelectRef.current(payload);
                } else {
                    const fallbackPayload: FacilityLocationPayload = {
                        country: "India",
                        country_code: "IN",
                        state: null,
                        city: "",
                        address_line_1: "Pin Location",
                        address_line_2: null,
                        postal_code: null,
                        timezone: "Asia/Kolkata",
                        latitude: Number(lat.toFixed(6)),
                        longitude: Number(lng.toFixed(6)),
                        map_place_id: null,
                        formatted_address: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
                        location_precision: "manual",
                    };
                    setStatusText(fallbackPayload.formatted_address);
                    onLocationSelectRef.current(fallbackPayload);
                }
            } catch (err) {
                console.error("Ola Reverse Geocode error:", err);
                setMapError("Reverse geocoding failed. You can still enter address details manually below.");
            } finally {
                setIsGeocoding(false);
            }
        },
        [apiKey],
    );

    // Initialize Ola Maps instance
    useEffect(() => {
        if (!apiKey || !containerRef.current) return;
        let active = true;

        async function initMap() {
            try {
                const { OlaMaps } = await import("olamaps-web-sdk");
                if (!active || !containerRef.current) return;

                const startLat = hasInitialCoords ? Number(initialLatitude) : DEFAULT_COORDS.lat;
                const startLng = hasInitialCoords ? Number(initialLongitude) : DEFAULT_COORDS.lng;

                const olaMaps = new OlaMaps({ apiKey });
                const map = await olaMaps.init({
                    style: OLA_LIGHT_STYLE_URL,
                    container: containerRef.current,
                    center: [startLng, startLat],
                    zoom: hasInitialCoords ? 16 : 12,
                });

                if (!active) return;
                mapRef.current = map;

                map.on("load", () => {
                    if (!active) return;
                    const marker = olaMaps
                        .addMarker({ offset: [0, -15], anchor: "bottom", draggable: true })
                        .setLngLat([startLng, startLat])
                        .addTo(map);

                    markerRef.current = marker;

                    marker.on("dragend", () => {
                        const { lat, lng } = marker.getLngLat();
                        void reverseGeocodeCoords(lat, lng);
                    });

                    map.on("click", (e: { lngLat?: { lat: number; lng: number } }) => {
                        if (!e.lngLat) return;
                        const { lat, lng } = e.lngLat;
                        marker.setLngLat([lng, lat]);
                        void reverseGeocodeCoords(lat, lng);
                    });
                });
            } catch (err) {
                console.error("Ola Maps initialization error:", err);
                if (active) {
                    setMapError("Interactive map could not be loaded. Check your Ola Maps API key or domain whitelist.");
                }
            }
        }

        void initMap();
        return () => {
            active = false;
            try {
                mapRef.current?.remove?.();
            } catch {
                // Ignore cleanup error
            }
            mapRef.current = null;
            markerRef.current = null;
        };
    }, [apiKey, hasInitialCoords, initialLatitude, initialLongitude, reverseGeocodeCoords]);

    // Debounced autocomplete search
    useEffect(() => {
        if (!apiKey || query.trim().length < 3) {
            setSuggestions([]);
            return;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setIsSearching(true);
            try {
                const results = await fetchOlaAutocomplete(query.trim(), apiKey, controller.signal);
                setSuggestions(results);
            } catch (err) {
                if ((err as Error).name !== "AbortError") {
                    console.error("Ola Autocomplete error:", err);
                }
            } finally {
                setIsSearching(false);
            }
        }, 350);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [apiKey, query]);

    // Close suggestions on click outside
    useEffect(() => {
        const handleOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setSuggestions([]);
            }
        };
        document.addEventListener("mousedown", handleOutside);
        return () => document.removeEventListener("mousedown", handleOutside);
    }, []);

    const handleSelectSuggestion = async (prediction: OlaPlacePrediction) => {
        setSuggestions([]);
        setQuery(prediction.description);
        setMapError(null);

        if (!apiKey) return;
        setIsGeocoding(true);
        try {
            const detail = await fetchOlaPlaceDetails(prediction.place_id, apiKey);
            const lat = detail?.geometry?.location?.lat ?? prediction.geometry?.location?.lat;
            const lng = detail?.geometry?.location?.lng ?? prediction.geometry?.location?.lng;

            if (lat !== undefined && lng !== undefined) {
                setCoords({ lat, lng });
                setPrecision("rooftop");
                mapRef.current?.flyTo?.({ center: [lng, lat], zoom: 17 });
                markerRef.current?.setLngLat?.([lng, lat]);

                const payload = parseOlaAddressComponents(
                    detail || {
                        formatted_address: prediction.description,
                        place_id: prediction.place_id,
                    },
                    lat,
                    lng,
                    "rooftop",
                );
                setStatusText(payload.formatted_address);
                onLocationSelect(payload);
            }
        } catch (err) {
            console.error("Ola Place Details error:", err);
            setMapError("Could not fetch place details. Please drag the pin or fill address fields manually.");
        } finally {
            setIsGeocoding(false);
        }
    };

    const handleClear = () => {
        setCoords(null);
        setPrecision(null);
        setQuery("");
        setStatusText("Pin cleared — search or click the map to pin location");
        onClearPin?.();
    };

    if (!apiKey) {
        return (
            <div className="rounded-lg border border-outline-variant bg-surface-container-low p-4 flex items-start gap-3">
                <MaterialIcon name="map" size="md" className="text-on-surface-variant shrink-0 mt-0.5" />
                <div className="space-y-1">
                    <p className="font-sans text-body-md font-semibold text-on-surface">
                        Interactive Map Picker Unavailable
                    </p>
                    <p className="font-sans text-body-sm text-on-surface-variant">
                        Set <code className="font-mono text-xs bg-surface-container-high px-1.5 py-0.5 rounded">NEXT_PUBLIC_OLA_MAPS_API_KEY</code> in your environment to enable Ola Maps search and pin drop. You can enter all address and coordinate fields manually below.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-3" ref={dropdownRef}>
            {/* Search Input */}
            <div className="relative">
                <div className="relative flex items-center">
                    <MaterialIcon
                        name="search"
                        size="sm"
                        className="absolute left-3 text-on-surface-variant pointer-events-none"
                    />
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Escape") setSuggestions([]);
                        }}
                        placeholder="Search facility name, industrial estate, or street address..."
                        className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest pl-9 pr-9 py-2.5 font-sans text-body-md text-on-surface placeholder:text-on-surface-variant/50 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-colors"
                    />
                    {(isSearching || isGeocoding) && (
                        <div className="absolute right-3 h-4 w-4 animate-spin rounded-full border-2 border-secondary border-t-transparent" />
                    )}
                </div>

                {suggestions.length > 0 && (
                    <ul className="absolute left-0 right-0 top-full mt-1.5 z-30 max-h-60 overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest shadow-lg divide-y divide-outline-variant/40">
                        {suggestions.map((item) => (
                            <li key={item.place_id}>
                                <button
                                    type="button"
                                    onClick={() => handleSelectSuggestion(item)}
                                    className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left hover:bg-surface-container-low transition-colors cursor-pointer">
                                    <MaterialIcon
                                        name="location_on"
                                        size="sm"
                                        className="text-secondary mt-0.5 shrink-0"
                                    />
                                    <div className="min-w-0">
                                        <p className="font-sans text-body-sm font-medium text-on-surface truncate">
                                            {item.structured_formatting?.main_text || item.description}
                                        </p>
                                        {item.structured_formatting?.secondary_text && (
                                            <p className="font-sans text-xs text-on-surface-variant truncate">
                                                {item.structured_formatting.secondary_text}
                                            </p>
                                        )}
                                    </div>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {mapError && (
                <div className="rounded-lg border border-error/30 bg-error-container/20 px-3 py-2 text-xs text-on-error-container flex items-center gap-2">
                    <MaterialIcon name="warning" size="xs" />
                    <span>{mapError}</span>
                </div>
            )}

            {/* Map Canvas */}
            <div className="relative rounded-xl border border-outline-variant overflow-hidden bg-surface-container-low">
                <div ref={containerRef} className="h-[340px] w-full" />
                <div className="pointer-events-none absolute top-3 left-3 rounded-md border border-outline-variant bg-surface-container-lowest/95 px-2.5 py-1 text-[11px] font-sans font-medium text-on-surface-variant shadow-2xs backdrop-blur-xs">
                    Click map or drag pin for rooftop precision
                </div>
            </div>

            {/* Selected Location Status Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-outline-variant/70 bg-surface-container-low px-3.5 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                    <MaterialIcon
                        name={coords ? "my_location" : "location_searching"}
                        size="sm"
                        className={coords ? "text-secondary shrink-0" : "text-on-surface-variant shrink-0"}
                    />
                    <span className="font-sans text-body-sm text-on-surface truncate">{statusText}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    {coords && (
                        <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                            {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
                        </span>
                    )}
                    {precision && (
                        <Badge variant={precision === "rooftop" ? "positive" : "neutral"} size="sm">
                            {LOCATION_PRECISION_LABELS[precision]}
                        </Badge>
                    )}
                    {coords && onClearPin && (
                        <button
                            type="button"
                            onClick={handleClear}
                            className="inline-flex items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-2 py-1 font-sans text-xs font-medium text-on-surface-variant hover:text-error hover:border-error/40 transition-colors cursor-pointer">
                            <MaterialIcon name="close" size="xs" />
                            <span>Clear Pin</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
