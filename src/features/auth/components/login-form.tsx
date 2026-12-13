"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Lock, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OAuthButtons } from "@/features/auth/components/oauth-buttons";
import { DemoLoginButton } from "@/features/auth/components/demo-login-button";
import { loginSchema, type LoginInput } from "@/features/auth/validations/auth.schema";
import { useNotify } from "@/lib/notifications/use-notify";

interface LoginFormProps {
  callbackUrl?: string;
  defaultEmail?: string;
  initialErrorCode?: string;
}

export function LoginForm({ callbackUrl, defaultEmail = "", initialErrorCode }: LoginFormProps) {
  const t = useTranslations("auth");
  const tToasts = useTranslations("toasts");
  const tErrors = useTranslations("errors");
  const notify = useNotify();
  const router = useRouter();

  const resolveInitialError = (code?: string): string | null => {
    if (!code) return null;
    if (code === "session_expired") return tErrors("apiSessionExpired");
    if (code === "OAuthEmailRequired") return tErrors("apiOAuthEmailRequired");
    if (code === "OAUTH_EMAIL_UNVERIFIED") return tErrors("apiOAuthEmailUnverified");
    if (code === "OAUTH_ALREADY_LINKED" || code === "OAuthAccountNotLinked") {
      return tErrors("apiOAuthAlreadyLinked");
    }
    if (code === "Configuration" || code === "OAuthNotConfigured") {
      return tErrors("apiOAuthUnavailable");
    }
    return tToasts("oauthStartFailed");
  };

  const [formError, setFormError] = useState<string | null>(() =>
    resolveInitialError(initialErrorCode)
  );

  const safeTarget =
    callbackUrl && callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")
      ? callbackUrl
      : "/app";

  const registerHref = callbackUrl
    ? `/register?${new URLSearchParams({
        callbackUrl: safeTarget,
        ...(defaultEmail ? { email: defaultEmail } : {}),
      }).toString()}`
    : "/register";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: defaultEmail, password: "" },
  });

  const onSubmit = async (values: LoginInput) => {
    setFormError(null);
    const result = await signIn("credentials", {
      email: values.email,
      password: values.password,
      redirect: false,
    });

    if (result?.error) {
      setFormError(tToasts("loginInvalidCredentials"));
      notify.error("loginInvalidCredentials");
      return;
    }

    await fetch("/api/auth/token/issue", { method: "POST", credentials: "include" }).catch(() => null);
    notify.success("loginSuccess");
    router.push(safeTarget);
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight text-foreground">{t("loginTitle")}</h2>
        <p className="text-xs text-muted-foreground">{t("loginSubtitle")}</p>
      </div>

      <OAuthButtons callbackUrl={callbackUrl ?? "/onboarding"} />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {formError && (
          <div
            role="alert"
            className="rounded-[10px] border border-status-error/50 bg-status-error/15 px-3.5 py-2.5 text-xs font-medium text-red-400"
          >
            {formError}
          </div>
        )}

        <Input
          label={t("email")}
          type="email"
          autoComplete="email"
          placeholder={t("emailPlaceholder")}
          startIcon={<Mail className="h-4 w-4" />}
          error={errors.email?.message}
          {...register("email")}
        />

        <div className="space-y-1.5">
          <Input
            label={t("password")}
            type="password"
            autoComplete="current-password"
            placeholder={t("passwordPlaceholder")}
            startIcon={<Lock className="h-4 w-4" />}
            error={errors.password?.message}
            {...register("password")}
          />
          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-amethyst-400 transition-colors hover:text-amethyst-300"
            >
              {t("forgotPassword")}
            </Link>
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={isSubmitting}
          className="w-full transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{t("signInCta")}</span>
        </Button>
      </form>

      <DemoLoginButton
        label={t("tryDemoCta")}
        variant="glass"
        size="md"
        showArrow={false}
        className="w-full"
      />

      <p className="text-center text-xs text-muted-foreground">
        {t("noAccount")}{" "}
        <Link
          href={registerHref}
          className="font-semibold text-amethyst-400 transition-colors hover:text-amethyst-300"
        >
          {t("createWorkspaceLink")}
        </Link>
      </p>
    </div>
  );
}
