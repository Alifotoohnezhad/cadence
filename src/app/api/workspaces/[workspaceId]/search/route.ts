import mongoose from "mongoose";
import { handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { hasPermission } from "@/lib/permissions/rbac";
import { MembershipModel, ProjectModel, TaskModel, UserModel } from "@/models";

interface RouteContext {
  params: Promise<{ workspaceId: string }>;
}

/**
 * Workspace-scoped Global Command Menu (`⌘K`) Search Endpoint.
 */
export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    await connectToDatabase();

    const canViewApprovalQueue = hasPermission(access, "approvals:view_queue");
    const canViewMembers = hasPermission(access, "member:view");
    const canViewEmails = hasPermission(access, "member:view_emails");

    const taskAndClauses: Record<string, unknown>[] = [];
    if (!canViewApprovalQueue) {
      if (access.role === "guest") {
        taskAndClauses.push({ status: { $ne: "pending_approval" } });
      } else {
        const uid = new mongoose.Types.ObjectId(user.id);
        taskAndClauses.push({
          $or: [
            { status: { $ne: "pending_approval" } },
            { assigneeIds: uid },
            { reporterId: uid },
            { submittedById: uid },
          ],
        });
      }
    }
    if (escaped) {
      taskAndClauses.push({
        $or: [
          { title: { $regex: escaped, $options: "i" } },
          { labels: { $regex: escaped, $options: "i" } },
        ],
      });
    }

    const [projects, tasks, memberships] = await Promise.all([
      ProjectModel.find({
        workspaceId: access.workspaceId,
        deletedAt: null,
        ...(escaped ? { name: { $regex: escaped, $options: "i" } } : {}),
      })
        .select("_id name status priority")
        .limit(6)
        .lean(),
      TaskModel.find({
        workspaceId: access.workspaceId,
        deletedAt: null,
        ...(taskAndClauses.length > 0 ? { $and: taskAndClauses } : {}),
      })
        .select("_id projectId title status priority")
        .sort({ updatedAt: -1 })
        .limit(8)
        .lean(),
      canViewMembers
        ? MembershipModel.find({ workspaceId: access.workspaceId }).select("userId role").lean()
        : Promise.resolve([]),
    ]);

    const memberIds = memberships.map((m) => m.userId);
    const users =
      canViewMembers && memberIds.length > 0
        ? await UserModel.find({
            _id: { $in: memberIds },
            ...(escaped
              ? canViewEmails
                ? {
                    $or: [
                      { name: { $regex: escaped, $options: "i" } },
                      { email: { $regex: escaped, $options: "i" } },
                    ],
                  }
                : { name: { $regex: escaped, $options: "i" } }
              : {}),
          })
            .select("_id name email")
            .limit(6)
            .lean()
        : [];

    const roleById = new Map(memberships.map((m) => [m.userId.toString(), m.role]));

    return ok({
      projects: projects.map((p) => ({
        id: p._id.toString(),
        name: p.name,
        status: p.status,
        href: `/app/${access.workspaceSlug}/projects/${p._id.toString()}`,
      })),
      tasks: tasks.map((t) => ({
        id: t._id.toString(),
        title: t.title,
        status: t.status,
        priority: t.priority,
        href: `/app/${access.workspaceSlug}/projects/${t.projectId.toString()}?task=${t._id.toString()}`,
      })),
      members: users.map((u) => {
        const uid = u._id.toString();
        return {
          id: uid,
          name: u.name,
          email: canViewEmails || uid === user.id ? u.email : "",
          role: roleById.get(uid) ?? "member",
          href: `/app/${access.workspaceSlug}/members`,
        };
      }),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
