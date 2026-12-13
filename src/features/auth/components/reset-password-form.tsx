"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, CheckCircle2, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/http/api-client";
import { useNotify } from "@/lib/notifications/use-notify";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const notify = useNotify();
  const t = useTranslations("auth");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError(t("passwordStrength"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t("passwordsMismatch"));
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, newPassword }),
      });
      setDone(true);
      notify.success("passwordResetSuccess");
      setTimeout(() => router.push("/login"), 1600);
    } catch (err) {
      notify.apiError(err, "passwordResetFailed");
      setError(t("resetInvalidOrExpired"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight text-foreground">{t("resetTitle")}</h2>
        <p className="text-xs leading-relaxed text-muted-foreground">{t("resetSubtitle")}</p>
      </div>

      {done ? (
        <div className="space-y-3 rounded-lg border border-status-success/40 bg-status-success/15 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            <span>{t("resetDoneTitle")}</span>
          </div>
          <p className="text-xs text-muted-foreground">{t("resetDoneDesc")}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error ? (
            <div
              role="alert"
              className="rounded-[10px] border border-status-error/50 bg-status-error/15 px-3.5 py-2.5 text-xs font-medium text-red-400"
            >
              {error}
            </div>
          ) : null}

          <Input
            label={t("password")}
            type="password"
            autoComplete="new-password"
            placeholder={t("passwordPlaceholder")}
            hint={t("passwordStrength")}
            startIcon={<Lock className="h-4 w-4" />}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />

          <Input
            label={t("confirmPassword")}
            type="password"
            autoComplete="new-password"
            placeholder={t("passwordPlaceholder")}
            startIcon={<Lock className="h-4 w-4" />}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          <Button type="submit" size="lg" disabled={submitting} className="w-full">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{t("resetSubmitCta")}</span>
          </Button>
        </form>
      )}

      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-amethyst-400 transition-colors hover:text-amethyst-300"
      >
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
        <span>{t("backToLogin")}</span>
      </Link>
    </div>
  );
}
