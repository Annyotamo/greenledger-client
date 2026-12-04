import { create } from "zustand";

interface AssistantUiState {
    isOpen: boolean;
    activeSessionId: string | null;
    sidebarOpen: boolean;
    sessionNotice: string | null;
    openDrawer: () => void;
    closeDrawer: () => void;
    toggleDrawer: () => void;
    setActiveSessionId: (sessionId: string | null) => void;
    startNewConversation: () => void;
    clearMissingSession: (notice: string) => void;
    clearSessionNotice: () => void;
    setSidebarOpen: (open: boolean) => void;
    toggleSidebar: () => void;
    reset: () => void;
}

export const useAssistantStore = create<AssistantUiState>((set) => ({
    isOpen: false,
    activeSessionId: null,
    sidebarOpen: true,
    sessionNotice: null,
    openDrawer: () => set({ isOpen: true }),
    closeDrawer: () => set({ isOpen: false }),
    toggleDrawer: () => set((state) => ({ isOpen: !state.isOpen })),
    setActiveSessionId: (sessionId) => set({ activeSessionId: sessionId, sessionNotice: null }),
    startNewConversation: () => set({ activeSessionId: null, sessionNotice: null }),
    clearMissingSession: (notice) => set({ activeSessionId: null, sessionNotice: notice }),
    clearSessionNotice: () => set({ sessionNotice: null }),
    setSidebarOpen: (open) => set({ sidebarOpen: open }),
    toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
    reset: () => set({ isOpen: false, activeSessionId: null, sessionNotice: null }),
}));
