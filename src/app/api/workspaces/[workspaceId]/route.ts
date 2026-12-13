import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { assertPermission, hasPermission } from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { ActivityLogModel, WorkspaceModel } from "@/models";
import { updateWorkspaceSettingsSchema } from "@/features/tasks/validations/task.schema";

interface RouteContext {
  params: Promise<{ workspaceId: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    await connectToDatabase();
    const workspace = await WorkspaceModel.findById(access.workspaceId).lean();
    if (!workspace) {
      throw new AppError("WORKSPACE_NOT_FOUND", "Workspace not found.", 404);
    }

    const canViewSettings = hasPermission(access, "workspace:settings_view");

    return ok({
      workspace: {
        id: workspace._id.toString(),
        name: workspace.name,
        slug: workspace.slug,
        ...(canViewSettings
          ? {
              defaultInviteRole: workspace.defaultInviteRole,
              publicStatusEnabled: workspace.publicStatusEnabled,
            }
          : {}),
        role: access.role,
      },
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

    assertPermission(access, "workspace:update");

    const parsed = updateWorkspaceSettingsSchema.parse(await request.json());
    await connectToDatabase();

    const updateSet: Record<string, unknown> = {};
    if (parsed.name !== undefined) updateSet.name = parsed.name;
    if (parsed.defaultInviteRole !== undefined) {
      updateSet.defaultInviteRole = parsed.defaultInviteRole;
    }
    if (parsed.publicStatusEnabled !== undefined) {
      updateSet.publicStatusEnabled = parsed.publicStatusEnabled;
    }

    const updated = await WorkspaceModel.findOneAndUpdate(
      { _id: access.workspaceId, deletedAt: null },
      { $set: updateSet },
      { new: true }
    ).lean();

    if (!updated) {
      throw new AppError("WORKSPACE_NOT_FOUND", "Workspace not found.", 404);
    }

    await ActivityLogModel.create({
      workspaceId: access.workspaceId,
      actorId: user.id,
      entityType: "workspace",
      entityId: updated._id,
      action: "workspace.settings_updated",
      metadata: { fields: Object.keys(updateSet) },
    });

    return ok({
      workspace: {
        id: updated._id.toString(),
        name: updated.name,
        slug: updated.slug,
        defaultInviteRole: updated.defaultInviteRole,
        publicStatusEnabled: updated.publicStatusEnabled,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "workspace:delete");

    await connectToDatabase();
    await WorkspaceModel.updateOne(
      { _id: access.workspaceId, deletedAt: null },
      { $set: { deletedAt: new Date() } }
    );

    return ok({ archived: true, id: access.workspaceId });
  } catch (error) {
    return handleApiError(error);
  }
}
