import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { sha256Hex } from "@/lib/auth/tokens";
import { connectToDatabase } from "@/lib/db/connect";
import { ActivityLogModel, InvitationModel, MembershipModel, WorkspaceModel } from "@/models";

interface RouteContext {
  params: Promise<{ token: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { token } = await context.params;
    if (!token || token.length < 16) {
      throw new AppError("INVALID_TOKEN", "Invitation link is invalid.", 400);
    }

    await connectToDatabase();
    const tokenHash = await sha256Hex(token);
    const invitation = await InvitationModel.findOne({ tokenHash }).lean();

    if (!invitation || invitation.revokedAt || invitation.acceptedAt) {
      throw new AppError("INVITATION_UNAVAILABLE", "This invitation is no longer valid.", 404);
    }

    if (invitation.expiresAt.getTime() <= Date.now()) {
      throw new AppError("INVITATION_EXPIRED", "This invitation link has expired.", 410);
    }

    const workspace = await WorkspaceModel.findOne({
      _id: invitation.workspaceId,
      deletedAt: null,
    })
      .select("name slug")
      .lean();

    if (!workspace) {
      throw new AppError("WORKSPACE_NOT_FOUND", "Workspace no longer exists.", 404);
    }

    return ok({
      workspaceName: workspace.name,
      workspaceSlug: workspace.slug,
      invitedEmail: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt.toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { token } = await context.params;

    if (!token || token.length < 16) {
      throw new AppError("INVALID_TOKEN", "Invitation link is invalid.", 400);
    }

    await connectToDatabase();
    const tokenHash = await sha256Hex(token);
    const invitation = await InvitationModel.findOne({ tokenHash });

    if (!invitation || invitation.revokedAt || invitation.acceptedAt) {
      throw new AppError("INVITATION_UNAVAILABLE", "This invitation is no longer valid.", 404);
    }

    if (invitation.expiresAt.getTime() <= Date.now()) {
      throw new AppError("INVITATION_EXPIRED", "This invitation link has expired.", 410);
    }

    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new AppError(
        "EMAIL_MISMATCH",
        `This invitation was issued for ${invitation.email}. Please sign in with that account.`,
        403
      );
    }

    const workspace = await WorkspaceModel.findOne({
      _id: invitation.workspaceId,
      deletedAt: null,
    }).lean();

    if (!workspace) {
      throw new AppError("WORKSPACE_NOT_FOUND", "Workspace no longer exists.", 404);
    }

    // Atomically claim single-use invitation to prevent concurrent double-accept race conditions
    const claimed = await InvitationModel.findOneAndUpdate(
      {
        _id: invitation._id,
        revokedAt: null,
        acceptedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { acceptedAt: new Date() } },
      { new: true }
    );

    if (!claimed) {
      throw new AppError("INVITATION_UNAVAILABLE", "This invitation has already been used.", 409);
    }

    await MembershipModel.findOneAndUpdate(
      { workspaceId: workspace._id, userId: user.id },
      {
        $setOnInsert: {
          workspaceId: workspace._id,
          userId: user.id,
          role: invitation.role,
          customPermissions: invitation.customPermissions ?? {},
          invitedById: invitation.invitedById,
        },
      },
      { upsert: true }
    );

    await ActivityLogModel.create({
      workspaceId: workspace._id,
      actorId: user.id,
      entityType: "invitation",
      entityId: invitation._id,
      action: "invitation.accepted",
      metadata: { role: invitation.role },
    });

    return ok({ workspaceSlug: workspace.slug, workspaceName: workspace.name });
  } catch (error) {
    return handleApiError(error);
  }
}
