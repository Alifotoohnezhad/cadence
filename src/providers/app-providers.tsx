"use client";

import type { ReactNode } from "react";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { NavigationProgress } from "@/components/layout/navigation-progress";

interface AppProvidersProps {
  children: ReactNode;
}

/**
 * Lean Root Client Providers:
 * Removed unused global `SessionProvider` (0 `useSession` consumers; avoided spurious
 * `/api/auth/session` fetch & route compile on public pages) and unused `QueryClientProvider`
 * (0 `useQuery` consumers; removed dead JS from shared First Load bundle).
 */
export function AppProviders({ children }: AppProvidersProps) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
      <NavigationProgress />
      {children}
      <Toaster richColors position="bottom-right" />
    </ThemeProvider>
  );
}
