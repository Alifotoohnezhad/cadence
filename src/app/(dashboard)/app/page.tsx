import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { connectToDatabase } from "@/lib/db/connect";
import { MembershipModel, WorkspaceModel } from "@/models";

export default async function WorkspaceResolverPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  await connectToDatabase();

  const membership = await MembershipModel.findOne({ userId: session.user.id })
    .sort({ joinedAt: 1 })
    .lean();

  if (!membership) {
    redirect("/onboarding");
  }

  const workspace = await WorkspaceModel.findOne({
    _id: membership.workspaceId,
    deletedAt: null,
  }).lean();

  if (!workspace) {
    redirect("/onboarding");
  }

  redirect(`/app/${workspace.slug}`);
}
