import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccessDeniedCard } from "@/components/shared/access-denied-card";
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { hasPermission, sanitizeUserRefForActor } from "@/lib/permissions/rbac";
import { buildPrivateMetadata } from "@/lib/seo/metadata";
import { ProjectModel } from "@/models/Project.model";
import { TaskModel } from "@/models/Task.model";
import { UserModel } from "@/models/User.model";
import { ApprovalsQueue } from "@/features/tasks/components/approvals-queue";

export async function generateMetadata(): Promise<Metadata> {
  return buildPrivateMetadata("approvals");
}

interface ApprovalsPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function ApprovalsPage({ params }: ApprovalsPageProps) {
  const session = await getCachedSession();
  if (!session?.user?.id) redirect("/login");
  const currentUserId = session.user.id;

  const { workspaceSlug } = await params;
  const access = await requireWorkspaceAccess(workspaceSlug, currentUserId);

  // Strict server-side authorization guard BEFORE querying any approval queue data!
  // Employees and Guests never receive approval queue records in HTML or RSC payload.
  if (!hasPermission(access, "approvals:view_queue")) {
    return (
      <AccessDeniedCard
        titleKey="accessDeniedTitle"
        descKey="approvalsForbiddenDesc"
        backHref={`/app/${access.workspaceSlug}`}
      />
    );
  }

  await connectToDatabase();

  const [tasks, projects] = await Promise.all([
    TaskModel.find({
      workspaceId: access.workspaceId,
      status: "pending_approval",
      deletedAt: null,
    })
      .sort({ submittedForApprovalAt: 1, updatedAt: -1 })
      .lean(),
    ProjectModel.find({ workspaceId: access.workspaceId, deletedAt: null })
      .select("_id name requireManagerApproval")
      .lean(),
  ]);

  const userIds = new Set<string>();
  for (const t of tasks) {
    t.assigneeIds.forEach((id) => userIds.add(id.toString()));
    if (t.submittedById) userIds.add(t.submittedById.toString());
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
  const projectMap = new Map(projects.map((p) => [p._id.toString(), p.name]));

  return (
    <ApprovalsQueue
      workspaceId={access.workspaceId}
      canApprove={hasPermission(access, "task:approve_or_reject")}
      initialTasks={tasks.map((t) => ({
        id: t._id.toString(),
        projectId: t.projectId.toString(),
        projectName: projectMap.get(t.projectId.toString()) ?? "Project",
        requireManagerApproval: true,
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
        reporter: null,
        submittedBy: t.submittedById ? (userMap.get(t.submittedById.toString()) ?? null) : null,
        submittedForApprovalAt: t.submittedForApprovalAt
          ? t.submittedForApprovalAt.toISOString()
          : null,
        approvedAt: null,
        changeRequestReason: t.changeRequestReason ?? null,
        dueDate: t.dueDate ? t.dueDate.toISOString() : null,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      }))}
    />
  );
}
