"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
import { CadenceLogo } from "@/components/ui/cadence-logo";
import { GlassCard } from "@/components/ui/glass-card";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";

interface AuthShellProps {
  children: React.ReactNode;
}

export function AuthShell({ children }: AuthShellProps) {
  const t = useTranslations("auth");

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-6 lg:px-12">
      {/* Royal Amethyst Ambient Glass Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 end-0 h-[540px] w-[540px] rounded-full bg-amethyst-600/25 blur-[160px] dark:bg-amethyst-600/30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 start-0 h-[460px] w-[460px] rounded-full bg-amethyst-400/20 blur-[150px]"
      />

      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-12">
        {/* Left Brand Showcase (Desktop) */}
        <section className="hidden space-y-6 lg:col-span-6 lg:block">
          <Link href="/" className="group inline-flex">
            <CadenceLogo size={40} />
          </Link>

          <h1 className="text-4xl font-bold leading-tight tracking-tight text-foreground">
            {t("welcomeHeading")}
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-muted-foreground">
            {t("welcomeSub")}
          </p>

          <GlassCard className="max-w-lg space-y-2 border-amethyst-400/35 transition-transform duration-300 hover:-translate-y-0.5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-amethyst-400">
              <ShieldCheck className="h-4 w-4" />
              <span>{t("demoBadgeTitle")}</span>
            </div>
            <p className="text-sm font-medium text-foreground">{t("demoBadgeDesc")}</p>
          </GlassCard>
        </section>

        {/* Right Glass Auth Container */}
        <section className="mx-auto w-full max-w-[480px] lg:col-span-6">
          <GlassCard elevated className="space-y-6 p-6 sm:p-9">
            <div className="flex items-center justify-between gap-3">
              <Link href="/" className="group inline-flex lg:hidden">
                <CadenceLogo size={30} />
              </Link>
              <div className="ms-auto flex items-center gap-2">
                <LanguageSwitcher />
                <ThemeToggle />
              </div>
            </div>
            {children}
          </GlassCard>
        </section>
      </div>
    </div>
  );
}
