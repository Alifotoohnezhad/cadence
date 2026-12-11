import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { LocaleCode } from "@/types/domain";

export interface UserProfileState {
  id: string | null;
  name: string;
  email: string;
  image: string | null;
  preferredLocale: LocaleCode;
  preferredTheme: "dark" | "light" | "system";
  emailNotificationsEnabled: boolean;
  hydrated: boolean;
}

const initialState: UserProfileState = {
  id: null,
  name: "",
  email: "",
  image: null,
  preferredLocale: "en",
  preferredTheme: "dark",
  emailNotificationsEnabled: true,
  hydrated: false,
};

export interface HydrateUserPayload {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  preferredLocale?: LocaleCode;
  preferredTheme?: "dark" | "light" | "system";
  emailNotificationsEnabled?: boolean;
}

export interface PatchUserProfilePayload {
  name?: string;
  image?: string | null;
  preferredLocale?: LocaleCode;
  preferredTheme?: "dark" | "light" | "system";
  emailNotificationsEnabled?: boolean;
}

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    hydrateUser(state, action: PayloadAction<HydrateUserPayload>) {
      state.id = action.payload.id;
      state.name = action.payload.name;
      state.email = action.payload.email;
      state.image = action.payload.image ?? null;
      if (action.payload.preferredLocale) {
        state.preferredLocale = action.payload.preferredLocale;
      }
      if (action.payload.preferredTheme) {
        state.preferredTheme = action.payload.preferredTheme;
      }
      if (action.payload.emailNotificationsEnabled !== undefined) {
        state.emailNotificationsEnabled = action.payload.emailNotificationsEnabled;
      }
      state.hydrated = true;
    },
    patchUserProfile(state, action: PayloadAction<PatchUserProfilePayload>) {
      if (action.payload.name !== undefined) state.name = action.payload.name;
      if (action.payload.image !== undefined) state.image = action.payload.image;
      if (action.payload.preferredLocale !== undefined) {
        state.preferredLocale = action.payload.preferredLocale;
      }
      if (action.payload.preferredTheme !== undefined) {
        state.preferredTheme = action.payload.preferredTheme;
      }
      if (action.payload.emailNotificationsEnabled !== undefined) {
        state.emailNotificationsEnabled = action.payload.emailNotificationsEnabled;
      }
    },
    clearUser() {
      return initialState;
    },
  },
});

export const { hydrateUser, patchUserProfile, clearUser } = userSlice.actions;
export const userReducer = userSlice.reducer;
