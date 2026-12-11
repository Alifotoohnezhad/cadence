import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type PaletteId = "royal-amethyst" | "nordic-slate" | "emerald-sage" | "obsidian-teal";

export interface UiState {
  isSidebarCollapsed: boolean;
  isMobileDrawerOpen: boolean;
  isCommandMenuOpen: boolean;
  activePalette: PaletteId;
}

const initialState: UiState = {
  isSidebarCollapsed: false,
  isMobileDrawerOpen: false,
  isCommandMenuOpen: false,
  activePalette: "royal-amethyst",
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    toggleSidebar(state) {
      state.isSidebarCollapsed = !state.isSidebarCollapsed;
    },
    setSidebarCollapsed(state, action: PayloadAction<boolean>) {
      state.isSidebarCollapsed = action.payload;
    },
    setMobileDrawerOpen(state, action: PayloadAction<boolean>) {
      state.isMobileDrawerOpen = action.payload;
    },
    setCommandMenuOpen(state, action: PayloadAction<boolean>) {
      state.isCommandMenuOpen = action.payload;
    },
    setActivePalette(state, action: PayloadAction<PaletteId>) {
      state.activePalette = action.payload;
    },
  },
});

export const {
  toggleSidebar,
  setSidebarCollapsed,
  setMobileDrawerOpen,
  setCommandMenuOpen,
  setActivePalette,
} = uiSlice.actions;

export const uiReducer = uiSlice.reducer;
