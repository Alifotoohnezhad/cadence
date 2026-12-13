import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import {
  canViewApprovalReason,
  canViewTaskItem,
  hasPermission,
  sanitizeUserRefForActor,
} from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { ProjectModel } from "@/models/Project.model";
import { TaskModel } from "@/models/Task.model";
import { UserModel } from "@/models/User.model";
import { TasksListView } from "@/features/tasks/components/tasks-list-view";

import { buildPrivateMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  return buildPrivateMetadata("tasks");
}

interface TasksPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function TasksPage({ params }: TasksPageProps) {
  const session = await getCachedSession();
  if (!session?.user?.id) redirect("/login");
  const currentUserId = session.user.id;

  const { workspaceSlug } = await params;
  const access = await requireWorkspaceAccess(workspaceSlug, session.user.id);

  await connectToDatabase();

  const [rawTasks, projects] = await Promise.all([
    TaskModel.find({ workspaceId: access.workspaceId, deletedAt: null })
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean(),
    ProjectModel.find({ workspaceId: access.workspaceId, deletedAt: null })
      .select("_id name requireManagerApproval")
      .lean(),
  ]);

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

  const userIds = new Set<string>();
  for (const t of tasks) {
    t.assigneeIds.forEach((id) => userIds.add(id.toString()));
    userIds.add(t.reporterId.toString());
  }
  const users = await UserModel.find({ _id: { $in: Array.from(userIds) } })
    .select("_id name email image")
    .lean();

  const userMap = new Map(
    users.map((u) => [
      u._id.toString(),
      sanitizeUserRefForActor(
        { id: u._id.toString(), name: u.name, email: u.email, image: u.image ?? null },
        access,
        currentUserId
      ),
    ])
  );
  const projectMap = new Map(
    projects.map((p) => [
      p._id.toString(),
      { name: p.name, requireManagerApproval: p.requireManagerApproval },
    ])
  );

  return (
    <TasksListView
      workspaceId={access.workspaceId}
      currentUserId={session.user.id}
      canApprove={hasPermission(access, "task:approve_or_reject")}
      canDelete={hasPermission(access, "task:create_and_assign")}
      canWork={hasPermission(access, "task:work")}
      initialTasks={tasks.map((t) => ({
        id: t._id.toString(),
        projectId: t.projectId.toString(),
        projectName: projectMap.get(t.projectId.toString())?.name ?? "Project",
        requireManagerApproval:
          projectMap.get(t.projectId.toString())?.requireManagerApproval ?? true,
        title: t.title,
        description: t.description ?? "",
        status: t.status,
        priority: t.priority,
        position: t.position,
        version: t.version ?? 1,
        labels: t.labels ?? [],
        subtasks: (t.subtasks ?? []).map((s) => ({ title: s.title, completed: s.completed })),
        assignees: t.assigneeIds
          .map((id) => userMap.get(id.toString()))
          .filter((v): v is NonNullable<typeof v> => Boolean(v)),
        reporter: userMap.get(t.reporterId.toString()) ?? null,
        submittedBy: null,
        submittedForApprovalAt: t.submittedForApprovalAt
          ? t.submittedForApprovalAt.toISOString()
          : null,
        approvedAt: t.approvedAt ? t.approvedAt.toISOString() : null,
        changeRequestReason: canViewApprovalReason(
          access,
          {
            assigneeIds: t.assigneeIds.map((id) => id.toString()),
            reporterId: t.reporterId?.toString() ?? null,
            submittedById: t.submittedById?.toString() ?? null,
          },
          currentUserId
        )
          ? (t.changeRequestReason ?? null)
          : null,
        dueDate: t.dueDate ? t.dueDate.toISOString() : null,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      }))}
    />
  );
}
