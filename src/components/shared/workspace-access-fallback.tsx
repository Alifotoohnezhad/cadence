"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";

export function WorkspaceAccessFallback({ status }: { status: number }) {
  const tErrors = useTranslations("errors");
  const tCommon = useTranslations("common");

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <GlassCard elevated className="max-w-md space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-status-error/20 text-red-400">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-foreground">
          {status === 404 ? tErrors("workspaceNotFoundTitle") : tErrors("accessDeniedTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {status === 404 ? tErrors("workspaceNotFoundDesc") : tErrors("accessDeniedDesc")}
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <Button variant="glass" asChild>
            <Link href="/app">{tErrors("myWorkspaces")}</Link>
          </Button>
          <Button asChild>
            <Link href="/onboarding">{tCommon("createWorkspace")}</Link>
          </Button>
        </div>
      </GlassCard>
    </div>
  );
}
