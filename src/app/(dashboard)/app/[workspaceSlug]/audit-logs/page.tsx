import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccessDeniedCard } from "@/components/shared/access-denied-card";
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { ActivityLogModel } from "@/models/ActivityLog.model";
import { MembershipModel } from "@/models/Membership.model";
import { UserModel } from "@/models/User.model";
import { OwnerAuditLogsView } from "@/features/members/components/owner-audit-logs";

import { buildPrivateMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  return buildPrivateMetadata("auditLogs");
}

interface AuditLogsPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function OwnerAuditLogsPage({ params }: AuditLogsPageProps) {
  const session = await getCachedSession();
  if (!session?.user?.id) redirect("/login");

  const { workspaceSlug } = await params;
  const access = await requireWorkspaceAccess(workspaceSlug, session.user.id);

  // Strict Owner-Only Server Guard
  if (access.role !== "owner") {
    return (
      <AccessDeniedCard
        titleNamespace="audit"
        titleKey="ownerRequiredTitle"
        descNamespace="audit"
        descKey="ownerRequiredDesc"
        backHref={`/app/${access.workspaceSlug}`}
      />
    );
  }

  await connectToDatabase();

  const [logs, memberships] = await Promise.all([
    ActivityLogModel.find({ workspaceId: access.workspaceId })
      .sort({ createdAt: -1 })
      .limit(150)
      .lean(),
    MembershipModel.find({ workspaceId: access.workspaceId }).select("userId role").lean(),
  ]);

  const actorIds = Array.from(new Set(logs.map((l) => l.actorId.toString())));
  const users = await UserModel.find({ _id: { $in: actorIds } })
    .select("_id name email")
    .lean();

  const userMap = new Map(users.map((u) => [u._id.toString(), u]));
  const roleMap = new Map(memberships.map((m) => [m.userId.toString(), m.role]));

  return (
    <OwnerAuditLogsView
      workspaceId={access.workspaceId}
      initialLogs={logs.map((log) => {
        const uid = log.actorId.toString();
        const actor = userMap.get(uid);
        return {
          id: log._id.toString(),
          action: log.action,
          entityType: log.entityType,
          actorName: actor?.name ?? "System",
          actorEmail: actor?.email ?? "",
          actorRole: roleMap.get(uid) ?? "member",
          metadata: log.metadata ?? {},
          createdAt: log.createdAt.toISOString(),
        };
      })}
    />
  );
}
