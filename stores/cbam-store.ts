import { create } from "zustand";

export interface CBAMBannerState {
    type: "success" | "error";
    message: string;
}

interface CBAMStoreState {
    viewedInstallationId: string | null;
    banner: CBAMBannerState | null;
    setViewedInstallationId: (id: string | null) => void;
    showBanner: (type: "success" | "error", message: string, durationMs?: number) => void;
    clearBanner: () => void;
}

let bannerTimer: ReturnType<typeof setTimeout> | null = null;

export const useCbamStore = create<CBAMStoreState>((set) => ({
    viewedInstallationId: null,
    banner: null,
    setViewedInstallationId: (id) => set({ viewedInstallationId: id }),
    showBanner: (type, message, durationMs = 5000) => {
        if (bannerTimer) {
            clearTimeout(bannerTimer);
            bannerTimer = null;
        }
        set({ banner: { type, message } });
        if (durationMs > 0) {
            bannerTimer = setTimeout(() => {
                bannerTimer = null;
                set({ banner: null });
            }, durationMs);
        }
    },
    clearBanner: () => {
        if (bannerTimer) {
            clearTimeout(bannerTimer);
            bannerTimer = null;
        }
        set({ banner: null });
    },
}));
