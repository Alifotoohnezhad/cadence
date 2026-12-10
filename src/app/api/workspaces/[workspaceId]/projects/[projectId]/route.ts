import mongoose from "mongoose";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { assertPermission } from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { ActivityLogModel, ProjectModel, TaskModel } from "@/models";
import { updateProjectSchema } from "@/features/tasks/validations/task.schema";

interface RouteContext {
  params: Promise<{ workspaceId: string; projectId: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId, projectId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      throw new AppError("INVALID_ID", "Invalid project identifier.", 400);
    }

    await connectToDatabase();
    const project = await ProjectModel.findOne({
      _id: projectId,
      workspaceId: access.workspaceId,
      deletedAt: null,
    }).lean();

    if (!project) {
      throw new AppError("PROJECT_NOT_FOUND", "Project not found in this workspace.", 404);
    }

    return ok({
      project: {
        id: project._id.toString(),
        name: project.name,
        description: project.description ?? "",
        status: project.status,
        priority: project.priority,
        requireManagerApproval: project.requireManagerApproval,
        dueDate: project.dueDate ? project.dueDate.toISOString() : null,
        createdAt: project.createdAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId, projectId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "project:create");

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      throw new AppError("INVALID_ID", "Invalid project identifier.", 400);
    }

    const parsed = updateProjectSchema.parse(await request.json());
    await connectToDatabase();

    const updateSet: Record<string, unknown> = {};
    if (parsed.name !== undefined) updateSet.name = parsed.name;
    if (parsed.description !== undefined) updateSet.description = parsed.description ?? "";
    if (parsed.status !== undefined) updateSet.status = parsed.status;
    if (parsed.priority !== undefined) updateSet.priority = parsed.priority;
    if (parsed.requireManagerApproval !== undefined) {
      updateSet.requireManagerApproval = parsed.requireManagerApproval;
    }
    if (parsed.dueDate !== undefined) {
      updateSet.dueDate = parsed.dueDate ? new Date(parsed.dueDate) : null;
    }

    const updated = await ProjectModel.findOneAndUpdate(
      { _id: projectId, workspaceId: access.workspaceId, deletedAt: null },
      { $set: updateSet },
      { new: true }
    ).lean();

    if (!updated) {
      throw new AppError("PROJECT_NOT_FOUND", "Project not found in this workspace.", 404);
    }

    await ActivityLogModel.create({
      workspaceId: access.workspaceId,
      actorId: user.id,
      entityType: "project",
      entityId: updated._id,
      action: "project.updated",
      metadata: { fields: Object.keys(updateSet) },
    });

    return ok({
      project: {
        id: updated._id.toString(),
        name: updated.name,
        description: updated.description ?? "",
        status: updated.status,
        priority: updated.priority,
        requireManagerApproval: updated.requireManagerApproval,
        dueDate: updated.dueDate ? updated.dueDate.toISOString() : null,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId, projectId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "project:delete");

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      throw new AppError("INVALID_ID", "Invalid project identifier.", 400);
    }

    await connectToDatabase();
    const now = new Date();
    const project = await ProjectModel.findOneAndUpdate(
      { _id: projectId, workspaceId: access.workspaceId, deletedAt: null },
      { $set: { deletedAt: now, status: "archived" } },
      { new: true }
    ).lean();

    if (!project) {
      throw new AppError("PROJECT_NOT_FOUND", "Project not found in this workspace.", 404);
    }

    // Soft-archive child tasks scoped to the same workspace
    await TaskModel.updateMany(
      { workspaceId: access.workspaceId, projectId: project._id, deletedAt: null },
      { $set: { deletedAt: now } }
    );

    await ActivityLogModel.create({
      workspaceId: access.workspaceId,
      actorId: user.id,
      entityType: "project",
      entityId: project._id,
      action: "project.deleted",
      metadata: { name: project.name },
    });

    return ok({ deleted: true, id: project._id.toString() });
  } catch (error) {
    return handleApiError(error);
  }
}
