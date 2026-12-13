"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock,
  FolderKanban,
  Layers,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { LazyOverviewCharts } from "@/features/analytics/components/lazy-overview-charts";
import { LiveGreeting } from "@/features/dashboard/components/live-greeting";
import type { ProjectStatus, TaskPriority, TaskStatus, WorkspaceRole } from "@/types/domain";

export interface OverviewProjectDTO {
  id: string;
  name: string;
  priority: TaskPriority;
  status: ProjectStatus;
  requireManagerApproval: boolean;
}

export interface OverviewTaskSummaryDTO {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  isOverdue: boolean;
}

export interface OverviewLogDTO {
  id: string;
  actorName: string;
  action: string;
  createdAt: string;
}

interface WorkspaceOverviewClientProps {
  workspaceSlug: string;
  userRole: WorkspaceRole;
  initialGreetingName: string;
  canViewApprovalQueue: boolean;
  canViewMembers: boolean;
  canViewAudit: boolean;
  canViewFullAudit: boolean;
  counts: {
    projects: number;
    tasks: number;
    pendingApprovals: number;
    doneTasks: number;
    members: number;
    myAssignedTasks: number;
  };
  trend: Array<{ day: string; created: number; completed: number }>;
  statusDistribution: Array<{ status: string; count: number }>;
  projects: OverviewProjectDTO[];
  pendingApprovals: OverviewTaskSummaryDTO[];
  myAssignedTasks: OverviewTaskSummaryDTO[];
  upcomingDeadlines: OverviewTaskSummaryDTO[];
  recentLogs: OverviewLogDTO[];
}

