"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Command,
  Github,
  Kanban,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CadenceLogo } from "@/components/ui/cadence-logo";
import { GlassCard } from "@/components/ui/glass-card";
import { DemoLoginButton } from "@/features/auth/components/demo-login-button";
import { LandingNavbar } from "@/features/marketing/components/landing-navbar";

interface LandingContentProps {
  isAuthenticated: boolean;
  currentYear: number;
}

/**
 * Reactive bilingual landing page content so switching EN <-> FA flips
 * every hero, preview, feature, and footer string instantaneously (< 16ms).
 */
export function LandingContent({ isAuthenticated, currentYear }: LandingContentProps) {
  const t = useTranslations("landing");
  const tNav = useTranslations("nav");
  const tPriority = useTranslations("priorities");
  const tStatus = useTranslations("statuses");
  const tKanban = useTranslations("kanban");

  const featureItems = [
    {
      id: "security",
      icon: Building2,
      title: t("features.f1Title"),
      desc: t("features.f1Desc"),
      accent: "text-amethyst-400 bg-amethyst-600/20 border-amethyst-400/30",
    },
    {
      id: "kanban-feature",
      icon: Kanban,
      title: t("features.f2Title"),
      desc: t("features.f2Desc"),
      accent: "text-blue-400 bg-blue-500/15 border-blue-400/30",
    },
    {
      id: "analytics",
      icon: BarChart3,
      title: t("features.f3Title"),
      desc: t("features.f3Desc"),
      accent: "text-emerald-400 bg-emerald-500/15 border-emerald-400/30",
    },
    {
      id: "calendar-feature",
      icon: CalendarDays,
      title: t("features.f4Title"),
      desc: t("features.f4Desc"),
      accent: "text-amber-400 bg-amber-500/15 border-amber-400/30",
    },
    {
      id: "command-feature",
      icon: Command,
      title: t("features.f5Title"),
      desc: t("features.f5Desc"),
      accent: "text-pink-400 bg-pink-500/15 border-pink-400/30",
    },
    {
      id: "inbox-feature",
      icon: Bell,
      title: t("features.f6Title"),
      desc: t("features.f6Desc"),
      accent: "text-cyan-400 bg-cyan-500/15 border-cyan-400/30",
    },
  ];

  const kanbanPreviewColumns = [
    {
      key: "todo",
      label: t("preview.todoCol"),
      dotClass: "bg-amethyst-400",
      headerClass: "text-amethyst-600 dark:text-amethyst-200",
      cardTitle: t("preview.todoTitle"),
      cardMeta: t("preview.todoMeta"),
      progress: 50,
      badgeText: tPriority("high"),
      badgeVariant: "warning" as const,
      icon: Clock,
    },
    {
      key: "in_progress",
      label: t("preview.progressCol"),
      dotClass: "bg-blue-400",
      headerClass: "text-blue-600 dark:text-blue-300",
      cardTitle: t("preview.progressTitle"),
      cardMeta: t("preview.progressMeta"),
      progress: 80,
      badgeText: tPriority("urgent"),
      badgeVariant: "danger" as const,
      icon: ShieldCheck,
    },
    {
      key: "done",
      label: t("preview.doneCol"),
      dotClass: "bg-emerald-400",
      headerClass: "text-emerald-600 dark:text-emerald-300",
      cardTitle: t("preview.doneTitle"),
      cardMeta: t("preview.doneMeta"),
      progress: 100,
      badgeText: tStatus("done"),
      badgeVariant: "success" as const,
      icon: CheckCircle2,
    },
  ];

  return (
    <>
      <LandingNavbar isAuthenticated={isAuthenticated} />

      <main className="mx-auto mt-16 max-w-7xl space-y-24 px-4 sm:mt-20 sm:px-6 lg:px-8">
        {/* Hero Section */}
        <section className="animate-fade-up mx-auto flex max-w-4xl flex-col items-center text-center">
          <Badge variant="amethyst" className="min-h-[32px] px-4 py-1 text-xs shadow-amethyst-glow">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>{t("badge")}</span>
          </Badge>

          <h1 className="mt-6 text-balance text-4xl font-extrabold leading-[1.2] tracking-tight text-foreground sm:text-5xl lg:text-[56px] rtl:leading-[1.35]">
            {t("heroTitle")}
          </h1>

          <p className="mt-6 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
            {t("heroSubtitle")}
          </p>

          <div className="mt-9 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-4">
            <DemoLoginButton
              label={t("primaryCta")}
              size="lg"
              className="w-full sm:w-auto sm:min-w-[230px]"
            />
            <Button
              variant="glass"
              size="lg"
              className="w-full sm:w-auto sm:min-w-[230px]"
              asChild
            >
              <a
                href="https://github.com/Alifotoohnezhad/cadence"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Github className="h-4 w-4 shrink-0" />
                <span>{t("secondaryCta")}</span>
              </a>
            </Button>
          </div>
        </section>

        {/* Interactive Frosted Glass Mini Kanban Board Preview */}
        <section id="kanban" className="scroll-mt-28">
          <GlassCard
            elevated
            className="relative overflow-hidden border-amethyst-400/35 p-5 sm:p-7"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amethyst-400/70 to-transparent" />

            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-amethyst-400/20 pb-4">
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-full bg-red-400/85" />
                <span className="h-3 w-3 shrink-0 rounded-full bg-amber-400/85" />
                <span className="h-3 w-3 shrink-0 rounded-full bg-emerald-400/85" />
                <span
                  className="ms-2 truncate font-mono text-xs font-medium text-muted-foreground"
                  dir="ltr"
                >
                  cadence.app/app/design-team/kanban
                </span>
              </div>
              <Badge variant="amethyst" className="text-[11px]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>{tKanban("gateOn")}</span>
              </Badge>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {kanbanPreviewColumns.map((col) => {
                const StatusIcon = col.icon;
                return (
                  <div
                    key={col.key}
                    className="flex h-full flex-col rounded-xl border border-amethyst-300/30 bg-white/55 p-4 backdrop-blur-md transition-colors duration-300 hover:border-amethyst-400/50 dark:border-amethyst-400/20 dark:bg-amethyst-900/55 sm:p-5"
                  >
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${col.dotClass}`} />
                        <span className={`text-xs font-bold tracking-wide ${col.headerClass}`}>
                          {col.label}
                        </span>
                      </div>
                      <Badge variant={col.badgeVariant} className="text-[11px]">
                        <StatusIcon className="h-3 w-3 shrink-0" />
                        <span>{col.badgeText}</span>
                      </Badge>
                    </div>

                    <div className="group flex flex-1 flex-col justify-between rounded-xl border border-amethyst-300/40 bg-white/85 p-4 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:border-amethyst-400/70 hover:shadow-amethyst-glow dark:border-amethyst-400/25 dark:bg-amethyst-800/80">
                      <div>
                        <p className="text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-amethyst-600 dark:group-hover:text-amethyst-200">
                          {col.cardTitle}
                        </p>
                        <p className="mt-2 text-xs text-muted-foreground">{col.cardMeta}</p>
                      </div>

                      <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-amethyst-200/60 dark:bg-amethyst-950/70">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amethyst-600 to-amethyst-400 transition-all duration-500"
                          style={{ width: `${col.progress}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        </section>

        {/* 6-Card Production Features Grid */}
        <section id="features" className="scroll-mt-28 space-y-12">
          <div className="mx-auto max-w-2xl space-y-3 text-center">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("features.title")}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t("features.subtitle")}
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featureItems.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.id}
                  id={
                    feature.id === "analytics" || feature.id === "security"
                      ? feature.id
                      : undefined
                  }
                  className="glass-interactive group flex h-full scroll-mt-28 flex-col p-6 sm:p-7"
                >
                  <div
                    className={`mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:scale-105 ${feature.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-foreground">{feature.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                    {feature.desc}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Professional Multi-Column Responsive Footer */}
        <footer className="border-t border-border/40 pb-6 pt-12">
          <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12">
            <div className="space-y-3.5 lg:col-span-5">
              <Link href="/" className="inline-flex items-center">
                <CadenceLogo size={30} />
              </Link>
              <p className="max-w-sm text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {t("footerDesc")}
              </p>
            </div>

            <div className="space-y-3 lg:col-span-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
                {t("footerProduct")}
              </h2>
              <ul className="space-y-2.5 text-xs text-muted-foreground">
                <li>
                  <a href="#features" className="transition-colors hover:text-foreground">
                    {tNav("features")}
                  </a>
                </li>
                <li>
                  <a href="#kanban" className="transition-colors hover:text-foreground">
                    {tNav("kanban")}
                  </a>
                </li>
                <li>
                  <a href="#analytics" className="transition-colors hover:text-foreground">
                    {tNav("analytics")}
                  </a>
                </li>
                <li>
                  <a href="#security" className="transition-colors hover:text-foreground">
                    {tNav("security")}
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3 lg:col-span-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
                {t("footerPlatform")}
              </h2>
              <ul className="space-y-2.5 text-xs text-muted-foreground">
                <li>
                  <Link href="/architecture" className="transition-colors hover:text-foreground">
                    {tNav("architecture")}
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="transition-colors hover:text-foreground">
                    {tNav("signIn")}
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="transition-colors hover:text-foreground">
                    {tNav("getStarted")}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3 lg:col-span-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
                {t("footerOpenSource")}
              </h2>
              <ul className="space-y-2.5 text-xs text-muted-foreground">
                <li>
                  <a
                    href="https://github.com/Alifotoohnezhad/cadence"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
                  >
                    <Github className="h-3.5 w-3.5 shrink-0" />
                    <span>{t("footerGithubRepo")}</span>
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/Alifotoohnezhad/cadence/issues"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-foreground"
                  >
                    {t("footerGithubIssues")}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-border/30 pt-6 text-xs text-muted-foreground sm:flex-row">
            <p>{t("footerCopyright", { year: currentYear })}</p>
            <p>{t("footerCopy")}</p>
          </div>
        </footer>
      </main>
    </>
  );
}
