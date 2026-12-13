import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { LoginForm } from "@/features/auth/components/login-form";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  return buildPublicMetadata({
    titleKey: "login",
    pathname: "/login",
  });
}

function sanitizeCallbackUrl(raw: string | undefined): string | undefined {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return undefined;
  return raw;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; email?: string; error?: string; reason?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthShell>
      <LoginForm
        callbackUrl={sanitizeCallbackUrl(params.callbackUrl)}
        defaultEmail={params.email?.trim() || ""}
        initialErrorCode={params.error || params.reason || undefined}
      />
    </AuthShell>
  );
}
