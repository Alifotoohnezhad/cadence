"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useTranslations } from "next-intl";
import { AlertTriangle, CheckCircle2, Loader2, LogOut, ShieldAlert, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CadenceLogo } from "@/components/ui/cadence-logo";
import { GlassCard } from "@/components/ui/glass-card";
import { apiFetch } from "@/lib/http/api-client";
import { useNotify } from "@/lib/notifications/use-notify";
import { cadenceApi } from "@/store/api/cadence.api";
import { useAppDispatch } from "@/store/hooks";
import { clearUser } from "@/store/slices/user.slice";
import { clearWorkspace } from "@/store/slices/workspace.slice";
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
  currentUserEmail,
}: {
  token: string;
  isAuthenticated: boolean;
  currentUserEmail: string | null;
}) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const notify = useNotify();
  const t = useTranslations("invite");
  const tAuth = useTranslations("auth");
  const tRoles = useTranslations("roles");
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [switching, setSwitching] = useState<"login" | "register" | null>(null);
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

  const invitePath = `/invite/${encodeURIComponent(token)}`;
  const buildAuthHref = (route: "/login" | "/register", invitedEmail: string) => {
    const qs = new URLSearchParams({
      callbackUrl: invitePath,
      email: invitedEmail,
    });
    return `${route}?${qs.toString()}`;
  };

  const isEmailMismatch = Boolean(
    isAuthenticated &&
      info &&
      currentUserEmail &&
      currentUserEmail.trim().toLowerCase() !== info.invitedEmail.trim().toLowerCase()
  );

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

  async function handleSwitchAccount(target: "login" | "register") {
    if (!info) return;
    setSwitching(target);
    dispatch(clearUser());
    dispatch(clearWorkspace());
    dispatch(cadenceApi.util.resetApiState());
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => null);
    await signOut({ redirect: false }).catch(() => null);
    const nextUrl = buildAuthHref(target === "login" ? "/login" : "/register", info.invitedEmail);
    router.push(nextUrl);
    router.refresh();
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

            {isEmailMismatch && currentUserEmail ? (
              <div className="space-y-3.5 pt-1">
                <div
                  role="alert"
                  className="space-y-1.5 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3.5 text-start text-xs"
                >
                  <div className="flex items-center gap-2 font-bold text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{t("wrongAccountTitle")}</span>
                  </div>
                  <p className="leading-relaxed text-muted-foreground">
                    {t("wrongAccountDesc", {
                      currentEmail: currentUserEmail,
                      invitedEmail: info.invitedEmail,
                    })}
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <Button
                    type="button"
                    size="lg"
                    className="w-full"
                    disabled={switching !== null}
                    onClick={() => handleSwitchAccount("login")}
                  >
                    {switching === "login" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <LogOut className="h-4 w-4" />
                    )}
                    <span>{t("switchSignInBtn")}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="glass"
                    size="md"
                    className="w-full"
                    disabled={switching !== null}
                    onClick={() => handleSwitchAccount("register")}
                  >
                    {switching === "register" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <UserPlus className="h-4 w-4" />
                    )}
                    <span>{t("switchRegisterBtn")}</span>
                  </Button>
                </div>
              </div>
            ) : isAuthenticated ? (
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
                    <Link href={buildAuthHref("/login", info.invitedEmail)}>
                      {tAuth("signInCta")}
                    </Link>
                  </Button>
                  <Button className="flex-1" asChild>
                    <Link href={buildAuthHref("/register", info.invitedEmail)}>
                      {tAuth("signUpCta")}
                    </Link>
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
