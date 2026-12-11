"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";

export default function WorkspaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Workspace route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[55vh] items-center justify-center px-4">
      <GlassCard elevated className="max-w-md space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-status-error/20 text-red-400">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-foreground">Unable to load workspace data</h2>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Verify your database connection and click retry to reload this workspace section.
        </p>
        <Button type="button" onClick={reset}>
          <RotateCcw className="h-4 w-4" />
          <span>Retry</span>
        </Button>
      </GlassCard>
    </div>
  );
}
