import { useTranslations } from "next-intl";
import { CheckCircle2, Layers, Lock, Sparkles, Workflow } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/ui/glass-card";

const ARCHITECTURE_PILLARS = [
  {
    icon: Layers,
    title: "Multi-Tenant Workspaces",
    detail: "Strict tenant isolation via workspaceId compound indexes & Membership collections.",
  },
  {
    icon: Lock,
    title: "Granular RBAC + Manager Approval",
    detail: "5 roles + Custom Overrides & locked Done transitions requiring Manager sign-off.",
  },
  {
    icon: Workflow,
    title: "Kanban, Analytics & Real-Time",
    detail: "@dnd-kit Drag & Drop, TanStack Query, Zustand, Recharts, and Socket.IO ready.",
  },
  {
    icon: Sparkles,
    title: "Bilingual EN (LTR) & FA (RTL)",
    detail: "next-intl localization, Gregorian & Jalali (Shamsi) date formatting, Dark/Light themes.",
  },
] as const;

export default function HomePage() {
  const t = useTranslations("foundation");

  return (
    <main className="relative min-h-screen overflow-hidden px-6 py-20">
      {/* Ambient Royal Amethyst Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-1/4 h-[480px] w-[480px] rounded-full bg-amethyst-600/25 blur-[150px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/4 h-[380px] w-[380px] rounded-full bg-amethyst-400/15 blur-[140px]"
      />

      <div className="relative mx-auto max-w-5xl space-y-10">
        <div className="space-y-4 text-center">
          <Badge variant="success" className="mx-auto">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t("statusReady")}
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">{t("heroTitle")}</h1>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t("heroDescription")}
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {ARCHITECTURE_PILLARS.map(({ icon: Icon, title, detail }) => (
            <GlassCard key={title} className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-amethyst-600/25 text-amethyst-300">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-semibold">{title}</h2>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">{detail}</p>
            </GlassCard>
          ))}
        </div>
      </div>
    </main>
  );
}
