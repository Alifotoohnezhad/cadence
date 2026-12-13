import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { canViewTaskItem, hasPermission } from "@/lib/permissions/rbac";
import { ActivityLogModel } from "@/models/ActivityLog.model";
import { MembershipModel } from "@/models/Membership.model";
import { ProjectModel } from "@/models/Project.model";
import { TaskModel } from "@/models/Task.model";
import { UserModel } from "@/models/User.model";
import { WorkspaceOverviewClient } from "@/features/dashboard/components/workspace-overview-client";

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
  const access = await requireWorkspaceAccess(workspaceSlug, currentUserId);

  const canViewApprovalQueue = hasPermission(access, "approvals:view_queue");
  const canViewMembers = hasPermission(access, "member:view");
  const canViewAudit = hasPermission(access, "audit:view");
  const canViewFullAudit = hasPermission(access, "audit:view_full");

  await connectToDatabase();

  const [liveUser, projects, rawTasks, memberCount, recentLogs] = await Promise.all([
    UserModel.findById(currentUserId).select("name").lean(),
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

  const toTaskDto = (t: (typeof tasks)[number]) => ({
    id: t._id.toString(),
    projectId: t.projectId.toString(),
    title: t.title,
    description: t.description ?? "",
    status: t.status,
    priority: t.priority,
    dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : null,
    isOverdue: Boolean(t.dueDate && t.dueDate.getTime() < now),
  });

  return (
    <WorkspaceOverviewClient
      workspaceSlug={access.workspaceSlug}
      userRole={access.role}
      initialGreetingName={liveUser?.name ?? session.user.name ?? access.workspaceName}
      canViewApprovalQueue={canViewApprovalQueue}
      canViewMembers={canViewMembers}
      canViewAudit={canViewAudit}
      canViewFullAudit={canViewFullAudit}
      counts={{
        projects: projects.length,
        tasks: tasks.length,
        pendingApprovals: pendingApprovals.length,
        doneTasks: doneTasks.length,
        members: memberCount,
        myAssignedTasks: myAssignedTasks.length,
      }}
      trend={trend}
      statusDistribution={Object.entries(statusCounts).map(([status, count]) => ({
        status,
        count,
      }))}
      projects={projects.map((p) => ({
        id: p._id.toString(),
        name: p.name,
        priority: p.priority,
        status: p.status,
        requireManagerApproval: p.requireManagerApproval,
      }))}
      pendingApprovals={pendingApprovals.slice(0, 4).map(toTaskDto)}
      myAssignedTasks={myAssignedTasks.slice(0, 4).map(toTaskDto)}
      upcomingDeadlines={upcomingDeadlines.map(toTaskDto)}
      recentLogs={recentLogs.map((log) => ({
        id: log._id.toString(),
        actorName: actorMap.get(log.actorId.toString()) ?? "Member",
        action: log.action,
        createdAt: log.createdAt.toISOString().slice(0, 16).replace("T", " "),
      }))}
    />
  );
}
