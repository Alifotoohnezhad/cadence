import type { Metadata } from "next";
import { auth } from "@/lib/auth/config";
import { buildPrivateMetadata } from "@/lib/seo/metadata";
import { AcceptInviteCard } from "@/features/members/components/accept-invite-card";

export async function generateMetadata(): Promise<Metadata> {
  return buildPrivateMetadata("invite");
}

interface InvitePageProps {
  params: Promise<{ token: string }>;
}

export default async function InviteAcceptPage({ params }: InvitePageProps) {
  const [{ token }, session] = await Promise.all([params, auth()]);
  return (
    <AcceptInviteCard
      token={token}
      isAuthenticated={Boolean(session?.user?.id)}
      currentUserEmail={session?.user?.email ?? null}
    />
  );
}
