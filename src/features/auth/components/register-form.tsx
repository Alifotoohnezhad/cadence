"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Lock, Mail, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OAuthButtons } from "@/features/auth/components/oauth-buttons";
import { registerSchema, type RegisterFormInput } from "@/features/auth/validations/auth.schema";
import { useNotify } from "@/lib/notifications/use-notify";
import { cn } from "@/lib/utils";

function getPasswordStrengthScore(password: string): number {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^a-zA-Z0-9]/.test(password)) score++;
  return score;
}

export function RegisterForm() {
  const t = useTranslations("auth");
  const tToasts = useTranslations("toasts");
  const tErrors = useTranslations("errors");
  const notify = useNotify();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });

  const currentPassword = watch("password");
  const strength = getPasswordStrengthScore(currentPassword ?? "");

  const onSubmit = async (values: RegisterFormInput) => {
    setServerError(null);

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: values.name,
        email: values.email,
        password: values.password,
      }),
    });

    const payload = (await res.json()) as {
      success: boolean;
      error?: { code?: string; message?: string };
    };

    if (!res.ok || !payload.success) {
      const msg =
        payload.error?.code === "EMAIL_EXISTS"
          ? tErrors("apiEmailExists")
          : payload.error?.code === "RATE_LIMITED"
            ? tErrors("apiRateLimited")
            : tToasts("registerFailed");
      setServerError(msg);
      notify.apiError(payload.error, "registerFailed");
      return;
    }

    const signInResult = await signIn("credentials", {
      email: values.email,
      password: values.password,
      redirect: false,
    });

    if (!signInResult?.error) {
      await fetch("/api/auth/token/issue", { method: "POST", credentials: "include" }).catch(
        () => null
      );
    }

    notify.success("registerSuccess");
    router.push(signInResult?.error ? "/login" : "/onboarding");
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight text-foreground">{t("registerTitle")}</h2>
        <p className="text-xs text-muted-foreground">{t("registerSubtitle")}</p>
      </div>

      <OAuthButtons callbackUrl="/onboarding" />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
        {serverError && (
          <div
            role="alert"
            className="rounded-[10px] border border-status-error/50 bg-status-error/15 px-3.5 py-2.5 text-xs font-medium text-red-400"
          >
            {serverError}
          </div>
        )}

        <Input
          label={t("fullName")}
          type="text"
          autoComplete="name"
          placeholder={t("fullNamePlaceholder")}
          startIcon={<User className="h-4 w-4" />}
          error={errors.name?.message}
          {...register("name")}
        />

        <Input
          label={t("email")}
          type="email"
          autoComplete="email"
          placeholder={t("emailPlaceholder")}
          startIcon={<Mail className="h-4 w-4" />}
          error={errors.email?.message}
          {...register("email")}
        />

        <div className="space-y-2">
          <Input
            label={t("password")}
            type="password"
            autoComplete="new-password"
            placeholder={t("passwordPlaceholder")}
            startIcon={<Lock className="h-4 w-4" />}
            hint={t("passwordStrength")}
            error={errors.password?.message}
            {...register("password")}
          />

          {/* Live 4-bar Password Strength Meter */}
          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
            {[1, 2, 3, 4].map((bar) => (
              <span
                key={bar}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  strength >= bar
                    ? strength <= 1
                      ? "bg-status-error"
                      : strength <= 2
                        ? "bg-status-warning"
                        : strength === 3
                          ? "bg-amethyst-400"
                          : "bg-status-success"
                    : "bg-amethyst-400/20"
                )}
              />
            ))}
          </div>
        </div>

        <Input
          label={t("confirmPassword")}
          type="password"
          autoComplete="new-password"
          placeholder={t("passwordPlaceholder")}
          startIcon={<Lock className="h-4 w-4" />}
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={isSubmitting}
          className="w-full transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{t("signUpCta")}</span>
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        {t("hasAccount")}{" "}
        <Link
          href="/login"
          className="font-semibold text-amethyst-400 transition-colors hover:text-amethyst-300"
        >
          {t("signInLink")}
        </Link>
      </p>
    </div>
  );
}
