import mongoose from "mongoose";
import { handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { assertPermission, hasPermission } from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { ActivityLogModel, ProjectModel, TaskModel } from "@/models";
import { createProjectSchema } from "@/features/workspaces/validations/workspace.schema";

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
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "";
    const priority = searchParams.get("priority")?.trim() || "";
    const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || "24") || 24));

    const filter: Record<string, unknown> = {
      workspaceId: access.workspaceId,
      deletedAt: null,
    };

    if (status && ["planning", "active", "on_hold", "completed", "archived"].includes(status)) {
      filter.status = status;
    }
    if (priority && ["low", "medium", "high", "urgent"].includes(priority)) {
      filter.priority = priority;
    }
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { description: { $regex: escaped, $options: "i" } },
      ];
    }

    const [projects, total, taskStats] = await Promise.all([
      ProjectModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ProjectModel.countDocuments(filter),
      TaskModel.aggregate<{ _id: mongoose.Types.ObjectId; total: number; done: number; pending: number }>([
        {
          $match: {
            workspaceId: new mongoose.Types.ObjectId(access.workspaceId),
            deletedAt: null,
          },
        },
        {
          $group: {
            _id: "$projectId",
            total: { $sum: 1 },
            done: { $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] } },
            pending: { $sum: { $cond: [{ $eq: ["$status", "pending_approval"] }, 1, 0] } },
          },
        },
      ]),
    ]);

    const statMap = new Map(taskStats.map((s) => [s._id.toString(), s]));
    const canViewApprovalQueue = hasPermission(access, "approvals:view_queue");

    return ok({
      projects: projects.map((p) => {
        const stats = statMap.get(p._id.toString());
        return {
          id: p._id.toString(),
          name: p.name,
          description: p.description ?? "",
          status: p.status,
          priority: p.priority,
          requireManagerApproval: p.requireManagerApproval,
          dueDate: p.dueDate ? p.dueDate.toISOString() : null,
          createdAt: p.createdAt.toISOString(),
          taskCount: stats?.total ?? 0,
          doneCount: stats?.done ?? 0,
          pendingApprovalCount: canViewApprovalQueue ? (stats?.pending ?? 0) : 0,
        };
      }),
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

    assertPermission(access, "project:create");

    const body = await request.json();
    const parsed = createProjectSchema.parse(body);

    await connectToDatabase();

    const project = await ProjectModel.create({
      workspaceId: access.workspaceId,
      name: parsed.name,
      description: parsed.description,
      ownerId: user.id,
      memberIds: [user.id],
      status: "active",
      priority: parsed.priority,
      requireManagerApproval: parsed.requireManagerApproval,
    });

    await ActivityLogModel.create({
      workspaceId: access.workspaceId,
      actorId: user.id,
      entityType: "project",
      entityId: project._id,
      action: "project.created",
      metadata: { name: project.name, requireManagerApproval: project.requireManagerApproval },
    });

    return ok(
      {
        project: {
          id: project._id.toString(),
          name: project.name,
          description: project.description ?? "",
          status: project.status,
          priority: project.priority,
          requireManagerApproval: project.requireManagerApproval,
          dueDate: project.dueDate ? project.dueDate.toISOString() : null,
          createdAt: project.createdAt.toISOString(),
          taskCount: 0,
          doneCount: 0,
          pendingApprovalCount: 0,
        },
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
