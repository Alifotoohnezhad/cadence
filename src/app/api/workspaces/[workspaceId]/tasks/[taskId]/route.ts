import mongoose from "mongoose";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { dispatchLocalizedEmailEvent, getAppBaseUrl } from "@/lib/email/email.service";
import {
  assertCanTransitionTaskStatus,
  assertPermission,
  canViewApprovalReason,
  canViewTaskItem,
  hasPermission,
  sanitizeUserRefForActor,
} from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import {
  ActivityLogModel,
  CommentModel,
  MembershipModel,
  NotificationModel,
  ProjectModel,
  TaskModel,
  UserModel,
} from "@/models";
import { updateTaskSchema } from "@/features/tasks/validations/task.schema";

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
    }).lean();

    if (!task) {
      throw new AppError("TASK_NOT_FOUND", "Task not found in this workspace.", 404);
    }

    const taskScope = {
      status: task.status,
      assigneeIds: task.assigneeIds.map((id) => id.toString()),
      reporterId: task.reporterId?.toString() ?? null,
      submittedById: task.submittedById?.toString() ?? null,
    };

    if (!canViewTaskItem(access, taskScope, user.id)) {
      throw new AppError(
        "APPROVAL_QUEUE_FORBIDDEN",
        "You do not have permission to view this pending approval request.",
        403
      );
    }

    const canViewActivities = access.role !== "guest";

    const [project, comments, activities] = await Promise.all([
      ProjectModel.findOne({ _id: task.projectId, workspaceId: access.workspaceId })
        .select("_id name requireManagerApproval")
        .lean(),
      CommentModel.find({
        workspaceId: access.workspaceId,
        taskId: task._id,
        deletedAt: null,
      })
        .sort({ createdAt: 1 })
        .limit(100)
        .lean(),
      canViewActivities
        ? ActivityLogModel.find({
            workspaceId: access.workspaceId,
            entityType: "task",
            entityId: task._id,
          })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean()
        : Promise.resolve([]),
    ]);

    const userIds = new Set<string>([
      task.reporterId.toString(),
      ...task.assigneeIds.map((id) => id.toString()),
      ...comments.map((c) => c.authorId.toString()),
      ...activities.map((a) => a.actorId.toString()),
    ]);
    if (task.submittedById) userIds.add(task.submittedById.toString());
    if (task.approvedById) userIds.add(task.approvedById.toString());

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

    return ok({
      task: {
        id: task._id.toString(),
        projectId: task.projectId.toString(),
        projectName: project?.name ?? "Project",
        requireManagerApproval: project?.requireManagerApproval ?? true,
        title: task.title,
        description: task.description ?? "",
        status: task.status,
        priority: task.priority,
        position: task.position,
        version: task.version ?? 1,
        labels: task.labels ?? [],
        subtasks: (task.subtasks ?? []).map((st) => ({
          title: st.title,
          completed: st.completed,
        })),
        assignees: task.assigneeIds
          .map((id) => userMap.get(id.toString()))
          .filter((v): v is NonNullable<typeof v> => Boolean(v)),
        reporter: userMap.get(task.reporterId.toString()) ?? null,
        submittedBy: task.submittedById ? (userMap.get(task.submittedById.toString()) ?? null) : null,
        submittedForApprovalAt: task.submittedForApprovalAt
          ? task.submittedForApprovalAt.toISOString()
          : null,
        approvedBy: task.approvedById ? (userMap.get(task.approvedById.toString()) ?? null) : null,
        approvedAt: task.approvedAt ? task.approvedAt.toISOString() : null,
        changeRequestReason: canViewApprovalReason(access, taskScope, user.id)
          ? (task.changeRequestReason ?? null)
          : null,
        dueDate: task.dueDate ? task.dueDate.toISOString() : null,
        createdAt: task.createdAt.toISOString(),
        updatedAt: task.updatedAt.toISOString(),
      },
      comments: comments.map((c) => ({
        id: c._id.toString(),
        content: c.content,
        author: userMap.get(c.authorId.toString()) ?? { id: c.authorId.toString(), name: "Member", email: "", image: null },
        createdAt: c.createdAt.toISOString(),
      })),
      activities: activities.map((a) => ({
        id: a._id.toString(),
        action: a.action,
        actor: userMap.get(a.actorId.toString()) ?? { id: a.actorId.toString(), name: "Member", email: "", image: null },
        metadata: a.metadata ?? {},
        createdAt: a.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId, taskId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "task:work");

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      throw new AppError("INVALID_ID", "Invalid task identifier.", 400);
    }

    const parsed = updateTaskSchema.parse(await request.json());
    await connectToDatabase();

    const existing = await TaskModel.findOne({
      _id: taskId,
      workspaceId: access.workspaceId,
      deletedAt: null,
    });

    if (!existing) {
      throw new AppError("TASK_NOT_FOUND", "Task not found in this workspace.", 404);
    }

    if (parsed.expectedVersion && (existing.version ?? 1) !== parsed.expectedVersion) {
      throw new AppError(
        "VERSION_CONFLICT",
        "This task was modified by another teammate. Refresh and try again.",
        409
      );
    }

    const project = await ProjectModel.findOne({
      _id: existing.projectId,
      workspaceId: access.workspaceId,
    }).lean();

    const previousAssigneeIds = new Set(existing.assigneeIds.map((id) => id.toString()));
    const previousStatus = existing.status;
    let newlyAddedAssigneeIds: string[] = [];

    if (parsed.assigneeIds !== undefined) {
      if (!hasPermission(access, "task:create_and_assign")) {
        throw new AppError(
          "FORBIDDEN",
          "Your role cannot reassign tasks to other employees.",
          403
        );
      }
      const uniqueAssignees = Array.from(new Set(parsed.assigneeIds));
      if (uniqueAssignees.length > 0) {
        const count = await MembershipModel.countDocuments({
          workspaceId: access.workspaceId,
          userId: { $in: uniqueAssignees },
        });
        if (count !== uniqueAssignees.length) {
          throw new AppError("INVALID_ASSIGNEE", "Assignees must belong to this workspace.", 400);
        }
      }
      newlyAddedAssigneeIds = uniqueAssignees.filter(
        (id) => !previousAssigneeIds.has(id) && id !== user.id
      );
      existing.assigneeIds = uniqueAssignees.map((id) => new mongoose.Types.ObjectId(id));
    }

    if (parsed.status !== undefined && parsed.status !== existing.status) {
      assertCanTransitionTaskStatus({
        actor: access,
        nextStatus: parsed.status,
        requireManagerApproval: project?.requireManagerApproval ?? true,
      });

      existing.status = parsed.status;
      if (parsed.status === "pending_approval") {
        existing.submittedForApprovalAt = new Date();
        existing.submittedById = new mongoose.Types.ObjectId(user.id);
        existing.changeRequestReason = null;
      } else if (parsed.status === "done") {
        existing.approvedAt = new Date();
        existing.approvedById = new mongoose.Types.ObjectId(user.id);
      }
    }

    if (parsed.title !== undefined) existing.title = parsed.title;
    if (parsed.description !== undefined) existing.description = parsed.description ?? "";
    if (parsed.priority !== undefined) existing.priority = parsed.priority;
    if (parsed.labels !== undefined) existing.labels = parsed.labels;
    if (parsed.subtasks !== undefined) existing.subtasks = parsed.subtasks;
    if (parsed.dueDate !== undefined) {
      existing.dueDate = parsed.dueDate ? new Date(parsed.dueDate) : undefined;
    }

    existing.version = (existing.version ?? 1) + 1;
    await existing.save();

    if (newlyAddedAssigneeIds.length > 0) {
      const reassignedUsers = await UserModel.find({ _id: { $in: newlyAddedAssigneeIds } })
        .select("_id email")
        .lean();
      const taskUrl = `${getAppBaseUrl()}/app/${access.workspaceSlug}/projects/${existing.projectId.toString()}?task=${existing._id.toString()}`;
      for (const r of reassignedUsers) {
        dispatchLocalizedEmailEvent({
          type: "task_reassigned",
          idempotencyKey: `task-reassigned:${existing._id.toString()}:v${existing.version}:${r._id.toString()}`,
          recipientEmail: r.email,
          recipientUserId: r._id.toString(),
          taskTitle: existing.title,
          taskSummary: existing.description ?? undefined,
          workspaceName: access.workspaceName,
          assignedByName: user.name,
          priority: existing.priority,
          dueDate: existing.dueDate ? existing.dueDate.toISOString().slice(0, 10) : null,
          taskUrl,
        });
      }
    }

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
            title: `${user.name} submitted "${existing.title}" for manager approval`,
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
            idempotencyKey: `task-pending:${existing._id.toString()}:v${existing.version}:${r._id.toString()}`,
            recipientEmail: r.email,
            recipientUserId: r._id.toString(),
            taskTitle: existing.title,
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
      entityId: existing._id,
      action: "task.updated",
      metadata: { status: existing.status, priority: existing.priority, version: existing.version },
    });

    return ok({
      task: {
        id: existing._id.toString(),
        title: existing.title,
        status: existing.status,
        priority: existing.priority,
        version: existing.version,
        updatedAt: existing.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId, taskId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "task:create_and_assign");

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      throw new AppError("INVALID_ID", "Invalid task identifier.", 400);
    }

    await connectToDatabase();
    const deleted = await TaskModel.findOneAndUpdate(
      { _id: taskId, workspaceId: access.workspaceId, deletedAt: null },
      { $set: { deletedAt: new Date() } },
      { new: true }
    ).lean();

    if (!deleted) {
      throw new AppError("TASK_NOT_FOUND", "Task not found in this workspace.", 404);
    }

    await ActivityLogModel.create({
      workspaceId: access.workspaceId,
      actorId: user.id,
      entityType: "task",
      entityId: deleted._id,
      action: "task.deleted",
      metadata: { title: deleted.title },
    });

    return ok({ deleted: true, id: deleted._id.toString() });
  } catch (error) {
    return handleApiError(error);
  }
}
