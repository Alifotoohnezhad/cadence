"use client";

import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, Download, FileSpreadsheet, FileText, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { GlassCard } from "@/components/ui/glass-card";
import { LazyOverviewCharts } from "@/features/analytics/components/lazy-overview-charts";

interface AnalyticsDashboardProps {
  workspaceId: string;
  kpis: {
    totalProjects: number;
    totalTasks: number;
    completedTasks: number;
    pendingApprovals: number;
    overdueTasks: number;
    completionRate: number;
  };
  trend: Array<{ day: string; created: number; completed: number }>;
  statusDistribution: Array<{ status: string; count: number }>;
  workload: Array<{
    userId: string;
    name: string;
    role: string;
    assigned: number;
    completed: number;
    inProgress: number;
  }>;
  projectBreakdown: Array<{
    id: string;
    name: string;
    total: number;
    done: number;
    completionRate: number;
  }>;
}

export function AnalyticsDashboard({
  workspaceId,
  kpis,
  trend,
  statusDistribution,
  workload,
  projectBreakdown,
}: AnalyticsDashboardProps) {
  const locale = useLocale();
  const t = useTranslations("analytics");
  const tRoles = useTranslations("roles");

  const triggerDownload = (format: "xlsx" | "csv") => {
    window.location.assign(
      `/api/workspaces/${workspaceId}/export?format=${format}&scope=workspace&locale=${locale}`
    );
  };

  return (
    <div className="min-w-0 max-w-full space-y-6 animate-fade-up sm:space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>

        <DropdownMenu
          align="end"
          minWidth={230}
          trigger={
            <Button variant="glass" size="sm" type="button">
              <Download className="h-4 w-4 text-amethyst-400" />
              <span>{t("exportBtn")}</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-75" />
            </Button>
          }
          items={[
            {
              id: "xlsx",
              label: t("exportXlsx"),
              description: t("exportXlsxDesc"),
              icon: <FileSpreadsheet className="h-4 w-4 text-emerald-400" />,
              onSelect: () => triggerDownload("xlsx"),
            },
            {
              id: "csv",
              label: t("exportCsv"),
              description: t("exportCsvDesc"),
              icon: <FileText className="h-4 w-4 text-amethyst-400" />,
              onSelect: () => triggerDownload("csv"),
            },
          ]}
        />
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GlassCard className="space-y-1">
          <p className="text-xs text-muted-foreground">{t("completionRate")}</p>
          <p className="text-3xl font-extrabold text-emerald-400">{kpis.completionRate}%</p>
          <p className="text-[11px] text-muted-foreground">
            {t("approvedOfTotal", { done: kpis.completedTasks, total: kpis.totalTasks })}
          </p>
        </GlassCard>
        <GlassCard className="space-y-1">
          <p className="text-xs text-muted-foreground">{t("activeProjects")}</p>
          <p className="text-3xl font-extrabold text-foreground">{kpis.totalProjects}</p>
          <p className="text-[11px] text-muted-foreground">{t("acrossWorkspace")}</p>
        </GlassCard>
        <GlassCard className="space-y-1">
          <p className="text-xs text-muted-foreground">{t("awaitingApproval")}</p>
          <p className="text-3xl font-extrabold text-amber-400">{kpis.pendingApprovals}</p>
          <p className="text-[11px] text-muted-foreground">{t("inReviewQueue")}</p>
        </GlassCard>
        <GlassCard className="space-y-1">
          <p className="text-xs text-muted-foreground">{t("overdueTasks")}</p>
          <p className="text-3xl font-extrabold text-red-400">{kpis.overdueTasks}</p>
          <p className="text-[11px] text-muted-foreground">{t("pastDeadline")}</p>
        </GlassCard>
      </div>

      {/* Lazy Recharts */}
      <LazyOverviewCharts trend={trend} statusDistribution={statusDistribution} />

      {/* Team Workload & Project Progress */}
      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        <GlassCard elevated className="min-w-0 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-amethyst-400" />
            <h2 className="text-base font-bold text-foreground">{t("teamWorkload")}</h2>
          </div>

          <div className="space-y-3.5">
            {workload.map((member) => {
              const rate =
                member.assigned > 0 ? Math.round((member.completed / member.assigned) * 100) : 0;
              return (
                <div key={member.userId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{member.name}</span>
                      <Badge variant="amethyst" className="text-[10px]">
                        {tRoles(member.role)}
                      </Badge>
                    </div>
                    <span className="text-muted-foreground">
                      {t("memberStats", {
                        completed: member.completed,
                        assigned: member.assigned,
                        active: member.inProgress,
                      })}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-amethyst-200/50 dark:bg-amethyst-950/70">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amethyst-600 to-emerald-400"
                      style={{ width: `${rate}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </GlassCard>

        <GlassCard elevated className="min-w-0 space-y-4">
          <h2 className="text-base font-bold text-foreground">{t("projectCompletion")}</h2>
          <div className="space-y-3.5">
            {projectBreakdown.map((proj) => (
              <div key={proj.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">{proj.name}</span>
                  <span className="text-muted-foreground">
                    {proj.done}/{proj.total} ({proj.completionRate}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-amethyst-200/50 dark:bg-amethyst-950/70">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amethyst-600 to-amethyst-400"
                    style={{ width: `${proj.completionRate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
