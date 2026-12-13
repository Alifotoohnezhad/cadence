import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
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
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { canViewTaskItem, hasPermission } from "@/lib/permissions/rbac";
import { ActivityLogModel } from "@/models/ActivityLog.model";
import { MembershipModel } from "@/models/Membership.model";
import { ProjectModel } from "@/models/Project.model";
import { TaskModel } from "@/models/Task.model";
import { UserModel } from "@/models/User.model";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { LazyOverviewCharts } from "@/features/analytics/components/lazy-overview-charts";
import { LiveGreeting } from "@/features/dashboard/components/live-greeting";

export async function generateMetadata(): Promise<Metadata> {
  const tMeta = await getTranslations("meta");
  return {
    title: tMeta("dashboard"),
    robots: { index: false, follow: false },
  };
}

interface WorkspacePageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function WorkspaceOverviewPage({ params }: WorkspacePageProps) {
  const session = await getCachedSession();
  if (!session?.user?.id) redirect("/login");
  const currentUserId = session.user.id;

  const { workspaceSlug } = await params;
  const [access, tDash, tCommon, tNav, tRoles, tStatus, tPriority] = await Promise.all([
    requireWorkspaceAccess(workspaceSlug, session.user.id),
    getTranslations("dashboard"),
    getTranslations("common"),
    getTranslations("nav"),
    getTranslations("roles"),
    getTranslations("statuses"),
    getTranslations("priorities"),
  ]);

  const canViewApprovalQueue = hasPermission(access, "approvals:view_queue");
  const canViewMembers = hasPermission(access, "member:view");
  const canViewAudit = hasPermission(access, "audit:view");

  await connectToDatabase();

  const [liveUser, projects, rawTasks, memberCount, recentLogs] = await Promise.all([
    UserModel.findById(session.user.id).select("name").lean(),
    ProjectModel.find({ workspaceId: access.workspaceId, deletedAt: null })
      .select("_id name priority status requireManagerApproval")
      .sort({ createdAt: -1 })
      .limit(6)
      .lean(),
    TaskModel.find({ workspaceId: access.workspaceId, deletedAt: null })
      .select(
        "_id projectId title description status priority dueDate createdAt updatedAt approvedAt assigneeIds reporterId submittedById"
      )
      .sort({ updatedAt: -1 })
      .lean(),
    canViewMembers
      ? MembershipModel.countDocuments({ workspaceId: access.workspaceId })
      : Promise.resolve(0),
    canViewAudit
      ? ActivityLogModel.find({ workspaceId: access.workspaceId })
          .select("_id actorId action createdAt")
          .sort({ createdAt: -1 })
          .limit(6)
          .lean()
      : Promise.resolve([]),
  ]);

  // Enforce server-side confidentiality: exclude other employees' pending_approval items for non-approvers
  const tasks = rawTasks.filter((t) =>
    canViewTaskItem(
      access,
      {
        status: t.status,
        assigneeIds: t.assigneeIds.map((id) => id.toString()),
        reporterId: t.reporterId?.toString() ?? null,
        submittedById: t.submittedById?.toString() ?? null,
      },
      currentUserId
    )
  );

  const actorIds = Array.from(new Set(recentLogs.map((l) => l.actorId.toString())));
  const actors =
    actorIds.length > 0
      ? await UserModel.find({ _id: { $in: actorIds } })
          .select("_id name")
          .lean()
      : [];
  const actorMap = new Map(actors.map((a) => [a._id.toString(), a.name]));

  const pendingApprovals = canViewApprovalQueue
    ? tasks.filter((t) => t.status === "pending_approval")
    : [];
  const myAssignedTasks = tasks.filter(
    (t) =>
      t.assigneeIds.some((id) => id.toString() === currentUserId) ||
      t.submittedById?.toString() === currentUserId
  );
  const doneTasks = tasks.filter((t) => t.status === "done");
  const now = Date.now();
  const upcomingDeadlines = tasks
    .filter((t) => t.dueDate && t.status !== "done")
    .sort((a, b) => (a.dueDate?.getTime() ?? 0) - (b.dueDate?.getTime() ?? 0))
    .slice(0, 5);

