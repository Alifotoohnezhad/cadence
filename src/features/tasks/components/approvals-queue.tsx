"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, CheckSquare, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { apiFetch } from "@/lib/http/api-client";
import type { TaskItemDTO } from "@/features/tasks/types";

interface ApprovalsQueueProps {
  workspaceId: string;
  canApprove: boolean;
  initialTasks: TaskItemDTO[];
}

export function ApprovalsQueue({
  workspaceId,
  canApprove,
  initialTasks,
}: ApprovalsQueueProps) {
  const router = useRouter();
  const t = useTranslations("approvals");
  const tCommon = useTranslations("common");
  const tPriority = useTranslations("priorities");
  const [tasks, setTasks] = useState<TaskItemDTO[]>(initialTasks);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  async function decide(taskId: string, decision: "approve" | "request_changes") {
    setBusyId(taskId);
    try {
      await apiFetch(`/api/workspaces/${workspaceId}/tasks/${taskId}/approval`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          ...(decision === "request_changes" ? { reason: reason.trim() } : {}),
        }),
      });
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      setRejectingId(null);
      setReason("");
      toast.success(
        decision === "approve"
          ? "Task approved and moved to Done!"
          : "Changes requested — returned to In Progress."
      );
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not process approval.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("title")}
            </h1>
            <Badge variant="warning">{t("pendingBadge", { count: tasks.length })}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>

        {!canApprove ? <Badge variant="info">{t("readOnlyBadge")}</Badge> : null}
      </div>

      {tasks.length === 0 ? (
        <GlassCard elevated className="flex flex-col items-center gap-3 py-16 text-center">
          <CheckCircle2 className="h-10 w-10 text-status-success" />
          <h2 className="text-lg font-bold text-foreground">{t("emptyTitle")}</h2>
          <p className="max-w-md text-xs text-muted-foreground">{t("emptySub")}</p>
        </GlassCard>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {tasks.map((task) => {
            const doneSubs = task.subtasks.filter((s) => s.completed).length;
            const isBusy = busyId === task.id;
            return (
              <GlassCard elevated key={task.id} className="space-y-4 border-amber-400/35">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="amethyst">{task.projectName}</Badge>
                      <Badge variant={task.priority === "urgent" ? "danger" : "warning"}>
                        {tPriority(task.priority)}
                      </Badge>
                    </div>
                    <h2 className="mt-2.5 text-base font-bold text-foreground">{task.title}</h2>
                  </div>
                  <ShieldCheck className="h-5 w-5 shrink-0 text-amber-400" />
                </div>

                {task.description ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {task.description}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amethyst-600/10 px-3.5 py-2.5 text-xs">
                  <span className="text-muted-foreground">
                    {t("submittedBy")}:{" "}
                    <strong className="text-foreground">
                      {task.submittedBy?.name ?? task.assignees[0]?.name ?? "—"}
                    </strong>
                  </span>
                  {task.subtasks.length > 0 ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                      <CheckSquare className="h-3.5 w-3.5" />
                      {t("subtasksDone", { done: doneSubs, total: task.subtasks.length })}
                    </span>
                  ) : null}
                </div>

                {canApprove ? (
                  <div className="space-y-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => decide(task.id, "approve")}
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>{t("approveBtn")}</span>
                      </Button>

                      <Button
                        type="button"
                        variant="glass"
                        size="sm"
                        disabled={isBusy}
                        onClick={() =>
                          setRejectingId((prev) => (prev === task.id ? null : task.id))
                        }
                      >
                        <XCircle className="h-3.5 w-3.5 text-red-400" />
                        <span>{t("requestChangesBtn")}</span>
                      </Button>
                    </div>

                    {rejectingId === task.id ? (
                      <div className="space-y-2 rounded-xl border border-red-400/35 bg-red-500/10 p-3">
                        <textarea
                          rows={2}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder={t("reasonPlaceholder")}
                          className="w-full rounded-lg border border-border/50 bg-background/80 p-2.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-amethyst-400"
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setRejectingId(null)}
                          >
                            {tCommon("cancel")}
                          </Button>
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            disabled={isBusy || reason.trim().length < 3}
                            onClick={() => decide(task.id, "request_changes")}
                          >
                            {t("sendChangeRequest")}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
