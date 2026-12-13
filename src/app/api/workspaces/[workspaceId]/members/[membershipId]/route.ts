import mongoose from "mongoose";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { dispatchLocalizedEmailEvent, getAppBaseUrl } from "@/lib/email/email.service";
import { assertPermission } from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { ActivityLogModel, MembershipModel, UserModel } from "@/models";
import { updateMemberRoleSchema } from "@/features/tasks/validations/task.schema";

interface RouteContext {
  params: Promise<{ workspaceId: string; membershipId: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId, membershipId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "member:manage");

    if (!mongoose.Types.ObjectId.isValid(membershipId)) {
      throw new AppError("INVALID_ID", "Invalid membership identifier.", 400);
    }

    const parsed = updateMemberRoleSchema.parse(await request.json());
    await connectToDatabase();

    const target = await MembershipModel.findOne({
      _id: membershipId,
      workspaceId: access.workspaceId,
    });

    if (!target) {
      throw new AppError("MEMBER_NOT_FOUND", "Member does not exist in this workspace.", 404);
    }

    if (target.userId.toString() === user.id) {
      throw new AppError(
        "FORBIDDEN",
        "You cannot modify your own role or privilege overrides.",
        403
      );
    }

    if (target.role === "owner") {
      throw new AppError(
        "OWNER_PROTECTED",
        "The Workspace Owner role cannot be modified directly. Use ownership transfer.",
        403
      );
    }

    if (access.role === "admin" && (target.role === "admin" || parsed.role === "admin")) {
      throw new AppError(
        "FORBIDDEN",
        "Only the Workspace Owner can assign or modify Administrator roles.",
        403
      );
    }

    // Guests can never hold elevated custom permission overrides
    const effectiveNextRole = parsed.role ?? target.role;
    if (effectiveNextRole === "guest" && parsed.customPermissions) {
      const hasAnyGrant = Object.values(parsed.customPermissions).some(Boolean);
      if (hasAnyGrant) {
        throw new AppError(
          "FORBIDDEN",
          "Guest role is strictly read/comment-only and cannot receive elevated overrides.",
          403
        );
      }
    }

    if (parsed.role) {
      target.role = parsed.role;
    }

    if (parsed.customPermissions) {
      target.customPermissions = {
        ...target.customPermissions,
        ...parsed.customPermissions,
      };
    }

    await target.save();

    await ActivityLogModel.create({
      workspaceId: access.workspaceId,
      actorId: user.id,
      entityType: "member",
      entityId: target._id,
      action: "member.permissions_updated",
      metadata: {
        role: target.role,
        customPermissions: target.customPermissions,
      },
    });

    const targetUser = await UserModel.findById(target.userId).select("_id email").lean();
    if (targetUser) {
      dispatchLocalizedEmailEvent({
        type: "role_changed",
        idempotencyKey: `role-changed:${target._id.toString()}:${target.role}:${Date.now()}`,
        recipientEmail: targetUser.email,
        recipientUserId: targetUser._id.toString(),
        workspaceName: access.workspaceName,
        actorName: user.name,
        newRole: target.role,
        workspaceUrl: `${getAppBaseUrl()}/app/${access.workspaceSlug}`,
      });
    }

    return ok({
      member: {
        membershipId: target._id.toString(),
        userId: target.userId.toString(),
        role: target.role,
        customPermissions: target.customPermissions,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId, membershipId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "member:manage");

    if (!mongoose.Types.ObjectId.isValid(membershipId)) {
      throw new AppError("INVALID_ID", "Invalid membership identifier.", 400);
    }

    await connectToDatabase();

    const target = await MembershipModel.findOne({
      _id: membershipId,
      workspaceId: access.workspaceId,
    }).lean();

    if (!target) {
      throw new AppError("MEMBER_NOT_FOUND", "Member does not exist in this workspace.", 404);
    }

    if (target.userId.toString() === user.id) {
      throw new AppError(
        "FORBIDDEN",
        "You cannot modify your own role or privilege overrides.",
        403
      );
    }

    if (target.role === "owner") {
      const ownerCount = await MembershipModel.countDocuments({
        workspaceId: access.workspaceId,
        role: "owner",
      });
      if (ownerCount <= 1) {
        throw new AppError(
          "LAST_OWNER_PROTECTED",
          "Cannot remove the last Workspace Owner without transferring ownership first.",
          409
        );
      }
    }

    if (access.role === "admin" && target.role === "admin") {
      throw new AppError("FORBIDDEN", "Only the Workspace Owner can remove another Admin.", 403);
    }

    await MembershipModel.deleteOne({ _id: target._id, workspaceId: access.workspaceId });

    await ActivityLogModel.create({
      workspaceId: access.workspaceId,
      actorId: user.id,
      entityType: "member",
      entityId: target._id,
      action: "member.removed",
      metadata: { removedRole: target.role },
    });

    const removedUser = await UserModel.findById(target.userId).select("_id email").lean();
    if (removedUser) {
      dispatchLocalizedEmailEvent({
        type: "member_removed",
        idempotencyKey: `member-removed:${target._id.toString()}`,
        recipientEmail: removedUser.email,
        recipientUserId: removedUser._id.toString(),
        workspaceName: access.workspaceName,
        actorName: user.name,
      });
    }

    return ok({ removed: true, membershipId: target._id.toString() });
  } catch (error) {
    return handleApiError(error);
  }
}