export function WorkspaceOverviewClient({
  workspaceSlug,
  userRole,
  initialGreetingName,
  canViewApprovalQueue,
  canViewMembers,
  canViewAudit,
  canViewFullAudit,
  counts,
  trend,
  statusDistribution,
  projects,
  pendingApprovals,
  myAssignedTasks,
  upcomingDeadlines,
  recentLogs,
}: WorkspaceOverviewClientProps) {
  const tDash = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const tNav = useTranslations("nav");
  const tRoles = useTranslations("roles");
  const tStatus = useTranslations("statuses");
  const tPriority = useTranslations("priorities");

  const base = `/app/${workspaceSlug}`;

  const kpis = [
    {
      key: "projects",
      label: tDash("kpiProjects"),
      value: counts.projects,
      icon: FolderKanban,
      accent: "text-amethyst-400 bg-amethyst-600/20",
      href: `${base}/projects`,
    },
    {
      key: "tasks",
      label: tDash("kpiTasks"),
      value: counts.tasks,
      icon: Layers,
      accent: "text-blue-400 bg-blue-500/15",
      href: `${base}/tasks`,
    },
    canViewApprovalQueue
      ? {
          key: "pending",
          label: tDash("kpiPending"),
          value: counts.pendingApprovals,
          icon: Clock,
          accent: "text-amber-400 bg-amber-500/15",
          href: `${base}/approvals`,
        }
      : {
          key: "completed",
          label: tDash("kpiCompleted"),
          value: counts.doneTasks,
          icon: CheckCircle2,
          accent: "text-emerald-400 bg-emerald-500/15",
          href: `${base}/tasks`,
        },
    canViewMembers
      ? {
          key: "members",
          label: tDash("kpiMembers"),
          value: counts.members,
          icon: Users,
          accent: "text-emerald-400 bg-emerald-500/15",
          href: `${base}/members`,
        }
      : {
          key: "myTasks",
          label: tDash("kpiMyTasks"),
          value: counts.myAssignedTasks,
          icon: CheckSquare,
          accent: "text-amethyst-400 bg-amethyst-600/20",
          href: `${base}/tasks`,
        },
  ];

  return (
    <div className="min-w-0 max-w-full space-y-8 animate-fade-up">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <LiveGreeting initialName={initialGreetingName} />
            <Badge variant="amethyst">{tRoles(userRole)}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{tDash("subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canViewApprovalQueue ? (
            <Button variant="glass" size="sm" asChild>
              <Link href={`${base}/approvals`}>
                <ShieldCheck className="h-4 w-4 text-amber-400" />
                <span>{tDash("approvalsBtn", { count: counts.pendingApprovals })}</span>
              </Link>
            </Button>
          ) : null}
          <Button size="sm" asChild>
            <Link href={`${base}/projects`}>
              <span>{tDash("openProjects")}</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link key={kpi.key} href={kpi.href} className="block min-w-0">
              <GlassCard className="glass-interactive flex items-center gap-4">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${kpi.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-muted-foreground">{kpi.label}</p>
                  <p className="text-2xl font-bold text-foreground">{kpi.value}</p>
                </div>
              </GlassCard>
            </Link>
          );
        })}
      </section>

      {/* Lazy-Loaded Recharts Velocity & Status Distribution */}
      <LazyOverviewCharts trend={trend} statusDistribution={statusDistribution} />

      {/* Projects + (Manager Approval Queue OR Personal Assigned Focus) + Upcoming Deadlines */}
      <section className="grid min-w-0 gap-6 lg:grid-cols-12">
        <GlassCard elevated className="min-w-0 space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-foreground">{tDash("workspaceProjects")}</h2>
            <Link
              href={`${base}/projects`}
              className="shrink-0 text-xs font-semibold text-amethyst-400 hover:text-amethyst-300"
            >
              {tCommon("viewAll")}
            </Link>
          </div>

          {projects.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border/50 p-6 text-center text-sm text-muted-foreground">
              {tDash("noProjects")}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {projects.map((project) => (
                <li key={project.id}>
                  <Link
                    href={`${base}/projects/${project.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/40 bg-white/50 px-4 py-3 transition-all hover:-translate-y-0.5 hover:border-amethyst-400/60 dark:bg-amethyst-900/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {project.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {tDash("priorityLabel")}: {tPriority(project.priority)}
                        {project.requireManagerApproval ? ` · ${tDash("approvalGateOn")}` : ""}
                      </p>
                    </div>
                    <Badge variant="info" className="shrink-0">
                      {tStatus(project.status)}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>

        {canViewApprovalQueue ? (
          <GlassCard elevated className="min-w-0 space-y-4 lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-amethyst-400" />
                <h2 className="truncate text-base font-bold text-foreground">
                  {tDash("approvalQueue")}
                </h2>
              </div>
              <Link
                href={`${base}/approvals`}
                className="shrink-0 text-xs font-semibold text-amethyst-400 hover:text-amethyst-300"
              >
                {tCommon("review")}
              </Link>
            </div>

            {pendingApprovals.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border/50 p-6 text-center">
                <CheckCircle2 className="h-6 w-6 text-status-success" />
                <p className="text-sm text-muted-foreground">
                  {tDash("allCaughtUp", { count: counts.doneTasks })}
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {pendingApprovals.slice(0, 4).map((task) => (
                  <li
                    key={task.id}
                    className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">{task.title}</p>
                      <Badge variant="warning" className="shrink-0">
                        {tPriority(task.priority)}
                      </Badge>
                    </div>
                    {task.description ? (
                      <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                        {task.description}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        ) : (
          <GlassCard elevated className="min-w-0 space-y-4 lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <CheckSquare className="h-4 w-4 shrink-0 text-amethyst-400" />
                <h2 className="truncate text-base font-bold text-foreground">
                  {tDash("myFocusTitle")}
                </h2>
              </div>
              <Link
                href={`${base}/tasks`}
                className="shrink-0 text-xs font-semibold text-amethyst-400 hover:text-amethyst-300"
              >
                {tCommon("viewAll")}
              </Link>
            </div>

            {myAssignedTasks.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border/50 p-6 text-center">
                <CheckCircle2 className="h-6 w-6 text-status-success" />
                <p className="text-sm text-muted-foreground">{tDash("myFocusEmpty")}</p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {myAssignedTasks.slice(0, 4).map((task) => (
                  <li key={task.id}>
                    <Link
                      href={`${base}/projects/${task.projectId}?task=${task.id}`}
                      className="block rounded-xl border border-border/40 bg-white/50 px-4 py-3 transition-all hover:border-amethyst-400/60 dark:bg-amethyst-900/50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {task.title}
                        </p>
                        <Badge
                          variant={task.status === "pending_approval" ? "warning" : "amethyst"}
                          className="shrink-0"
                        >
                          {tStatus(task.status)}
                        </Badge>
                      </div>
                      {task.description ? (
                        <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                          {task.description}
                        </p>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        )}

        <GlassCard elevated className="min-w-0 space-y-4 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <CalendarClock className="h-4 w-4 shrink-0 text-amethyst-400" />
              <h2 className="truncate text-base font-bold text-foreground">{tDash("deadlines")}</h2>
            </div>
            <Link
              href={`${base}/calendar`}
              className="shrink-0 text-xs font-semibold text-amethyst-400 hover:text-amethyst-300"
            >
              {tNav("calendar")}
            </Link>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border/50 p-6 text-center text-xs text-muted-foreground">
              {tDash("noDeadlines")}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {upcomingDeadlines.map((task) => (
                <li
                  key={task.id}
                  className="rounded-xl border border-border/35 bg-white/45 px-3 py-2.5 dark:bg-amethyst-900/45"
                >
                  <p className="truncate text-xs font-semibold text-foreground">{task.title}</p>
                  <div className="mt-1 flex items-center justify-between text-[11px]">
                    <span
                      dir="ltr"
                      className={
                        task.isOverdue ? "font-semibold text-red-400" : "text-muted-foreground"
                      }
                    >
                      {task.dueDate}
                    </span>
                    <Badge variant={task.isOverdue ? "danger" : "amethyst"} className="text-[10px]">
                      {task.isOverdue ? tDash("overdue") : tPriority(task.priority)}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </section>

      {/* Recent Workspace Activity Feed — Visible ONLY to roles with `audit:view` */}
      {canViewAudit ? (
        <GlassCard elevated className="min-w-0 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-foreground">{tDash("recentActivity")}</h2>
            {canViewFullAudit ? (
              <Link
                href={`${base}/audit-logs`}
                className="shrink-0 text-xs font-semibold text-amethyst-400 hover:text-amethyst-300"
              >
                {tCommon("viewAll")}
              </Link>
            ) : null}
          </div>
          {recentLogs.length === 0 ? (
            <p className="text-xs text-muted-foreground">{tDash("noActivity")}</p>
          ) : (
            <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {recentLogs.map((log) => (
                <li
                  key={log.id}
                  className="flex min-w-0 flex-col justify-between gap-1.5 rounded-xl border border-border/30 bg-white/40 p-3 text-xs dark:bg-amethyst-900/45"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-foreground">{log.actorName}</span>
                    <Badge variant="amethyst" className="shrink-0 font-mono text-[10px]">
                      {log.action}
                    </Badge>
                  </div>
                  <span className="text-[11px] text-muted-foreground" dir="ltr">
                    {log.createdAt}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      ) : null}
    </div>
  );
}
