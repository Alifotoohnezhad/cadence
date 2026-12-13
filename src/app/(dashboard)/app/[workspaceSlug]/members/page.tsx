import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccessDeniedCard } from "@/components/shared/access-denied-card";
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { ActivityLogModel } from "@/models/ActivityLog.model";
import { InvitationModel } from "@/models/Invitation.model";
import { MembershipModel } from "@/models/Membership.model";
import { UserModel } from "@/models/User.model";
import { MembersRbacPanel } from "@/features/members/components/members-rbac-panel";

import { buildPrivateMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  return buildPrivateMetadata("members");
}

interface MembersPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function MembersPage({ params }: MembersPageProps) {
  const session = await getCachedSession();
  if (!session?.user?.id) redirect("/login");
  const currentUserId = session.user.id;

  const { workspaceSlug } = await params;
  const access = await requireWorkspaceAccess(workspaceSlug, currentUserId);

  if (!hasPermission(access, "member:view")) {
    return (
      <AccessDeniedCard
        titleKey="accessDeniedTitle"
        descKey="membersForbiddenDesc"
        backHref={`/app/${access.workspaceSlug}`}
      />
    );
  }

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
          .lean()
      : Promise.resolve([]),
    canViewAudit
      ? ActivityLogModel.find({ workspaceId: access.workspaceId })
          .sort({ createdAt: -1 })
          .limit(35)
          .lean()
      : Promise.resolve([]),
  ]);

  const userIds = Array.from(
    new Set([
      ...memberships.map((m) => m.userId.toString()),
      ...auditLogs.map((a) => a.actorId.toString()),
    ])
  );
  const users = await UserModel.find({ _id: { $in: userIds } })
    .select("_id name email")
    .lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  return (
    <MembersRbacPanel
      workspaceId={access.workspaceId}
      currentUserId={session.user.id}
      canManageMembers={canManage}
      canViewAudit={canViewAudit}
      initialMembers={memberships.map((m) => {
        const u = userMap.get(m.userId.toString());
        const memberUserId = m.userId.toString();
        return {
          membershipId: m._id.toString(),
          userId: memberUserId,
          name: u?.name ?? "Cadence Member",
          email: canViewEmails || memberUserId === currentUserId ? (u?.email ?? "") : "",
          role: m.role,
          customPermissions: canManage ? (m.customPermissions ?? {}) : {},
          joinedAt: m.createdAt.toISOString(),
        };
      })}
      initialInvitations={pendingInvitations.map((inv) => ({
        id: inv._id.toString(),
        email: inv.email,
        role: inv.role,
        expiresAt: inv.expiresAt.toISOString(),
      }))}
      initialAuditLogs={auditLogs.map((log) => ({
        id: log._id.toString(),
        action: log.action,
        entityType: log.entityType,
        actorName: userMap.get(log.actorId.toString())?.name ?? "System",
        createdAt: log.createdAt.toISOString(),
      }))}
    />
  );
}
