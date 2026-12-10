import type { Metadata } from "next";
import { auth } from "@/lib/auth/config";
import { AcceptInviteCard } from "@/features/members/components/accept-invite-card";

export const metadata: Metadata = {
  title: "Accept Workspace Invitation",
  robots: { index: false, follow: false },
};

interface InvitePageProps {
  params: Promise<{ token: string }>;
}

export default async function InviteAcceptPage({ params }: InvitePageProps) {
  const [{ token }, session] = await Promise.all([params, auth()]);
  return <AcceptInviteCard token={token} isAuthenticated={Boolean(session?.user?.id)} />;
}
