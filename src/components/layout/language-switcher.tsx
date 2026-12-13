"use client";

import { Globe } from "lucide-react";
import { useReactiveLocale } from "@/providers/locale-provider";
import { cn } from "@/lib/utils";
import type { LocaleCode } from "@/types/domain";

interface LanguageSwitcherProps {
  className?: string;
  compactOnMobile?: boolean;
}

/**
 * Instant, zero-reload EN/FA language switcher backed by ReactiveLocaleProvider.
 * Updates DOM direction (`rtl`/`ltr`), font family, cookie, and client messages in < 16ms
 * while persisting the preference to MongoDB in the background.
 */
export function LanguageSwitcher({
  className,
  compactOnMobile = false,
}: LanguageSwitcherProps) {
  const { locale, isSwitching, setLocale } = useReactiveLocale();

  const toggleLocale = () => {
    const nextLocale: LocaleCode = locale === "en" ? "fa" : "en";
    void setLocale(nextLocale);
  };

  return (
    <button
      type="button"
      onClick={toggleLocale}
      disabled={isSwitching}
      aria-label="Switch interface language between English and Persian"
      dir="ltr"
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[10px] border border-amethyst-200/80 bg-white/85 px-2.5 text-xs font-semibold text-foreground backdrop-blur-md transition-colors duration-150 hover:border-amethyst-400/70 hover:shadow-sm disabled:opacity-60 dark:border-amethyst-400/35 dark:bg-amethyst-800/75 sm:px-3",
        className
      )}
    >
      <Globe className="h-3.5 w-3.5 shrink-0 text-amethyst-400" />
      {compactOnMobile ? (
        <>
          <span className="sm:hidden">
            {locale === "en" ? <span className="font-fa text-[12px]">فا</span> : "EN"}
          </span>
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            <span className={cn(locale === "en" ? "text-foreground" : "text-muted-foreground/70")}>
              EN
            </span>
            <span className="text-amethyst-400/45">|</span>
            <span
              className={cn(
                "font-fa text-[13px]",
                locale === "fa" ? "text-foreground" : "text-muted-foreground/70"
              )}
            >
              فا
            </span>
          </span>
        </>
      ) : (
        <>
          <span className={cn(locale === "en" ? "text-foreground" : "text-muted-foreground/70")}>
            EN
          </span>
          <span className="text-amethyst-400/45">|</span>
          <span
            className={cn(
              "font-fa text-[13px]",
              locale === "fa" ? "text-foreground" : "text-muted-foreground/70"
            )}
          >
            فا
          </span>
        </>
      )}
    </button>
  );
}
