import type { Metadata } from "next";
import mongoose from "mongoose";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import {
  canViewApprovalReason,
  canViewTaskItem,
  hasPermission,
  sanitizeUserRefForActor,
} from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { MembershipModel } from "@/models/Membership.model";
import { ProjectModel } from "@/models/Project.model";
import { TaskModel } from "@/models/Task.model";
import { UserModel } from "@/models/User.model";
import { KanbanBoard } from "@/features/kanban/components/kanban-board";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ workspaceSlug: string; projectId: string }>;
}): Promise<Metadata> {
  const tMeta = await getTranslations("meta");
  const session = await getCachedSession();
  if (!session?.user?.id) {
    return { title: tMeta("projects"), robots: { index: false, follow: false } };
  }
  const { workspaceSlug, projectId } = await params;
  if (mongoose.Types.ObjectId.isValid(projectId)) {
    try {
      const access = await requireWorkspaceAccess(workspaceSlug, session.user.id);
      await connectToDatabase();
      const project = await ProjectModel.findOne({
        _id: projectId,
        workspaceId: access.workspaceId,
        deletedAt: null,
      })
        .select("name")
        .lean();
      if (project?.name) {
        return {
          title: tMeta("projectBoard", { name: project.name }),
          robots: { index: false, follow: false },
        };
      }
    } catch {
      // Fall through to generic localized title without leaking tenant info
    }
  }
  return {
    title: tMeta("projects"),
    robots: { index: false, follow: false },
  };
}

interface ProjectBoardPageProps {
  params: Promise<{ workspaceSlug: string; projectId: string }>;
  searchParams: Promise<{ task?: string }>;
}

export default async function ProjectBoardPage({ params, searchParams }: ProjectBoardPageProps) {
  const session = await getCachedSession();
  if (!session?.user?.id) redirect("/login");
  const currentUserId = session.user.id;

  const { workspaceSlug, projectId } = await params;
  const { task: initialOpenTaskId } = await searchParams;
  const access = await requireWorkspaceAccess(workspaceSlug, session.user.id);

  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    notFound();
  }

  await connectToDatabase();

  const project = await ProjectModel.findOne({
    _id: projectId,
    workspaceId: access.workspaceId,
    deletedAt: null,
  }).lean();

  if (!project) {
    notFound();
  }

  const [rawTasks, memberships] = await Promise.all([
    TaskModel.find({
      workspaceId: access.workspaceId,
      projectId: project._id,
      deletedAt: null,
    })
      .sort({ position: 1, updatedAt: -1 })
      .lean(),
    MembershipModel.find({ workspaceId: access.workspaceId }).select("userId").lean(),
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

  const userIds = Array.from(new Set(memberships.map((m) => m.userId.toString())));
  const users = await UserModel.find({ _id: { $in: userIds } })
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

  return (
    <KanbanBoard
      workspaceId={access.workspaceId}
      projectId={project._id.toString()}
      projectName={project.name}
      requireManagerApproval={project.requireManagerApproval}
      canCreateTask={hasPermission(access, "task:create_and_assign")}
      canApprove={hasPermission(access, "task:approve_or_reject")}
      canWork={hasPermission(access, "task:work")}
      initialOpenTaskId={initialOpenTaskId ?? null}
      workspaceMembers={Array.from(userMap.values())}
      initialTasks={tasks.map((t) => ({
        id: t._id.toString(),
        projectId: project._id.toString(),
        projectName: project.name,
        requireManagerApproval: project.requireManagerApproval,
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
        submittedBy: t.submittedById ? (userMap.get(t.submittedById.toString()) ?? null) : null,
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
