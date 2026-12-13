import mongoose from "mongoose";
import { z } from "zod";
import { handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { hasPermission } from "@/lib/permissions/rbac";
import { NotificationModel } from "@/models";

interface RouteContext {
  params: Promise<{ workspaceId: string }>;
}

const markReadSchema = z.object({
  notificationId: z.string().optional(),
  markAll: z.boolean().optional(),
});

export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get("unreadOnly") === "true";

    const canViewApprovalQueue = hasPermission(access, "approvals:view_queue");
    const filter: Record<string, unknown> = {
      workspaceId: access.workspaceId,
      recipientId: user.id,
      ...(!canViewApprovalQueue ? { type: { $ne: "task_submitted_for_approval" } } : {}),
    };
    if (unreadOnly) {
      filter.readAt = null;
    }

    const [notifications, unreadCount] = await Promise.all([
      NotificationModel.find(filter).sort({ createdAt: -1 }).limit(50).lean(),
      NotificationModel.countDocuments({
        workspaceId: access.workspaceId,
        recipientId: user.id,
        readAt: null,
        ...(!canViewApprovalQueue ? { type: { $ne: "task_submitted_for_approval" } } : {}),
      }),
    ]);

    return ok({
      unreadCount,
      notifications: notifications.map((n) => ({
        id: n._id.toString(),
        type: n.type,
        title: n.title,
        body: n.body ?? "",
        linkUrl: n.linkUrl ?? null,
        isRead: Boolean(n.readAt),
        createdAt: n.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    const parsed = markReadSchema.parse(await request.json());
    await connectToDatabase();

    if (parsed.markAll) {
      await NotificationModel.updateMany(
        { workspaceId: access.workspaceId, recipientId: user.id, readAt: null },
        { $set: { readAt: new Date() } }
      );
      return ok({ markedAll: true });
    }

    if (parsed.notificationId && mongoose.Types.ObjectId.isValid(parsed.notificationId)) {
      await NotificationModel.updateOne(
        { _id: parsed.notificationId, workspaceId: access.workspaceId, recipientId: user.id },
        { $set: { readAt: new Date() } }
      );
    }

    return ok({ updated: true });
  } catch (error) {
    return handleApiError(error);
  }
}
