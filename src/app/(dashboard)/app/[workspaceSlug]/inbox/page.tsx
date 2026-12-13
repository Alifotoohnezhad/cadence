import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { hasPermission } from "@/lib/permissions/rbac";
import { NotificationModel } from "@/models/Notification.model";
import { InboxCenter } from "@/features/notifications/components/inbox-center";

import { buildPrivateMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  return buildPrivateMetadata("inbox");
}

interface InboxPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function InboxPage({ params }: InboxPageProps) {
  const session = await getCachedSession();
  if (!session?.user?.id) redirect("/login");

  const { workspaceSlug } = await params;
  const access = await requireWorkspaceAccess(workspaceSlug, session.user.id);

  await connectToDatabase();

  const canViewApprovalQueue = hasPermission(access, "approvals:view_queue");
  const notifications = await NotificationModel.find({
    workspaceId: access.workspaceId,
    recipientId: session.user.id,
    ...(!canViewApprovalQueue ? { type: { $ne: "task_submitted_for_approval" } } : {}),
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  return (
    <InboxCenter
      workspaceId={access.workspaceId}
      initialNotifications={notifications.map((n) => ({
        id: n._id.toString(),
        type: n.type,
        title: n.title,
        body: n.body ?? "",
        linkUrl: n.linkUrl ?? null,
        isRead: Boolean(n.readAt),
        createdAt: n.createdAt.toISOString(),
      }))}
    />
  );
}
