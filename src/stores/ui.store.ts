import { create } from "zustand";

interface UIState {
  isSidebarCollapsed: boolean;
  isMobileDrawerOpen: boolean;
  isCommandMenuOpen: boolean;
  toggleSidebar: () => void;
  setMobileDrawerOpen: (open: boolean) => void;
  setCommandMenuOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  isSidebarCollapsed: false,
  isMobileDrawerOpen: false,
  isCommandMenuOpen: false,
  toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
  setMobileDrawerOpen: (open) => set({ isMobileDrawerOpen: open }),
  setCommandMenuOpen: (open) => set({ isCommandMenuOpen: open }),
}));
