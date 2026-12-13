"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import type { LocaleCode } from "@/types/domain";

const LOCALE_COOKIE_NAME = "CADENCE_LOCALE";

// Module-level cache so each locale dictionary is dynamically fetched at most once
const messagesCache = new Map<LocaleCode, AbstractIntlMessages>();

async function loadLocaleMessages(locale: LocaleCode): Promise<AbstractIntlMessages> {
  const cached = messagesCache.get(locale);
  if (cached) return cached;

  const mod =
    locale === "fa"
      ? await import("../../messages/fa.json")
      : await import("../../messages/en.json");

  const msgs = (mod.default ?? mod) as AbstractIntlMessages;
  messagesCache.set(locale, msgs);
  return msgs;
}

function resolveDocumentTitle(pathname: string, msgs: AbstractIntlMessages): string | null {
  const meta = msgs.meta as Record<string, string> | undefined;
  if (!meta) return null;

  if (pathname === "/") return meta.landingTitle ?? meta.defaultTitle ?? null;
  if (pathname === "/architecture") return meta.architectureTitle ? `${meta.architectureTitle} | Cadence` : null;
  if (pathname.startsWith("/login")) return meta.login ? `${meta.login} | Cadence` : null;
  if (pathname.startsWith("/register")) return meta.register ? `${meta.register} | Cadence` : null;
  if (pathname.startsWith("/forgot-password") || pathname.startsWith("/reset-password")) {
    return meta.forgotPassword ? `${meta.forgotPassword} | Cadence` : null;
  }
  if (pathname.startsWith("/onboarding")) return meta.onboarding ? `${meta.onboarding} | Cadence` : null;
  if (pathname.startsWith("/invite/")) return meta.invite ? `${meta.invite} | Cadence` : null;

  const appMatch = pathname.match(/^\/app\/[^/]+(?:\/([^/]+))?/);
  if (appMatch) {
    const seg = appMatch[1];
    const segMap: Record<string, string> = {
      projects: "projects",
      tasks: "tasks",
      approvals: "approvals",
      calendar: "calendar",
      analytics: "analytics",
      inbox: "inbox",
      members: "members",
      "audit-logs": "auditLogs",
      settings: "settings",
    };
    const key = seg ? (segMap[seg] ?? "dashboard") : "dashboard";
    const label = meta[key];
    return label ? `${label} | Cadence` : null;
  }

  return null;
}

interface LocaleContextValue {
  locale: LocaleCode;
  isSwitching: boolean;
  setLocale: (nextLocale: LocaleCode) => Promise<void>;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

interface ReactiveLocaleProviderProps {
  initialLocale: LocaleCode;
  initialMessages: AbstractIntlMessages;
  children: ReactNode;
}

/**
 * Truly instantaneous, zero-reload, zero-mixed-language reactive locale provider:
 * - Pre-warms the alternate dictionary immediately after mount so toggling is synchronous (< 16ms).
 * - Updates `NextIntlClientProvider`, `html[lang]`, `html[dir]`, `body` font class, `document.title`,
 *   and `CADENCE_LOCALE` cookie in one single atomic frame with ZERO blocking `router.refresh()`.
 * - Persists user preference to `/api/locale` asynchronously in the background.
 */
export function ReactiveLocaleProvider({
  initialLocale,
  initialMessages,
  children,
}: ReactiveLocaleProviderProps) {
  const pathname = usePathname();

  if (!messagesCache.has(initialLocale)) {
    messagesCache.set(initialLocale, initialMessages);
  }

  const [locale, setLocaleState] = useState<LocaleCode>(initialLocale);
  const [messages, setMessages] = useState<AbstractIntlMessages>(initialMessages);
  const [isSwitching, setIsSwitching] = useState(false);
  const lastInitialLocaleRef = useRef<LocaleCode>(initialLocale);

  // Sync only if the server actually delivered a different initialLocale (e.g. fresh reload/login)
  useEffect(() => {
    messagesCache.set(initialLocale, initialMessages);
    if (lastInitialLocaleRef.current !== initialLocale) {
      lastInitialLocaleRef.current = initialLocale;
      setLocaleState(initialLocale);
      setMessages(initialMessages);
    }
  }, [initialLocale, initialMessages]);

  // Pre-warm the alternate language bundle right after hydration so first click is instant (< 16ms)
  useEffect(() => {
    const alt: LocaleCode = locale === "en" ? "fa" : "en";
    if (messagesCache.has(alt)) return;
    const timer = window.setTimeout(() => {
      void loadLocaleMessages(alt).catch(() => null);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [locale]);

  const setLocale = useCallback(
    async (nextLocale: LocaleCode) => {
      if (nextLocale === locale) return;
      setIsSwitching(true);

      try {
        const nextMessages = await loadLocaleMessages(nextLocale);

        // 1. Atomic DOM, cookie & tab title update (< 1 frame!)
        const nextDir = nextLocale === "fa" ? "rtl" : "ltr";
        document.documentElement.lang = nextLocale;
        document.documentElement.dir = nextDir;
        document.body.classList.remove("font-fa", "font-sans");
        document.body.classList.add(nextLocale === "fa" ? "font-fa" : "font-sans");
        document.cookie = `${LOCALE_COOKIE_NAME}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;

        const nextTitle = resolveDocumentTitle(pathname, nextMessages);
        if (nextTitle) {
          document.title = nextTitle;
        }

        // 2. Single atomic React state update — every visible component translates simultaneously!
        setLocaleState(nextLocale);
        setMessages(nextMessages);

        // 3. Fire-and-forget DB persistence (never blocks UI or triggers slow Atlas RSC reload!)
        void fetch("/api/locale", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ locale: nextLocale }),
          keepalive: true,
        }).catch(() => null);
      } finally {
        setIsSwitching(false);
      }
    },
    [locale, pathname]
  );

  const contextValue = useMemo<LocaleContextValue>(
    () => ({ locale, isSwitching, setLocale }),
    [locale, isSwitching, setLocale]
  );

  return (
    <LocaleContext.Provider value={contextValue}>
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
        {children}
      </NextIntlClientProvider>
    </LocaleContext.Provider>
  );
}

export function useReactiveLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useReactiveLocale must be used inside ReactiveLocaleProvider");
  }
  return ctx;
}
