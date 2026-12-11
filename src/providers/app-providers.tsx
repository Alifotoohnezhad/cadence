"use client";

import type { ReactNode } from "react";
import { useLocale } from "next-intl";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { StoreProvider } from "@/store/provider";

interface AppProvidersProps {
  children: ReactNode;
}

/**
 * Root Client Providers:
 * - StoreProvider: App Router-safe per-client Redux Toolkit + RTK Query store
 * - ThemeProvider: Dark / Light mode persistence
 * - NavigationProgress: Lightweight route transition indicator
 * - Toaster: RTL/LTR-aware centralized Sonner notification host
 */
export function AppProviders({ children }: AppProvidersProps) {
  const locale = useLocale();
  const isRtl = locale === "fa";

  return (
    <StoreProvider>
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
        <NavigationProgress />
        {children}
        <Toaster
          richColors
          closeButton
          dir={isRtl ? "rtl" : "ltr"}
          position={isRtl ? "bottom-left" : "bottom-right"}
          toastOptions={{
            duration: 4200,
          }}
        />
      </ThemeProvider>
    </StoreProvider>
  );
}
