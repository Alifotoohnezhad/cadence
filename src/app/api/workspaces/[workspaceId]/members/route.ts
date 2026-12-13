import { handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { assertPermission, hasPermission } from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { ActivityLogModel, InvitationModel, MembershipModel, UserModel } from "@/models";

interface RouteContext {
  params: Promise<{ workspaceId: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "member:view");

    await connectToDatabase();

    const canManage = hasPermission(access, "member:manage");
    const canViewEmails = hasPermission(access, "member:view_emails");
    const canViewAudit = hasPermission(access, "audit:view");

    const [memberships, pendingInvitations, auditLogs] = await Promise.all([
      MembershipModel.find({ workspaceId: access.workspaceId }).sort({ createdAt: 1 }).lean(),
      canManage
        ? InvitationModel.find({
            workspaceId: access.workspaceId,
            acceptedAt: null,
            revokedAt: null,
            expiresAt: { $gt: new Date() },
          })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean()
        : Promise.resolve([]),
      canViewAudit
        ? ActivityLogModel.find({ workspaceId: access.workspaceId })
            .sort({ createdAt: -1 })
            .limit(40)
            .lean()
        : Promise.resolve([]),
    ]);

    const userIds = new Set<string>([
      ...memberships.map((m) => m.userId.toString()),
      ...auditLogs.map((a) => a.actorId.toString()),
    ]);

    const users = await UserModel.find({ _id: { $in: Array.from(userIds) } })
      .select("_id name email image")
      .lean();
    const userMap = new Map(
      users.map((u) => [
        u._id.toString(),
        { id: u._id.toString(), name: u.name, email: u.email, image: u.image ?? null },
      ])
    );

    return ok({
      members: memberships.map((m) => {
        const uid = m.userId.toString();
        const u = userMap.get(uid);
        return {
          membershipId: m._id.toString(),
          userId: uid,
          name: u?.name ?? "Cadence User",
          email: canViewEmails || uid === user.id ? (u?.email ?? "") : "",
          image: u?.image ?? null,
          role: m.role,
          customPermissions: canManage ? (m.customPermissions ?? {}) : {},
          joinedAt: m.createdAt.toISOString(),
        };
      }),
      invitations: pendingInvitations.map((inv) => ({
        id: inv._id.toString(),
        email: inv.email,
        role: inv.role,
        customPermissions: inv.customPermissions ?? {},
        expiresAt: inv.expiresAt.toISOString(),
        createdAt: inv.createdAt.toISOString(),
      })),
      auditLogs: auditLogs.map((log) => ({
        id: log._id.toString(),
        action: log.action,
        entityType: log.entityType,
        actor: userMap.get(log.actorId.toString()) ?? { id: log.actorId.toString(), name: "System", email: "", image: null },
        metadata: log.metadata ?? {},
        createdAt: log.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
