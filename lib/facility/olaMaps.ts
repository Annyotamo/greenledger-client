import type { LocationPrecision } from "./types";

export interface OlaMapInstance {
    on: (event: string, cb: (e: { lngLat?: { lat: number; lng: number } }) => void) => void;
    flyTo?: (options: { center: [number, number]; zoom: number }) => void;
    remove?: () => void;
}

export interface OlaMarkerInstance {
    setLngLat: (coords: [number, number]) => OlaMarkerInstance;
    addTo: (map: OlaMapInstance) => OlaMarkerInstance;
    on: (event: string, cb: () => void) => void;
    getLngLat: () => { lat: number; lng: number };
    getElement?: () => HTMLElement | null;
}

export const OLA_LIGHT_STYLE_URL =
    "https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json";

export interface OlaAddressComponent {
    long_name?: string;
    short_name?: string;
    types?: string[];
}

export interface OlaGeometryLocation {
    lat: number;
    lng: number;
}

export interface OlaPlacePrediction {
    place_id: string;
    description: string;
    structured_formatting?: {
        main_text?: string;
        secondary_text?: string;
    };
    geometry?: {
        location?: OlaGeometryLocation;
    };
}

export interface OlaGeocodeResult {
    place_id?: string;
    formatted_address?: string;
    address_components?: OlaAddressComponent[];
    geometry?: {
        location?: OlaGeometryLocation;
    };
}

export interface FacilityLocationPayload {
    country: string;
    country_code: string | null;
    state: string | null;
    city: string;
    address_line_1: string;
    address_line_2: string | null;
    postal_code: string | null;
    timezone: string;
    latitude: number;
    longitude: number;
    map_place_id: string | null;
    formatted_address: string;
    location_precision: LocationPrecision;
}

function getAddressComponent(
    components: OlaAddressComponent[],
    types: string[],
    useShort = false,
): string | null {
    const found = components.find((c) => c.types?.some((t) => types.includes(t)));
    if (!found) return null;
    return (useShort ? found.short_name : found.long_name) ?? null;
}

/**
 * Maps Ola Maps Place Details / Reverse Geocode results into the Facility API schema.
 */
export function parseOlaAddressComponents(
    result: OlaGeocodeResult,
    lat: number,
    lng: number,
    precision: LocationPrecision,
): FacilityLocationPayload {
    const components = result.address_components ?? [];

    const streetNumber = getAddressComponent(components, ["street_number"]);
    const route = getAddressComponent(components, ["route", "road"]);
    const sublocality = getAddressComponent(components, [
        "sublocality_level_1",
        "sublocality",
        "neighborhood",
    ]);

    const city =
        getAddressComponent(components, ["locality", "administrative_area_level_2"]) || "";
    const state = getAddressComponent(components, ["administrative_area_level_1"]);
    const postalCode = getAddressComponent(components, ["postal_code"]);
    const country = getAddressComponent(components, ["country"]) || "India";
    const rawCountryCode = getAddressComponent(components, ["country"], true);
    const countryCode = rawCountryCode ? rawCountryCode.toUpperCase().slice(0, 2) : "IN";
    const formattedAddress = result.formatted_address || "";

    const builtLine1 = [streetNumber, route, sublocality].filter(Boolean).join(", ");
    const addressLine1 =
        builtLine1 || formattedAddress.split(",")[0]?.trim() || "Pin Location";

    return {
        country,
        country_code: countryCode,
        state,
        city,
        address_line_1: addressLine1,
        address_line_2: sublocality && builtLine1 !== sublocality ? sublocality : null,
        postal_code: postalCode,
        timezone: countryCode === "IN" ? "Asia/Kolkata" : "UTC",
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6)),
        map_place_id: result.place_id ?? null,
        formatted_address: formattedAddress,
        location_precision: precision,
    };
}

function createOlaHeaders(): HeadersInit {
    const requestId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return { "X-Request-Id": requestId };
}

export async function fetchOlaAutocomplete(
    query: string,
    apiKey: string,
    signal?: AbortSignal,
): Promise<OlaPlacePrediction[]> {
    const url = `https://api.olamaps.io/places/v1/autocomplete?input=${encodeURIComponent(
        query,
    )}&api_key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, { headers: createOlaHeaders(), signal });
    if (!res.ok) throw new Error(`Ola Autocomplete failed (${res.status})`);
    const data = (await res.json()) as { predictions?: OlaPlacePrediction[] };
    return Array.isArray(data.predictions) ? data.predictions : [];
}

export async function fetchOlaPlaceDetails(
    placeId: string,
    apiKey: string,
    signal?: AbortSignal,
): Promise<OlaGeocodeResult | null> {
    const url = `https://api.olamaps.io/places/v1/details?place_id=${encodeURIComponent(
        placeId,
    )}&api_key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, { headers: createOlaHeaders(), signal });
    if (!res.ok) throw new Error(`Ola Place Details failed (${res.status})`);
    const data = (await res.json()) as { result?: OlaGeocodeResult };
    return data.result ?? null;
}

export async function fetchOlaReverseGeocode(
    lat: number,
    lng: number,
    apiKey: string,
    signal?: AbortSignal,
): Promise<OlaGeocodeResult | null> {
    const url = `https://api.olamaps.io/places/v1/reverse-geocode?latlng=${lat},${lng}&api_key=${encodeURIComponent(
        apiKey,
    )}`;

    const res = await fetch(url, { headers: createOlaHeaders(), signal });
    if (!res.ok) throw new Error(`Ola Reverse Geocode failed (${res.status})`);
    const data = (await res.json()) as { results?: OlaGeocodeResult[] };
    return data.results?.[0] ?? null;
}
