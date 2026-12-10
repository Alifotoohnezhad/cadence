import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { AppError } from "@/lib/api/response";
import { auth } from "@/lib/auth/config";
import { requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { MembershipModel, NotificationModel, TaskModel, WorkspaceModel } from "@/models";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { AppShell } from "@/components/layout/app-shell";

interface WorkspaceLayoutProps {
  params: Promise<{ workspaceSlug: string }>;
  children: React.ReactNode;
}

export default async function WorkspaceLayout({ params, children }: WorkspaceLayoutProps) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { workspaceSlug } = await params;

  let access;
  try {
    access = await requireWorkspaceAccess(workspaceSlug, session.user.id);
  } catch (error) {
    const status = error instanceof AppError ? error.statusCode : 403;
    const message =
      error instanceof AppError
        ? error.message
        : "You do not have permission to access this workspace.";

    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <GlassCard elevated className="max-w-md space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-status-error/20 text-red-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-foreground">
            {status === 404 ? "Workspace Not Found" : "Access Denied"}
          </h1>
          <p className="text-sm text-muted-foreground">{message}</p>
          <div className="flex justify-center gap-2 pt-2">
            <Button variant="glass" asChild>
              <Link href="/app">My Workspaces</Link>
            </Button>
            <Button asChild>
              <Link href="/onboarding">Create Workspace</Link>
            </Button>
          </div>
        </GlassCard>
      </div>
    );
  }

  await connectToDatabase();

  const [allMemberships, pendingApprovalsCount, unreadNotificationsCount] = await Promise.all([
    MembershipModel.find({ userId: session.user.id }).lean(),
    TaskModel.countDocuments({
      workspaceId: access.workspaceId,
      status: "pending_approval",
      deletedAt: null,
    }),
    NotificationModel.countDocuments({
      workspaceId: access.workspaceId,
      recipientId: session.user.id,
      readAt: null,
    }),
  ]);

  const workspaceIds = allMemberships.map((m) => m.workspaceId);
  const allWorkspaces = await WorkspaceModel.find({
    _id: { $in: workspaceIds },
    deletedAt: null,
  })
    .select("_id name slug")
    .lean();

  const roleByWsId = new Map(allMemberships.map((m) => [m.workspaceId.toString(), m.role]));

  return (
    <AppShell
      workspaceId={access.workspaceId}
      workspaceSlug={access.workspaceSlug}
      workspaceName={access.workspaceName}
      userRole={access.role}
      userName={session.user.name ?? "Cadence User"}
      userEmail={session.user.email ?? ""}
      workspaces={allWorkspaces.map((ws) => ({
        id: ws._id.toString(),
        name: ws.name,
        slug: ws.slug,
        role: roleByWsId.get(ws._id.toString()) ?? "member",
      }))}
      pendingApprovalsCount={pendingApprovalsCount}
      unreadNotificationsCount={unreadNotificationsCount}
    >
      {children}
    </AppShell>
  );
}
