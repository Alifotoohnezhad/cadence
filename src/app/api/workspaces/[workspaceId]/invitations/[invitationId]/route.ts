import mongoose from "mongoose";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { assertPermission } from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { ActivityLogModel, InvitationModel } from "@/models";

interface RouteContext {
  params: Promise<{ workspaceId: string; invitationId: string }>;
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId, invitationId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "member:manage");

    if (!mongoose.Types.ObjectId.isValid(invitationId)) {
      throw new AppError("INVALID_ID", "Invalid invitation identifier.", 400);
    }

    await connectToDatabase();
    const revoked = await InvitationModel.findOneAndUpdate(
      {
        _id: invitationId,
        workspaceId: access.workspaceId,
        acceptedAt: null,
        revokedAt: null,
      },
      { $set: { revokedAt: new Date() } },
      { new: true }
    ).lean();

    if (!revoked) {
      throw new AppError("INVITATION_NOT_FOUND", "Pending invitation not found.", 404);
    }

    await ActivityLogModel.create({
      workspaceId: access.workspaceId,
      actorId: user.id,
      entityType: "invitation",
      entityId: revoked._id,
      action: "invitation.revoked",
      metadata: { email: revoked.email },
    });

    return ok({ revoked: true, id: revoked._id.toString() });
  } catch (error) {
    return handleApiError(error);
  }
}
