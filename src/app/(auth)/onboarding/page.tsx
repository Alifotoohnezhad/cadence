import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { connectToDatabase } from "@/lib/db/connect";
import { MembershipModel, WorkspaceModel } from "@/models";
import { OnboardingWizard } from "@/features/workspaces/components/onboarding-wizard";

export const metadata: Metadata = {
  title: "Workspace Onboarding",
  description: "Set up your isolated Cadence workspace, invite team members with RBAC roles, and create your first project.",
  robots: { index: false, follow: false },
};

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  let existingWorkspaces: Array<{ id: string; name: string; slug: string; role: string }> = [];

  try {
    await connectToDatabase();
    const memberships = await MembershipModel.find({ userId: session.user.id }).lean();
    if (memberships.length > 0) {
      const workspaceIds = memberships.map((m) => m.workspaceId);
      const workspaces = await WorkspaceModel.find({
        _id: { $in: workspaceIds },
        deletedAt: null,
      }).lean();

      const roleById = new Map(memberships.map((m) => [m.workspaceId.toString(), m.role]));
      existingWorkspaces = workspaces.map((ws) => ({
        id: ws._id.toString(),
        name: ws.name,
        slug: ws.slug,
        role: roleById.get(ws._id.toString()) ?? "member",
      }));
    }
  } catch {
    // Allow onboarding screen to render gracefully even before local MongoDB is started
    existingWorkspaces = [];
  }

  return (
    <OnboardingWizard
      userName={session.user.name ?? "Cadence Member"}
      existingWorkspaces={existingWorkspaces}
    />
  );
}
