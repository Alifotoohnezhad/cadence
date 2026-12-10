"use client";

import { Download, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  return (
    <div className="space-y-8 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Analytics & Team Workload
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Server-aggregated completion velocity, member capacity utilization, and CSV exports.
          </p>
        </div>

        <Button variant="glass" size="sm" asChild>
          <a href={`/api/workspaces/${workspaceId}/analytics?format=csv`}>
            <Download className="h-4 w-4 text-amethyst-400" />
            <span>Export CSV</span>
          </a>
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GlassCard className="space-y-1">
          <p className="text-xs text-muted-foreground">Completion Rate</p>
          <p className="text-3xl font-extrabold text-emerald-400">{kpis.completionRate}%</p>
          <p className="text-[11px] text-muted-foreground">
            {kpis.completedTasks} of {kpis.totalTasks} tasks approved
          </p>
        </GlassCard>
        <GlassCard className="space-y-1">
          <p className="text-xs text-muted-foreground">Active Projects</p>
          <p className="text-3xl font-extrabold text-foreground">{kpis.totalProjects}</p>
          <p className="text-[11px] text-muted-foreground">Across workspace</p>
        </GlassCard>
        <GlassCard className="space-y-1">
          <p className="text-xs text-muted-foreground">Awaiting Approval</p>
          <p className="text-3xl font-extrabold text-amber-400">{kpis.pendingApprovals}</p>
          <p className="text-[11px] text-muted-foreground">In manager review queue</p>
        </GlassCard>
        <GlassCard className="space-y-1">
          <p className="text-xs text-muted-foreground">Overdue Tasks</p>
          <p className="text-3xl font-extrabold text-red-400">{kpis.overdueTasks}</p>
          <p className="text-[11px] text-muted-foreground">Past scheduled deadline</p>
        </GlassCard>
      </div>

      {/* Lazy Recharts */}
      <LazyOverviewCharts trend={trend} statusDistribution={statusDistribution} />

      {/* Team Workload & Project Progress */}
      <div className="grid gap-6 lg:grid-cols-2">
        <GlassCard elevated className="space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-amethyst-400" />
            <h2 className="text-base font-bold text-foreground">Team Member Workload</h2>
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
                      <Badge variant="amethyst" className="text-[10px] uppercase">
                        {member.role}
                      </Badge>
                    </div>
                    <span className="text-muted-foreground">
                      {member.completed}/{member.assigned} done · {member.inProgress} active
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

        <GlassCard elevated className="space-y-4">
          <h2 className="text-base font-bold text-foreground">Project Completion Rates</h2>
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
