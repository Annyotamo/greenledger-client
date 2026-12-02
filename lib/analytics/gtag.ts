export const GA_MEASUREMENT_ID = (
    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? ""
).trim();

export type GaEventParams = Record<string, string | number | boolean | undefined>;

type GtagCommand = "js" | "config" | "event" | "consent" | "set";
type GtagFunction = (command: GtagCommand, ...args: unknown[]) => void;

declare global {
    interface Window {
        dataLayer?: unknown[];
        gtag?: GtagFunction;
    }
}

const initializedMeasurementIds = new Set<string>();

function getDisableKey(measurementId: string): string {
    return `ga-disable-${measurementId}`;
}

function getWindowRecord(): Record<string, unknown> {
    return window as unknown as Record<string, unknown>;
}

export function isGaConfigured(measurementId: string = GA_MEASUREMENT_ID): boolean {
    return measurementId.length > 0;
}

export function isGaDisabled(measurementId: string = GA_MEASUREMENT_ID): boolean {
    if (typeof window === "undefined" || !measurementId) return true;
    return Boolean(getWindowRecord()[getDisableKey(measurementId)]);
}

export function setGaDisabled(disabled: boolean, measurementId: string = GA_MEASUREMENT_ID): void {
    if (typeof window === "undefined" || !measurementId) return;
    getWindowRecord()[getDisableKey(measurementId)] = disabled;
}

/**
 * Ensures the global `dataLayer` and `gtag` stub exist and configures the given
 * GA4 Measurement ID exactly once per page lifecycle.
 */
export function initGa(measurementId: string = GA_MEASUREMENT_ID): void {
    if (typeof window === "undefined" || !measurementId) return;

    setGaDisabled(false, measurementId);

    if (!Array.isArray(window.dataLayer)) {
        window.dataLayer = [];
    }

    if (typeof window.gtag !== "function") {
        // gtag.js requires IArguments objects rather than rest-parameter arrays in dataLayer.
        window.gtag = function gtag() {
            // eslint-disable-next-line prefer-rest-params
            window.dataLayer?.push(arguments);
        } as unknown as GtagFunction;
    }

    if (!initializedMeasurementIds.has(measurementId)) {
        initializedMeasurementIds.add(measurementId);
        window.gtag("consent", "default", {
            analytics_storage: "granted",
        });
        window.gtag("js", new Date());
        // Disable automatic initial page_view so RouteTracker controls SPA page views without double counting.
        window.gtag("config", measurementId, {
            send_page_view: false,
        });
    } else {
        updateGaConsent(true, measurementId);
    }
}

export function updateGaConsent(granted: boolean, measurementId: string = GA_MEASUREMENT_ID): void {
    if (typeof window === "undefined" || !measurementId) return;

    setGaDisabled(!granted, measurementId);

    if (typeof window.gtag === "function") {
        window.gtag("consent", "update", {
            analytics_storage: granted ? "granted" : "denied",
        });
    }
}

export function trackPageView(path: string, title?: string, measurementId: string = GA_MEASUREMENT_ID): void {
    if (typeof window === "undefined" || !measurementId) return;
    if (isGaDisabled(measurementId) || typeof window.gtag !== "function") return;

    const params: Record<string, string> = {
        page_path: path,
        page_location: window.location.href,
    };

    const resolvedTitle = title ?? document.title;
    if (resolvedTitle) {
        params.page_title = resolvedTitle;
    }

    window.gtag("event", "page_view", params);
}

export function trackEvent(
    eventName: string,
    params?: GaEventParams,
    measurementId: string = GA_MEASUREMENT_ID,
): void {
    if (typeof window === "undefined" || !measurementId || !eventName) return;
    if (isGaDisabled(measurementId) || typeof window.gtag !== "function") return;

    if (!params) {
        window.gtag("event", eventName);
        return;
    }

    const cleanParams = Object.fromEntries(
        Object.entries(params).filter(([, value]) => value !== undefined),
    );
    window.gtag("event", eventName, cleanParams);
}
