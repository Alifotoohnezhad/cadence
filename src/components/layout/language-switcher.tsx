"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LocaleCode } from "@/types/domain";

interface LanguageSwitcherProps {
  className?: string;
}

export function LanguageSwitcher({ className }: LanguageSwitcherProps) {
  const router = useRouter();
  const locale = useLocale() as LocaleCode;
  const [isPending, startTransition] = useTransition();

  const toggleLocale = () => {
    const nextLocale: LocaleCode = locale === "en" ? "fa" : "en";
    startTransition(async () => {
      await fetch("/api/locale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: nextLocale }),
      });
      router.refresh();
    });
  };

  return (
    <button
      type="button"
      onClick={toggleLocale}
      disabled={isPending}
      aria-label="Switch interface language between English and Persian"
      dir="ltr"
      className={cn(
        "inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-amethyst-200/80 bg-white/85 px-3 text-xs font-semibold text-foreground backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-amethyst-400/70 hover:shadow-sm disabled:opacity-60 dark:border-amethyst-400/35 dark:bg-amethyst-800/75",
        className
      )}
    >
      <Globe className="h-3.5 w-3.5 shrink-0 text-amethyst-400" />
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
    </button>
  );
}
