import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { apiSuccess, AppError, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { sendWorkspaceInvitationEmail } from "@/lib/email/email.service";
import { clientEnv } from "@/lib/env";
import { assertPermission } from "@/lib/permissions/rbac";
import { ActivityLogModel, InvitationModel, MembershipModel, UserModel } from "@/models";
import { inviteMemberSchema } from "@/features/workspaces/validations/workspace.schema";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);
    assertPermission(access, "member:manage");

    const body: unknown = await request.json();
    const parsed = inviteMemberSchema.parse(body);

    // Prevent privilege escalation: only Workspace Owner can invite another Admin
    if (parsed.role === "admin" && access.role !== "owner") {
      throw new AppError(
        "FORBIDDEN",
        "Only the Workspace Owner can invite another Administrator.",
        403
      );
    }

    await connectToDatabase();

    // Prevent inviting someone who is already a workspace member
    const existingUser = await UserModel.findOne({ email: parsed.email }).select("_id").lean();
    if (existingUser) {
      const existingMembership = await MembershipModel.findOne({
        workspaceId: access.workspaceId,
        userId: existingUser._id,
      })
        .select("_id")
        .lean();
      if (existingMembership) {
        throw new AppError(
          "ALREADY_MEMBER",
          "This user is already a member of this workspace.",
          409
        );
      }
    }

    // Prevent duplicate active pending invitations for the same workspace & email
    const existingInvite = await InvitationModel.findOne({
      workspaceId: access.workspaceId,
      email: parsed.email,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .select("_id")
      .lean();
    if (existingInvite) {
      throw new AppError(
        "INVITATION_ALREADY_EXISTS",
        "An active pending invitation already exists for this email address.",
        409
      );
    }

    const rawToken = crypto.randomBytes(24).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 48); // 48 hours

    const invitation = await InvitationModel.create({
      workspaceId: access.workspaceId,
      email: parsed.email,
      role: parsed.role,
      customPermissions: parsed.customPermissions ?? {},
      tokenHash,
      invitedById: user.id,
      expiresAt,
    });

    await ActivityLogModel.create({
      workspaceId: access.workspaceId,
      actorId: user.id,
      entityType: "invitation",
      entityId: invitation._id,
      action: "member.invited",
      metadata: { email: parsed.email, role: parsed.role },
    });

    const invitePath = `/invite/${rawToken}`;
    const origin =
      request.headers.get("origin") || clientEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const inviteUrl = `${origin}${invitePath}`;

    const emailDelivery = await sendWorkspaceInvitationEmail({
      invitationId: invitation._id.toString(),
      to: invitation.email,
      inviterName: user.name,
      workspaceName: access.workspaceName,
      role: invitation.role,
      inviteUrl,
    });

    return apiSuccess(
      {
        id: invitation._id.toString(),
        email: invitation.email,
        role: invitation.role,
        expiresAt: invitation.expiresAt.toISOString(),
        invitePath,
        emailSent: emailDelivery.sent,
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
