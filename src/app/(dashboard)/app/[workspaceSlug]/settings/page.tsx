import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { WorkspaceModel } from "@/models/Workspace.model";
import { SettingsSuite } from "@/features/settings/components/settings-suite";

export const metadata: Metadata = {
  title: "Settings",
  robots: { index: false, follow: false },
};

interface SettingsPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function SettingsPage({ params }: SettingsPageProps) {
  const session = await getCachedSession();
  if (!session?.user?.id) redirect("/login");

  const { workspaceSlug } = await params;
  const access = await requireWorkspaceAccess(workspaceSlug, session.user.id);

  await connectToDatabase();
  const workspace = await WorkspaceModel.findById(access.workspaceId).lean();

  return (
    <SettingsSuite
      workspaceId={access.workspaceId}
      workspaceName={workspace?.name ?? access.workspaceName}
      workspaceSlug={access.workspaceSlug}
      defaultInviteRole={workspace?.defaultInviteRole ?? "member"}
      userName={session.user.name ?? "Cadence User"}
      userEmail={session.user.email ?? ""}
      canUpdateWorkspace={hasPermission(access, "workspace:update")}
      canDeleteWorkspace={hasPermission(access, "workspace:delete")}
    />
  );
}
