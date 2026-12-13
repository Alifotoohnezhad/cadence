"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";

interface AccessDeniedCardProps {
  titleNamespace?: "errors" | "audit";
  titleKey: string;
  descNamespace?: "errors" | "audit";
  descKey: string;
  backHref: string;
}

export function AccessDeniedCard({
  titleNamespace = "errors",
  titleKey,
  descNamespace = "errors",
  descKey,
  backHref,
}: AccessDeniedCardProps) {
  const tTitle = useTranslations(titleNamespace);
  const tDesc = useTranslations(descNamespace);
  const tNav = useTranslations("nav");

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <GlassCard elevated className="max-w-md space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-status-error/20 text-red-400">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-foreground">{tTitle(titleKey)}</h1>
        <p className="text-sm text-muted-foreground">{tDesc(descKey)}</p>
        <Button variant="glass" asChild>
          <Link href={backHref}>{tNav("overview")}</Link>
        </Button>
      </GlassCard>
    </div>
  );
}
