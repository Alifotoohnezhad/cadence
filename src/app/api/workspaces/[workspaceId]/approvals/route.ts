import { handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { assertPermission, sanitizeUserRefForActor } from "@/lib/permissions/rbac";
import { ProjectModel, TaskModel, UserModel } from "@/models";

interface RouteContext {
  params: Promise<{ workspaceId: string }>;
}

/**
 * Dedicated Manager Approval Queue API Endpoint.
 * Strictly guarded by `approvals:view_queue` (Owner, Admin, Manager, or `canApproveTasks`).
 * Employees and Guests receive 403 FORBIDDEN with zero data leakage.
 */
export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "approvals:view_queue", "APPROVAL_QUEUE_FORBIDDEN");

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
          user.id
        ),
      ])
    );
    const projectMap = new Map(projects.map((p) => [p._id.toString(), p.name]));

    return ok({
      count: tasks.length,
      tasks: tasks.map((t) => ({
        id: t._id.toString(),
        projectId: t.projectId.toString(),
        projectName: projectMap.get(t.projectId.toString()) ?? "Project",
        title: t.title,
        description: t.description ?? "",
        status: t.status,
        priority: t.priority,
        version: t.version ?? 1,
        subtasks: (t.subtasks ?? []).map((s) => ({ title: s.title, completed: s.completed })),
        assignees: t.assigneeIds
          .map((id) => userMap.get(id.toString()))
          .filter((v): v is NonNullable<typeof v> => Boolean(v)),
        submittedBy: t.submittedById ? (userMap.get(t.submittedById.toString()) ?? null) : null,
        submittedForApprovalAt: t.submittedForApprovalAt
          ? t.submittedForApprovalAt.toISOString()
          : null,
        changeRequestReason: t.changeRequestReason ?? null,
        dueDate: t.dueDate ? t.dueDate.toISOString() : null,
        updatedAt: t.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
