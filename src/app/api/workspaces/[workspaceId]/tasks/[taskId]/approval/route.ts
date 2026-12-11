import mongoose from "mongoose";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { dispatchLocalizedEmailEvent, getAppBaseUrl } from "@/lib/email/email.service";
import { assertPermission } from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { ActivityLogModel, NotificationModel, TaskModel, UserModel } from "@/models";
import { approvalDecisionSchema } from "@/features/tasks/validations/task.schema";

interface RouteContext {
  params: Promise<{ workspaceId: string; taskId: string }>;
}

/**
 * Manager Task Approval Workflow Endpoint:
 * - Requires `task:approve_or_reject` (Owner, Admin, Manager, or `canApproveTasks` override)
 * - Approve -> transitions `pending_approval` to `done`
 * - Request Changes -> transitions `pending_approval` back to `in_progress` with reason
 */
export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId, taskId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "task:approve_or_reject");

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      throw new AppError("INVALID_ID", "Invalid task identifier.", 400);
    }

    const parsed = approvalDecisionSchema.parse(await request.json());
    await connectToDatabase();

    const task = await TaskModel.findOne({
      _id: taskId,
      workspaceId: access.workspaceId,
      deletedAt: null,
    });

    if (!task) {
      throw new AppError("TASK_NOT_FOUND", "Task not found in this workspace.", 404);
    }

    if (task.status !== "pending_approval") {
      throw new AppError(
        "INVALID_STATE",
        "Only tasks in 'pending_approval' can be reviewed by a manager.",
        409
      );
    }

    const now = new Date();
    const notifyTargetIds = Array.from(
      new Set([
        ...task.assigneeIds.map((id) => id.toString()),
        ...(task.submittedById ? [task.submittedById.toString()] : []),
      ])
    ).filter((id) => id !== user.id);

    if (parsed.decision === "approve") {
      task.status = "done";
      task.approvedAt = now;
      task.approvedById = new mongoose.Types.ObjectId(user.id);
      task.changeRequestReason = null;
      task.version = (task.version ?? 1) + 1;
      await task.save();

      if (notifyTargetIds.length > 0) {
        await NotificationModel.insertMany(
          notifyTargetIds.map((recipientId) => ({
            workspaceId: access.workspaceId,
            recipientId,
            actorId: user.id,
            type: "task_approved" as const,
            title: `${user.name} approved "${task.title}"`,
            body: "Task moved to Done.",
            linkUrl: `/app/${access.workspaceSlug}/projects/${task.projectId.toString()}`,
          }))
        );
      }

      await ActivityLogModel.create({
        workspaceId: access.workspaceId,
        actorId: user.id,
        entityType: "task",
        entityId: task._id,
        action: "task.approved",
        metadata: { title: task.title },
      });

      if (notifyTargetIds.length > 0) {
        const recipients = await UserModel.find({ _id: { $in: notifyTargetIds } })
          .select("_id email")
          .lean();
        const taskUrl = `${getAppBaseUrl()}/app/${access.workspaceSlug}/projects/${task.projectId.toString()}?task=${task._id.toString()}`;
        for (const r of recipients) {
          dispatchLocalizedEmailEvent({
            type: "task_approved",
            idempotencyKey: `task-approved:${task._id.toString()}:v${task.version}:${r._id.toString()}`,
            recipientEmail: r.email,
            recipientUserId: r._id.toString(),
            taskTitle: task.title,
            workspaceName: access.workspaceName,
            approvedByName: user.name,
            taskUrl,
          });
        }
      }
    } else {
      task.status = "in_progress";
      task.changeRequestedAt = now;
      task.changeRequestedById = new mongoose.Types.ObjectId(user.id);
      task.changeRequestReason = parsed.reason ?? "";
      task.version = (task.version ?? 1) + 1;
      await task.save();

      if (notifyTargetIds.length > 0) {
        await NotificationModel.insertMany(
          notifyTargetIds.map((recipientId) => ({
            workspaceId: access.workspaceId,
            recipientId,
            actorId: user.id,
            type: "task_changes_requested" as const,
            title: `${user.name} requested changes on "${task.title}"`,
            body: parsed.reason,
            linkUrl: `/app/${access.workspaceSlug}/projects/${task.projectId.toString()}`,
          }))
        );
      }

      await ActivityLogModel.create({
        workspaceId: access.workspaceId,
        actorId: user.id,
        entityType: "task",
        entityId: task._id,
        action: "task.changes_requested",
        metadata: { title: task.title, reason: parsed.reason },
      });

      if (notifyTargetIds.length > 0) {
        const recipients = await UserModel.find({ _id: { $in: notifyTargetIds } })
          .select("_id email")
          .lean();
        const taskUrl = `${getAppBaseUrl()}/app/${access.workspaceSlug}/projects/${task.projectId.toString()}?task=${task._id.toString()}`;
        for (const r of recipients) {
          dispatchLocalizedEmailEvent({
            type: "task_rejected",
            idempotencyKey: `task-rejected:${task._id.toString()}:v${task.version}:${r._id.toString()}`,
            recipientEmail: r.email,
            recipientUserId: r._id.toString(),
            taskTitle: task.title,
            workspaceName: access.workspaceName,
            reviewerName: user.name,
            reason: parsed.reason,
            taskUrl,
          });
        }
      }
    }

    return ok({
      task: {
        id: task._id.toString(),
        status: task.status,
        version: task.version,
        changeRequestReason: task.changeRequestReason ?? null,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
