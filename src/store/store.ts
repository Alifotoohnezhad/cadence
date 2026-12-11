import { configureStore } from "@reduxjs/toolkit";
import { cadenceApi } from "@/store/api/cadence.api";
import { uiReducer } from "@/store/slices/ui.slice";
import { userReducer } from "@/store/slices/user.slice";
import { workspaceReducer } from "@/store/slices/workspace.slice";

/**
 * Per-request / per-client Redux store factory (Next.js App Router safe).
 * Never export a singleton store at module scope to prevent cross-request
 * user state leakage during SSR.
 */
export function makeStore() {
  return configureStore({
    reducer: {
      user: userReducer,
      workspace: workspaceReducer,
      ui: uiReducer,
      [cadenceApi.reducerPath]: cadenceApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: true,
      }).concat(cadenceApi.middleware),
    devTools: process.env.NODE_ENV !== "production",
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
