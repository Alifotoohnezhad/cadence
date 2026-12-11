"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useNotify } from "@/lib/notifications/use-notify";
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@/features/auth/validations/auth.schema";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const notify = useNotify();
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });

    if (!res.ok) {
      notify.error("rateLimited");
      return;
    }

    setSubmitted(true);
    notify.success("forgotPasswordSent");
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight text-foreground">{t("forgotTitle")}</h2>
        <p className="text-xs leading-relaxed text-muted-foreground">{t("forgotSubtitle")}</p>
      </div>

      {submitted ? (
        <div className="space-y-3 rounded-lg border border-status-success/40 bg-status-success/15 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-green-500 dark:text-green-300">
            <CheckCircle2 className="h-4 w-4" />
            <span>{t("forgotSentTitle")}</span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{t("forgotSentDesc")}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label={t("email")}
            type="email"
            autoComplete="email"
            placeholder={t("emailPlaceholder")}
            startIcon={<Mail className="h-4 w-4" />}
            error={errors.email?.message}
            {...register("email")}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={isSubmitting}
            className="w-full transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{t("sendResetCta")}</span>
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
