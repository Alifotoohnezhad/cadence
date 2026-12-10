import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { assertPermission } from "@/lib/permissions/rbac";
import { ActivityLogModel, InvitationModel } from "@/models";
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

    return apiSuccess(
      {
        id: invitation._id.toString(),
        email: invitation.email,
        role: invitation.role,
        expiresAt: invitation.expiresAt.toISOString(),
        invitePath: `/invite/${rawToken}`,
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
