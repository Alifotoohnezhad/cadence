"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, Cpu, Database, Layers, Lock, ShieldCheck, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CadenceLogo } from "@/components/ui/cadence-logo";
import { GlassCard } from "@/components/ui/glass-card";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export function ArchitectureContent() {
  const t = useTranslations("architecture");

  const pillars = [
    { icon: Zap, title: t("p1Title"), body: t("p1Body") },
    { icon: Lock, title: t("p2Title"), body: t("p2Body") },
    { icon: ShieldCheck, title: t("p3Title"), body: t("p3Body") },
    { icon: Database, title: t("p4Title"), body: t("p4Body") },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/">
          <CadenceLogo size={34} />
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitcher compactOnMobile />
          <ThemeToggle />
          <Button variant="glass" size="sm" asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              <span>{t("backHome")}</span>
            </Link>
          </Button>
        </div>
      </header>

      <section className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Badge variant="amethyst">
            <Cpu className="h-3.5 w-3.5" />
            <span>{t("badgeSsg")}</span>
          </Badge>
          <Badge variant="info">
            <Layers className="h-3.5 w-3.5" />
            <span>{t("badgeStack")}</span>
          </Badge>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          {t("title")}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {t("subtitle")}
        </p>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        {pillars.map((item) => {
          const Icon = item.icon;
          return (
            <GlassCard key={item.title} elevated className="space-y-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amethyst-600/20 text-amethyst-400">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="text-base font-bold text-foreground">{item.title}</h2>
              <p className="text-xs leading-relaxed text-muted-foreground">{item.body}</p>
            </GlassCard>
          );
        })}
      </section>
    </div>
  );
}
