"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, Loader2, ShieldAlert, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CadenceLogo } from "@/components/ui/cadence-logo";
import { GlassCard } from "@/components/ui/glass-card";
import { apiFetch } from "@/lib/http/api-client";
import { useNotify } from "@/lib/notifications/use-notify";
import type { WorkspaceRole } from "@/types/domain";

interface InviteInfo {
  workspaceName: string;
  workspaceSlug: string;
  invitedEmail: string;
  role: WorkspaceRole;
  expiresAt: string;
}

export function AcceptInviteCard({
  token,
  isAuthenticated,
}: {
  token: string;
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const notify = useNotify();
  const t = useTranslations("invite");
  const tAuth = useTranslations("auth");
  const tRoles = useTranslations("roles");
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/invitations/${encodeURIComponent(token)}/accept`)
      .then((res) => res.json())
      .then((payload: { success: boolean; data?: InviteInfo; error?: { message: string } }) => {
        if (!payload.success || !payload.data) {
          setError(t("invalidOrExpired"));
        } else {
          setInfo(payload.data);
        }
      })
      .catch(() => setError(t("verifyFailed")))
      .finally(() => setLoading(false));
  }, [token, t]);

  async function handleAccept() {
    setAccepting(true);
    try {
      const res = await apiFetch<{ workspaceSlug: string }>(
        `/api/invitations/${encodeURIComponent(token)}/accept`,
        { method: "POST" }
      );
      notify.success("inviteAccepted");
      router.push(`/app/${res.workspaceSlug}`);
      router.refresh();
    } catch (err) {
      notify.apiError(err, "inviteAcceptFailed");
    } finally {
      setAccepting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8">
        <CadenceLogo size={36} />
      </Link>

      <GlassCard elevated className="w-full max-w-md space-y-5 p-7 text-center">
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-amethyst-400" />
          </div>
        ) : error || !info ? (
          <>
            <ShieldAlert className="mx-auto h-10 w-10 text-red-400" />
            <h1 className="text-xl font-bold text-foreground">{t("unavailableTitle")}</h1>
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button variant="glass" asChild>
              <Link href="/">{t("backHome")}</Link>
            </Button>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amethyst-600/20 text-amethyst-400">
              <UserPlus className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-foreground">
                {t("joinTitle", { workspace: info.workspaceName })}
              </h1>
              <p className="text-xs text-muted-foreground">
                {t("invitedEmailLabel")} <strong dir="ltr">{info.invitedEmail}</strong>
              </p>
            </div>
            <div className="flex justify-center">
              <Badge variant="amethyst">
                {t("roleBadge", { role: tRoles(info.role) })}
              </Badge>
            </div>

            {isAuthenticated ? (
              <Button className="w-full" size="lg" disabled={accepting} onClick={handleAccept}>
                {accepting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <span>{t("acceptBtn")}</span>
              </Button>
            ) : (
              <div className="space-y-2.5 pt-2">
                <p className="text-xs text-muted-foreground">
                  {t("signInPrompt", { email: info.invitedEmail })}
                </p>
                <div className="flex gap-2">
                  <Button variant="glass" className="flex-1" asChild>
                    <Link href="/login">{tAuth("signInCta")}</Link>
                  </Button>
                  <Button className="flex-1" asChild>
                    <Link href="/register">{tAuth("signUpCta")}</Link>
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </GlassCard>
    </div>
  );
}
