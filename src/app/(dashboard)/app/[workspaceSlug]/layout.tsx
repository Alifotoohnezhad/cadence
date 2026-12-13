import { redirect } from "next/navigation";
import { AppError } from "@/lib/api/response";
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import { getEffectivePermissions, hasPermission } from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { MembershipModel } from "@/models/Membership.model";
import { NotificationModel } from "@/models/Notification.model";
import { TaskModel } from "@/models/Task.model";
import { UserModel } from "@/models/User.model";
import "@/models/Workspace.model";
import { WorkspaceAccessFallback } from "@/components/shared/workspace-access-fallback";
import { AppShell } from "@/components/layout/app-shell";

interface WorkspaceLayoutProps {
  params: Promise<{ workspaceSlug: string }>;
  children: React.ReactNode;
}

interface PopulatedWorkspaceRef {
  _id: { toString(): string };
  name: string;
  slug: string;
  deletedAt: Date | null;
}

export default async function WorkspaceLayout({ params, children }: WorkspaceLayoutProps) {
  const session = await getCachedSession();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { workspaceSlug } = await params;

  let access;
  try {
    access = await requireWorkspaceAccess(workspaceSlug, session.user.id);
  } catch (error) {
    const status = error instanceof AppError ? error.statusCode : 403;
    return <WorkspaceAccessFallback status={status} />;
  }

  await connectToDatabase();

  const effectivePermissions = getEffectivePermissions(access);
  const canViewApprovalQueue = hasPermission(access, "approvals:view_queue");

  // Single parallel batch fetching live DB user profile (never stale Auth.js JWT name!)
  // Only count pending approvals when actor is authorized to access Manager Approval Queue.
  const [liveUser, membershipsWithWorkspace, pendingApprovalsCount, unreadNotificationsCount] =
    await Promise.all([
      UserModel.findById(session.user.id)
        .select("name email image preferredLocale preferredTheme emailNotificationsEnabled")
        .lean(),
      MembershipModel.find({ userId: session.user.id })
        .select("workspaceId role")
        .populate<{ workspaceId: PopulatedWorkspaceRef | null }>(
          "workspaceId",
          "_id name slug deletedAt"
        )
        .lean(),
      canViewApprovalQueue
        ? TaskModel.countDocuments({
            workspaceId: access.workspaceId,
            status: "pending_approval",
            deletedAt: null,
          })
        : Promise.resolve(0),
      NotificationModel.countDocuments({
        workspaceId: access.workspaceId,
        recipientId: session.user.id,
        readAt: null,
        ...(!canViewApprovalQueue
          ? { type: { $ne: "task_submitted_for_approval" } }
          : {}),
      }),
    ]);

  const workspaces = membershipsWithWorkspace
    .filter((m): m is typeof m & { workspaceId: PopulatedWorkspaceRef } =>
      Boolean(m.workspaceId && !m.workspaceId.deletedAt)
    )
    .map((m) => ({
      id: m.workspaceId._id.toString(),
      name: m.workspaceId.name,
      slug: m.workspaceId.slug,
      role: m.role,
    }));

  return (
    <AppShell
      workspaceId={access.workspaceId}
      workspaceSlug={access.workspaceSlug}
      workspaceName={access.workspaceName}
      userId={session.user.id}
      userRole={access.role}
      permissions={effectivePermissions}
      userName={liveUser?.name ?? session.user.name ?? "Cadence User"}
      userEmail={liveUser?.email ?? session.user.email ?? ""}
      userImage={liveUser?.image ?? session.user.image ?? null}
      preferredLocale={liveUser?.preferredLocale ?? "en"}
      preferredTheme={liveUser?.preferredTheme ?? "dark"}
      emailNotificationsEnabled={liveUser?.emailNotificationsEnabled ?? true}
      workspaces={workspaces}
      pendingApprovalsCount={pendingApprovalsCount}
      unreadNotificationsCount={unreadNotificationsCount}
    >
      {children}
    </AppShell>
  );
}
