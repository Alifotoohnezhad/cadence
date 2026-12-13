import mongoose from "mongoose";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { dispatchLocalizedEmailEvent, getAppBaseUrl } from "@/lib/email/email.service";
import { assertCanTransitionTaskStatus, assertPermission } from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import {
  ActivityLogModel,
  MembershipModel,
  NotificationModel,
  ProjectModel,
  TaskModel,
  UserModel,
} from "@/models";
import { moveTaskSchema } from "@/features/tasks/validations/task.schema";

interface RouteContext {
  params: Promise<{ workspaceId: string; taskId: string }>;
}

/**
 * Kanban Drag & Drop endpoint:
 * - Enforces tenant isolation (`workspaceId`)
 * - Enforces Manager Approval Gate (`assertCanTransitionTaskStatus`)
 * - Supports optimistic concurrency (`expectedVersion`)
 */
export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId, taskId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "task:work");

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      throw new AppError("INVALID_ID", "Invalid task identifier.", 400);
    }

    const parsed = moveTaskSchema.parse(await request.json());
    await connectToDatabase();

    const task = await TaskModel.findOne({
      _id: taskId,
      workspaceId: access.workspaceId,
      deletedAt: null,
    });

    if (!task) {
      throw new AppError("TASK_NOT_FOUND", "Task not found in this workspace.", 404);
    }

    if (parsed.expectedVersion && (task.version ?? 1) !== parsed.expectedVersion) {
      throw new AppError("VERSION_CONFLICT", "Task was updated concurrently. Syncing board.", 409);
    }

    const project = await ProjectModel.findOne({
      _id: task.projectId,
      workspaceId: access.workspaceId,
    }).lean();

    assertCanTransitionTaskStatus({
      actor: access,
      nextStatus: parsed.status,
      requireManagerApproval: project?.requireManagerApproval ?? true,
    });

    const previousStatus = task.status;
    task.status = parsed.status;
    task.position = parsed.position;
    task.version = (task.version ?? 1) + 1;

    if (parsed.status === "pending_approval" && previousStatus !== "pending_approval") {
      task.submittedForApprovalAt = new Date();
      task.submittedById = new mongoose.Types.ObjectId(user.id);
      task.changeRequestReason = null;
    } else if (parsed.status === "done") {
      task.approvedAt = new Date();
      task.approvedById = new mongoose.Types.ObjectId(user.id);
    }

    await task.save();

    // Persist deterministic sequential ordering (0, 1, 2, ...) in target column
    const targetSiblings = await TaskModel.find({
      workspaceId: access.workspaceId,
      projectId: task.projectId,
      status: parsed.status,
      deletedAt: null,
      _id: { $ne: task._id },
    })
      .sort({ position: 1, updatedAt: -1 })
      .select("_id")
      .lean();

    const orderedIds = targetSiblings.map((s) => s._id);
    const clampedIndex = Math.max(0, Math.min(parsed.position, orderedIds.length));
    orderedIds.splice(clampedIndex, 0, task._id);

    if (orderedIds.length > 0) {
      await TaskModel.bulkWrite(
        orderedIds.map((id, idx) => ({
          updateOne: {
            filter: { _id: id, workspaceId: access.workspaceId },
            update: { $set: { position: idx } },
          },
        }))
      );
    }
    task.position = clampedIndex;

    if (parsed.status === "pending_approval" && previousStatus !== "pending_approval") {
      const approvers = await MembershipModel.find({
        workspaceId: access.workspaceId,
        $or: [
          { role: { $in: ["owner", "admin", "manager"] } },
          { "customPermissions.canApproveTasks": true },
        ],
      })
        .select("userId")
        .lean();

      const recipientIds = approvers
        .map((m) => m.userId.toString())
        .filter((id) => id !== user.id);

      if (recipientIds.length > 0) {
        await NotificationModel.insertMany(
          recipientIds.map((recipientId) => ({
            workspaceId: access.workspaceId,
            recipientId,
            actorId: user.id,
            type: "task_submitted_for_approval" as const,
            title: `${user.name} submitted "${task.title}" for approval`,
            linkUrl: `/app/${access.workspaceSlug}/approvals`,
          }))
        );

        const approverUsers = await UserModel.find({ _id: { $in: recipientIds } })
          .select("_id email")
          .lean();
        const approvalsUrl = `${getAppBaseUrl()}/app/${access.workspaceSlug}/approvals`;
        for (const r of approverUsers) {
          dispatchLocalizedEmailEvent({
            type: "task_pending_approval",
            idempotencyKey: `task-pending:${task._id.toString()}:v${task.version}:${r._id.toString()}`,
            recipientEmail: r.email,
            recipientUserId: r._id.toString(),
            taskTitle: task.title,
            workspaceName: access.workspaceName,
            submittedByName: user.name,
            approvalsUrl,
          });
        }
      }
    }

    await ActivityLogModel.create({
      workspaceId: access.workspaceId,
      actorId: user.id,
      entityType: "task",
      entityId: task._id,
      action: "task.moved",
      metadata: { from: previousStatus, to: parsed.status, position: parsed.position },
    });

    return ok({
      task: {
        id: task._id.toString(),
        status: task.status,
        position: task.position,
        version: task.version,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
