import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { RegisterForm } from "@/features/auth/components/register-form";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  return buildPublicMetadata({
    titleKey: "register",
    pathname: "/register",
  });
}

function sanitizeCallbackUrl(raw: string | undefined): string | undefined {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return undefined;
  return raw;
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; email?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthShell>
      <RegisterForm
        callbackUrl={sanitizeCallbackUrl(params.callbackUrl)}
        defaultEmail={params.email?.trim() || ""}
      />
    </AuthShell>
  );
}
