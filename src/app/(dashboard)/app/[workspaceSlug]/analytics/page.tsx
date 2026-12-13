import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { hasPermission } from "@/lib/permissions/rbac";
import { MembershipModel } from "@/models/Membership.model";
import { ProjectModel } from "@/models/Project.model";
import { TaskModel } from "@/models/Task.model";
import { UserModel } from "@/models/User.model";
import { AnalyticsDashboard } from "@/features/analytics/components/analytics-dashboard";

import { buildPrivateMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  return buildPrivateMetadata("analytics");
}

interface AnalyticsPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function AnalyticsPage({ params }: AnalyticsPageProps) {
  const session = await getCachedSession();
  if (!session?.user?.id) redirect("/login");

  const { workspaceSlug } = await params;
  const [access, tErrors, tNav] = await Promise.all([
    requireWorkspaceAccess(workspaceSlug, session.user.id),
    getTranslations("errors"),
    getTranslations("nav"),
  ]);

  if (!hasPermission(access, "analytics:view")) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <GlassCard elevated className="max-w-md space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-status-error/20 text-red-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-foreground">{tErrors("accessDeniedTitle")}</h1>
          <p className="text-sm text-muted-foreground">{tErrors("analyticsForbiddenDesc")}</p>
          <Button variant="glass" asChild>
            <Link href={`/app/${access.workspaceSlug}`}>{tNav("overview")}</Link>
          </Button>
        </GlassCard>
      </div>
    );
  }

  await connectToDatabase();

  const [tasks, projects, memberships] = await Promise.all([
    TaskModel.find({ workspaceId: access.workspaceId, deletedAt: null })
      .select("projectId status dueDate createdAt updatedAt approvedAt assigneeIds")
      .lean(),
    ProjectModel.find({ workspaceId: access.workspaceId, deletedAt: null })
      .select("_id name")
      .lean(),
    MembershipModel.find({ workspaceId: access.workspaceId })
      .select("userId role")
      .lean(),
  ]);

  const now = Date.now();
  const statusCounts: Record<string, number> = {
    backlog: 0,
    todo: 0,
    in_progress: 0,
    pending_approval: 0,
    done: 0,
  };

  let overdueTasks = 0;
  const workloadMap = new Map<string, { assigned: number; completed: number; inProgress: number }>();
  for (const m of memberships) {
    workloadMap.set(m.userId.toString(), { assigned: 0, completed: 0, inProgress: 0 });
  }

  for (const t of tasks) {
    statusCounts[t.status] = (statusCounts[t.status] ?? 0) + 1;
    if (t.dueDate && t.dueDate.getTime() < now && t.status !== "done") overdueTasks++;
    for (const id of t.assigneeIds) {
      const k = id.toString();
      const entry = workloadMap.get(k) ?? { assigned: 0, completed: 0, inProgress: 0 };
      entry.assigned += 1;
      if (t.status === "done") entry.completed += 1;
      if (t.status === "in_progress" || t.status === "pending_approval") entry.inProgress += 1;
      workloadMap.set(k, entry);
    }
  }

  const users = await UserModel.find({ _id: { $in: Array.from(workloadMap.keys()) } })
    .select("_id name")
    .lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u.name]));
  const roleMap = new Map(memberships.map((m) => [m.userId.toString(), m.role]));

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

  const completedTasks = statusCounts.done ?? 0;

  return (
    <AnalyticsDashboard
      workspaceId={access.workspaceId}
      kpis={{
        totalProjects: projects.length,
        totalTasks: tasks.length,
        completedTasks,
        pendingApprovals: statusCounts.pending_approval ?? 0,
        overdueTasks,
        completionRate: tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0,
      }}
      trend={trend}
      statusDistribution={Object.entries(statusCounts).map(([status, count]) => ({
        status,
        count,
      }))}
      workload={Array.from(workloadMap.entries()).map(([uid, stats]) => ({
        userId: uid,
        name: userMap.get(uid) ?? "Member",
        role: roleMap.get(uid) ?? "member",
        ...stats,
      }))}
      projectBreakdown={projects.map((p) => {
        const pTasks = tasks.filter((t) => t.projectId.toString() === p._id.toString());
        const done = pTasks.filter((t) => t.status === "done").length;
        return {
          id: p._id.toString(),
          name: p.name,
          total: pTasks.length,
          done,
          completionRate: pTasks.length > 0 ? Math.round((done / pTasks.length) * 100) : 0,
        };
      })}
    />
  );
}
