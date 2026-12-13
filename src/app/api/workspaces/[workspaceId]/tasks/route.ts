import mongoose from "mongoose";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { dispatchLocalizedEmailEvent, getAppBaseUrl } from "@/lib/email/email.service";
import {
  assertCanTransitionTaskStatus,
  assertPermission,
  canViewApprovalReason,
  hasPermission,
  sanitizeUserRefForActor,
} from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import {
  ActivityLogModel,
  MembershipModel,
  NotificationModel,
  ProjectModel,
  TaskModel,
  UserModel,
} from "@/models";
import { createTaskSchema } from "@/features/tasks/validations/task.schema";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/types/domain";

interface RouteContext {
  params: Promise<{ workspaceId: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "";
    const priority = searchParams.get("priority")?.trim() || "";
    const assignee = searchParams.get("assignee")?.trim() || "";
    const search = searchParams.get("search")?.trim() || "";
    const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || "50") || 50));

    const canViewApprovalQueue = hasPermission(access, "approvals:view_queue");

    // Prevent non-approvers from querying the Manager Approval Queue via query param manipulation
    if (status === "pending_approval" && !canViewApprovalQueue && assignee !== "me") {
      throw new AppError(
        "APPROVAL_QUEUE_FORBIDDEN",
        "Only authorized managers can access the workspace approval queue.",
        403
      );
    }

    const andClauses: Record<string, unknown>[] = [];
    const filter: Record<string, unknown> = {
      workspaceId: access.workspaceId,
      deletedAt: null,
    };

    if (projectId && mongoose.Types.ObjectId.isValid(projectId)) {
      filter.projectId = projectId;
    }
    if (status && (TASK_STATUSES as readonly string[]).includes(status)) {
      filter.status = status;
    }
    if (priority && (TASK_PRIORITIES as readonly string[]).includes(priority)) {
      filter.priority = priority;
    }
    if (assignee === "me") {
      filter.assigneeIds = user.id;
    } else if (assignee && mongoose.Types.ObjectId.isValid(assignee)) {
      filter.assigneeIds = assignee;
    }

    // Enforce Approval Queue confidentiality at the MongoDB query layer
    if (!canViewApprovalQueue) {
      if (access.role === "guest") {
        andClauses.push({ status: { $ne: "pending_approval" } });
      } else {
        const userObjectId = new mongoose.Types.ObjectId(user.id);
        andClauses.push({
          $or: [
            { status: { $ne: "pending_approval" } },
            { assigneeIds: userObjectId },
            { reporterId: userObjectId },
            { submittedById: userObjectId },
          ],
        });
      }
    }

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      andClauses.push({
        $or: [
          { title: { $regex: escaped, $options: "i" } },
          { description: { $regex: escaped, $options: "i" } },
          { labels: { $regex: escaped, $options: "i" } },
        ],
      });
    }

    if (andClauses.length > 0) {
      filter.$and = andClauses;
    }

    const [tasks, total, projects] = await Promise.all([
      TaskModel.find(filter)
        .sort({ position: 1, updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      TaskModel.countDocuments(filter),
      ProjectModel.find({ workspaceId: access.workspaceId, deletedAt: null })
        .select("_id name requireManagerApproval")
        .lean(),
    ]);

    const userIdSet = new Set<string>();
    for (const t of tasks) {
      t.assigneeIds.forEach((id) => userIdSet.add(id.toString()));
      userIdSet.add(t.reporterId.toString());
      if (t.submittedById) userIdSet.add(t.submittedById.toString());
    }

    const users = await UserModel.find({ _id: { $in: Array.from(userIdSet) } })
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
    const projectMap = new Map(
      projects.map((p) => [
        p._id.toString(),
        { id: p._id.toString(), name: p.name, requireManagerApproval: p.requireManagerApproval },
      ])
    );

    return ok({
      tasks: tasks.map((t) => ({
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
        subtasks: (t.subtasks ?? []).map((st) => ({
          title: st.title,
          completed: st.completed,
        })),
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
          user.id
        )
          ? (t.changeRequestReason ?? null)
          : null,
        dueDate: t.dueDate ? t.dueDate.toISOString() : null,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "task:create_and_assign");

    const parsed = createTaskSchema.parse(await request.json());
    await connectToDatabase();

    // Enforce Tenant Isolation: Project MUST belong to the active workspace
    const project = await ProjectModel.findOne({
      _id: parsed.projectId,
      workspaceId: access.workspaceId,
      deletedAt: null,
    }).lean();

    if (!project) {
      throw new AppError("PROJECT_NOT_FOUND", "Target project does not belong to this workspace.", 404);
    }

    assertCanTransitionTaskStatus({
      actor: access,
      nextStatus: parsed.status,
      requireManagerApproval: project.requireManagerApproval,
    });

    // Enforce Tenant Isolation: All assignees MUST be active members of the same workspace
    const uniqueAssigneeIds = Array.from(new Set(parsed.assigneeIds));
    if (uniqueAssigneeIds.length > 0) {
      const validMembers = await MembershipModel.countDocuments({
        workspaceId: access.workspaceId,
        userId: { $in: uniqueAssigneeIds },
      });
      if (validMembers !== uniqueAssigneeIds.length) {
        throw new AppError(
          "INVALID_ASSIGNEE",
          "One or more assignees are not active members of this workspace.",
          400
        );
      }
    }

    const lastInColumn = await TaskModel.findOne({
      workspaceId: access.workspaceId,
      projectId: project._id,
      status: parsed.status,
      deletedAt: null,
    })
      .sort({ position: -1 })
      .select("position")
      .lean();

    const task = await TaskModel.create({
      workspaceId: access.workspaceId,
      projectId: project._id,
      title: parsed.title,
      description: parsed.description,
      status: parsed.status,
      priority: parsed.priority,
      assigneeIds: uniqueAssigneeIds,
      reporterId: user.id,
      dueDate: parsed.dueDate ? new Date(parsed.dueDate) : undefined,
      labels: parsed.labels,
      subtasks: parsed.subtasks,
      position: (lastInColumn?.position ?? -1) + 1,
      version: 1,
    });

    if (uniqueAssigneeIds.length > 0) {
      const recipients = uniqueAssigneeIds.filter((id) => id !== user.id);
      if (recipients.length > 0) {
        await NotificationModel.insertMany(
          recipients.map((recipientId) => ({
            workspaceId: access.workspaceId,
            recipientId,
            actorId: user.id,
            type: "task_assigned" as const,
            title: `${user.name} assigned you "${task.title}"`,
            body: `Project: ${project.name}`,
            linkUrl: `/app/${access.workspaceSlug}/projects/${project._id.toString()}`,
          }))
        );

        // Dispatch recipient-localized transactional emails asynchronously AFTER DB commit
        const recipientUsers = await UserModel.find({ _id: { $in: recipients } })
          .select("_id email")
          .lean();
        const taskUrl = `${getAppBaseUrl()}/app/${access.workspaceSlug}/projects/${project._id.toString()}?task=${task._id.toString()}`;
        for (const r of recipientUsers) {
          dispatchLocalizedEmailEvent({
            type: "task_assigned",
            idempotencyKey: `task-assigned:${task._id.toString()}:${r._id.toString()}`,
            recipientEmail: r.email,
            recipientUserId: r._id.toString(),
            taskTitle: task.title,
            taskSummary: task.description ?? undefined,
            workspaceName: access.workspaceName,
            assignedByName: user.name,
            priority: task.priority,
            dueDate: task.dueDate ? task.dueDate.toISOString().slice(0, 10) : null,
            taskUrl,
          });
        }
      }
    }

    await ActivityLogModel.create({
      workspaceId: access.workspaceId,
      actorId: user.id,
      entityType: "task",
      entityId: task._id,
      action: "task.created",
      metadata: { title: task.title, projectId: project._id.toString(), priority: task.priority },
    });

    return ok(
      {
        task: {
          id: task._id.toString(),
          projectId: project._id.toString(),
          title: task.title,
          status: task.status,
          priority: task.priority,
          position: task.position,
          version: task.version,
        },
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
