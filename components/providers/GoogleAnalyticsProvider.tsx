"use client";

import { Suspense, useEffect, useRef } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import {
    GA_MEASUREMENT_ID,
    initGa,
    isGaConfigured,
    trackPageView,
    updateGaConsent,
} from "@/lib/analytics/gtag";
import { useCookieConsentStore } from "@/stores/cookie-consent-store";

function GoogleAnalyticsRouteTracker({ enabled }: { enabled: boolean }) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const lastTrackedUrlRef = useRef<string | null>(null);

    const search = searchParams.toString();
    const url = search ? `${pathname}?${search}` : pathname;

    useEffect(() => {
        if (!enabled || !isGaConfigured()) {
            lastTrackedUrlRef.current = null;
            return;
        }

        if (lastTrackedUrlRef.current === url) {
            return;
        }

        initGa(GA_MEASUREMENT_ID);

        // Defer one animation frame so Next.js reconciles document.title on route transitions,
        // and React StrictMode cleanup cancels duplicate initial invocations.
        const frameId = window.requestAnimationFrame(() => {
            lastTrackedUrlRef.current = url;
            trackPageView(url);
        });

        return () => {
            window.cancelAnimationFrame(frameId);
        };
    }, [enabled, url]);

    return null;
}

export function GoogleAnalyticsProvider() {
    const gaConsent = useCookieConsentStore((s) => s.preferences.ga);
    const configured = isGaConfigured();

    useEffect(() => {
        if (!configured) return;

        if (gaConsent) {
            initGa(GA_MEASUREMENT_ID);
        } else {
            updateGaConsent(false, GA_MEASUREMENT_ID);
        }
    }, [configured, gaConsent]);

    if (!configured) {
        return null;
    }

    return (
        <>
            {gaConsent && (
                <Script
                    id="google-analytics-gtag"
                    src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`}
                    strategy="afterInteractive"
                />
            )}
            <Suspense fallback={null}>
                <GoogleAnalyticsRouteTracker enabled={gaConsent} />
            </Suspense>
        </>
    );
}
