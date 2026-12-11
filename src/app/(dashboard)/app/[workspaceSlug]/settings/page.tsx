import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { UserModel } from "@/models/User.model";
import { WorkspaceModel } from "@/models/Workspace.model";
import { SettingsSuite } from "@/features/settings/components/settings-suite";

export async function generateMetadata(): Promise<Metadata> {
  const tMeta = await getTranslations("meta");
  return {
    title: tMeta("settings"),
    robots: { index: false, follow: false },
  };
}

interface SettingsPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function SettingsPage({ params }: SettingsPageProps) {
  const session = await getCachedSession();
  if (!session?.user?.id) redirect("/login");

  const { workspaceSlug } = await params;
  const access = await requireWorkspaceAccess(workspaceSlug, session.user.id);

  await connectToDatabase();
  const [workspace, liveUser] = await Promise.all([
    WorkspaceModel.findById(access.workspaceId)
      .select("name defaultInviteRole")
      .lean(),
    UserModel.findById(session.user.id)
      .select("name email emailNotificationsEnabled")
      .lean(),
  ]);

  return (
    <SettingsSuite
      workspaceId={access.workspaceId}
      workspaceName={workspace?.name ?? access.workspaceName}
      workspaceSlug={access.workspaceSlug}
      defaultInviteRole={workspace?.defaultInviteRole ?? "member"}
      userName={liveUser?.name ?? session.user.name ?? "Cadence User"}
      userEmail={liveUser?.email ?? session.user.email ?? ""}
      emailNotificationsEnabled={liveUser?.emailNotificationsEnabled ?? true}
      canUpdateWorkspace={hasPermission(access, "workspace:update")}
      canDeleteWorkspace={hasPermission(access, "workspace:delete")}
    />
  );
}
