import mongoose from "mongoose";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import {
  assertPermission,
  canViewTaskItem,
  sanitizeUserRefForActor,
} from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import {
  ActivityLogModel,
  CommentModel,
  MembershipModel,
  NotificationModel,
  TaskModel,
  UserModel,
} from "@/models";
import { createCommentSchema } from "@/features/tasks/validations/task.schema";

interface RouteContext {
  params: Promise<{ workspaceId: string; taskId: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId, taskId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      throw new AppError("INVALID_ID", "Invalid task identifier.", 400);
    }

    await connectToDatabase();
    const task = await TaskModel.findOne({
      _id: taskId,
      workspaceId: access.workspaceId,
      deletedAt: null,
    })
      .select("_id status assigneeIds reporterId submittedById")
      .lean();

    if (!task) {
      throw new AppError("TASK_NOT_FOUND", "Task not found in this workspace.", 404);
    }

    if (
      !canViewTaskItem(
        access,
        {
          status: task.status,
          assigneeIds: task.assigneeIds.map((id) => id.toString()),
          reporterId: task.reporterId?.toString() ?? null,
          submittedById: task.submittedById?.toString() ?? null,
        },
        user.id
      )
    ) {
      throw new AppError("APPROVAL_QUEUE_FORBIDDEN", "Access to this task is restricted.", 403);
    }

    const comments = await CommentModel.find({
      workspaceId: access.workspaceId,
      taskId: task._id,
      deletedAt: null,
    })
      .sort({ createdAt: 1 })
      .limit(100)
      .lean();

    const authorIds = Array.from(new Set(comments.map((c) => c.authorId.toString())));
    const users = await UserModel.find({ _id: { $in: authorIds } })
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

    return ok({
      comments: comments.map((c) => ({
        id: c._id.toString(),
        content: c.content,
        author: userMap.get(c.authorId.toString()) ?? { id: c.authorId.toString(), name: "Member", email: "", image: null },
        createdAt: c.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId, taskId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "comment:create");

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      throw new AppError("INVALID_ID", "Invalid task identifier.", 400);
    }

    const parsed = createCommentSchema.parse(await request.json());
    await connectToDatabase();

    const task = await TaskModel.findOne({
      _id: taskId,
      workspaceId: access.workspaceId,
      deletedAt: null,
    }).lean();

    if (!task) {
      throw new AppError("TASK_NOT_FOUND", "Task not found in this workspace.", 404);
    }

    const validMentions =
      parsed.mentionUserIds.length > 0
        ? (
            await MembershipModel.find({
              workspaceId: access.workspaceId,
              userId: { $in: parsed.mentionUserIds },
            })
              .select("userId")
              .lean()
          ).map((m) => m.userId)
        : [];

    const comment = await CommentModel.create({
      workspaceId: access.workspaceId,
      taskId: task._id,
      authorId: user.id,
      content: parsed.content,
      mentionUserIds: validMentions,
    });

    const notifyIds = Array.from(
      new Set([
        ...validMentions.map((id) => id.toString()),
        ...task.assigneeIds.map((id) => id.toString()),
      ])
    ).filter((id) => id !== user.id);

    if (notifyIds.length > 0) {
      await NotificationModel.insertMany(
        notifyIds.map((recipientId) => ({
          workspaceId: access.workspaceId,
          recipientId,
          actorId: user.id,
          type: "comment_mention" as const,
          title: `${user.name} commented on "${task.title}"`,
          body: parsed.content.slice(0, 140),
          linkUrl: `/app/${access.workspaceSlug}/projects/${task.projectId.toString()}`,
        }))
      );
    }

    await ActivityLogModel.create({
      workspaceId: access.workspaceId,
      actorId: user.id,
      entityType: "task",
      entityId: task._id,
      action: "task.commented",
      metadata: { commentId: comment._id.toString() },
    });

    return ok(
      {
        comment: {
          id: comment._id.toString(),
          content: comment.content,
          author: { id: user.id, name: user.name, email: user.email, image: user.image ?? null },
          createdAt: comment.createdAt.toISOString(),
        },
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