  const statusCounts: Record<string, number> = {
    backlog: 0,
    todo: 0,
    in_progress: 0,
    ...(canViewApprovalQueue ? { pending_approval: 0 } : {}),
    done: 0,
  };
  for (const t of tasks) {
    if (t.status === "pending_approval" && !canViewApprovalQueue) {
      statusCounts.in_progress = (statusCounts.in_progress ?? 0) + 1;
      continue;
    }
    statusCounts[t.status] = (statusCounts[t.status] ?? 0) + 1;
  }

  const trend = Array.from({ length: 7 }, (_, idx) => {
    const date = new Date(now - (6 - idx) * 24 * 60 * 60 * 1000);
    const dayKey = date.toISOString().slice(0, 10);
    return {
      day: dayKey.slice(5),
      created: tasks.filter((t) => t.createdAt.toISOString().slice(0, 10) <= dayKey).length,
      completed: tasks.filter(
        (t) =>
          t.status === "done" && (t.approvedAt ?? t.updatedAt).toISOString().slice(0, 10) <= dayKey
      ).length,
    };
  });

  const base = `/app/${access.workspaceSlug}`;

  const kpis = [
    {
      label: tDash("kpiProjects"),
      value: projects.length,
      icon: FolderKanban,
      accent: "text-amethyst-400 bg-amethyst-600/20",
      href: `${base}/projects`,
    },
    {
      label: tDash("kpiTasks"),
      value: tasks.length,
      icon: Layers,
      accent: "text-blue-400 bg-blue-500/15",
      href: `${base}/tasks`,
    },
    canViewApprovalQueue
      ? {
          label: tDash("kpiPending"),
          value: pendingApprovals.length,
          icon: Clock,
          accent: "text-amber-400 bg-amber-500/15",
          href: `${base}/approvals`,
        }
      : {
          label: tDash("kpiCompleted"),
          value: doneTasks.length,
          icon: CheckCircle2,
          accent: "text-emerald-400 bg-emerald-500/15",
          href: `${base}/tasks`,
        },
    canViewMembers
      ? {
          label: tDash("kpiMembers"),
          value: memberCount,
          icon: Users,
          accent: "text-emerald-400 bg-emerald-500/15",
          href: `${base}/members`,
        }
      : {
          label: tDash("kpiMyTasks"),
          value: myAssignedTasks.length,
          icon: CheckSquare,
          accent: "text-amethyst-400 bg-amethyst-600/20",
          href: `${base}/tasks`,
        },
  ];

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <LiveGreeting
              initialName={liveUser?.name ?? session.user.name ?? access.workspaceName}
            />
            <Badge variant="amethyst">{tRoles(access.role)}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{tDash("subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canViewApprovalQueue ? (
            <Button variant="glass" size="sm" asChild>
              <Link href={`${base}/approvals`}>
                <ShieldCheck className="h-4 w-4 text-amber-400" />
                <span>{tDash("approvalsBtn", { count: pendingApprovals.length })}</span>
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
            <Link key={kpi.label} href={kpi.href} className="block">
              <GlassCard className="glass-interactive flex items-center gap-4">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${kpi.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{kpi.label}</p>
                  <p className="text-2xl font-bold text-foreground">{kpi.value}</p>
                </div>
              </GlassCard>
            </Link>
          );
        })}
      </section>

      {/* Lazy-Loaded Recharts Velocity & Status Distribution */}
      <LazyOverviewCharts
        trend={trend}
        statusDistribution={Object.entries(statusCounts).map(([status, count]) => ({
          status,
          count,
        }))}
      />

      {/* Projects + (Manager Approval Queue OR Personal Assigned Focus) + Upcoming Deadlines */}
      <section className="grid gap-6 lg:grid-cols-12">
        <GlassCard elevated className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground">{tDash("workspaceProjects")}</h2>
            <Link
              href={`${base}/projects`}
              className="text-xs font-semibold text-amethyst-400 hover:text-amethyst-300"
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
                <li key={project._id.toString()}>
                  <Link
                    href={`${base}/projects/${project._id.toString()}`}
                    className="flex items-center justify-between rounded-xl border border-border/40 bg-white/50 px-4 py-3 transition-all hover:-translate-y-0.5 hover:border-amethyst-400/60 dark:bg-amethyst-900/50"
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
          <GlassCard elevated className="space-y-4 lg:col-span-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-amethyst-400" />
                <h2 className="text-base font-bold text-foreground">{tDash("approvalQueue")}</h2>
              </div>
              <Link
                href={`${base}/approvals`}
                className="text-xs font-semibold text-amethyst-400 hover:text-amethyst-300"
              >
                {tCommon("review")}
              </Link>
            </div>

            {pendingApprovals.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border/50 p-6 text-center">
                <CheckCircle2 className="h-6 w-6 text-status-success" />
                <p className="text-sm text-muted-foreground">
                  {tDash("allCaughtUp", { count: doneTasks.length })}
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {pendingApprovals.slice(0, 4).map((task) => (
                  <li
                    key={task._id.toString()}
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
          <GlassCard elevated className="space-y-4 lg:col-span-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-amethyst-400" />
                <h2 className="text-base font-bold text-foreground">{tDash("myFocusTitle")}</h2>
              </div>
              <Link
                href={`${base}/tasks`}
                className="text-xs font-semibold text-amethyst-400 hover:text-amethyst-300"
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
                  <li key={task._id.toString()}>
                    <Link
                      href={`${base}/projects/${task.projectId.toString()}?task=${task._id.toString()}`}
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

        <GlassCard elevated className="space-y-4 lg:col-span-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-amethyst-400" />
              <h2 className="text-base font-bold text-foreground">{tDash("deadlines")}</h2>
            </div>
            <Link
              href={`${base}/calendar`}
              className="text-xs font-semibold text-amethyst-400 hover:text-amethyst-300"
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
              {upcomingDeadlines.map((task) => {
                const isOverdue = (task.dueDate?.getTime() ?? 0) < now;
                return (
                  <li
                    key={task._id.toString()}
                    className="rounded-xl border border-border/35 bg-white/45 px-3 py-2.5 dark:bg-amethyst-900/45"
                  >
                    <p className="truncate text-xs font-semibold text-foreground">{task.title}</p>
                    <div className="mt-1 flex items-center justify-between text-[11px]">
                      <span
                        dir="ltr"
                        className={isOverdue ? "font-semibold text-red-400" : "text-muted-foreground"}
                      >
                        {task.dueDate?.toISOString().slice(0, 10)}
                      </span>
                      <Badge variant={isOverdue ? "danger" : "amethyst"} className="text-[10px]">
                        {isOverdue ? tDash("overdue") : tPriority(task.priority)}
                      </Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </GlassCard>
      </section>

      {/* Recent Workspace Activity Feed — Visible ONLY to roles with `audit:view` (Owner & Admin) */}
      {canViewAudit ? (
        <GlassCard elevated className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground">{tDash("recentActivity")}</h2>
            {hasPermission(access, "audit:view_full") ? (
              <Link
                href={`${base}/audit-logs`}
                className="text-xs font-semibold text-amethyst-400 hover:text-amethyst-300"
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
                  key={log._id.toString()}
                  className="flex flex-col justify-between gap-1.5 rounded-xl border border-border/30 bg-white/40 p-3 text-xs dark:bg-amethyst-900/45"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-foreground">
                      {actorMap.get(log.actorId.toString()) ?? "Member"}
                    </span>
                    <Badge variant="amethyst" className="shrink-0 font-mono text-[10px]">
                      {log.action}
                    </Badge>
                  </div>
                  <span className="text-[11px] text-muted-foreground" dir="ltr">
                    {log.createdAt.toISOString().slice(0, 16).replace("T", " ")}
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
