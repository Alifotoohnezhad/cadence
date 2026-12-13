"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Calendar, CheckSquare, Search, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/http/api-client";
import type { TaskItemDTO } from "@/features/tasks/types";

const LazyTaskDetailDrawer = dynamic(
  () => import("@/features/tasks/components/task-detail-drawer").then((m) => m.TaskDetailDrawer),
  { ssr: false }
);

interface TasksListViewProps {
  workspaceId: string;
  currentUserId: string;
  initialTasks: TaskItemDTO[];
  canApprove: boolean;
  canDelete: boolean;
  canWork: boolean;
}

type FilterTab = "all" | "mine" | "pending_approval" | "high_priority" | "done";

export function TasksListView({
  workspaceId,
  currentUserId,
  initialTasks,
  canApprove,
  canDelete,
  canWork,
}: TasksListViewProps) {
  const t = useTranslations("tasks");
  const tStatus = useTranslations("statuses");
  const tPriority = useTranslations("priorities");
  const tKanban = useTranslations("kanban");
  const [tasks, setTasks] = useState<TaskItemDTO[]>(initialTasks);
  const [tab, setTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const handleCloseDrawer = useCallback(() => setSelectedTaskId(null), []);

  const refreshTasks = useCallback(async () => {
    try {
      const res = await apiFetch<{ tasks: TaskItemDTO[] }>(
        `/api/workspaces/${workspaceId}/tasks?limit=100`
      );
      setTasks(res.tasks);
    } catch {
      // Preserve current list on transient network error
    }
  }, [workspaceId]);

  const selectedTaskPreview = selectedTaskId
    ? tasks.find((item) => item.id === selectedTaskId) ?? null
    : null;

  const filtered = tasks.filter((t) => {
    if (search.trim() && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (tab === "mine") return t.assignees.some((a) => a.id === currentUserId);
    if (tab === "pending_approval") return t.status === "pending_approval";
    if (tab === "high_priority") return t.priority === "urgent" || t.priority === "high";
    if (tab === "done") return t.status === "done";
    return true;
  });

  const tabs: Array<{ id: FilterTab; label: string }> = [
    { id: "all", label: t("tabAll", { count: tasks.length }) },
    {
      id: "mine",
      label: t("tabMine", {
        count: tasks.filter((item) => item.assignees.some((a) => a.id === currentUserId)).length,
      }),
    },
    {
      id: "pending_approval",
      label: t("tabPending", {
        count: tasks.filter((item) => item.status === "pending_approval").length,
      }),
    },
    { id: "high_priority", label: t("tabHigh") },
    { id: "done", label: t("tabDone") },
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      {/* Tabs + Search */}
      <GlassCard className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                tab === item.id
                  ? "bg-amethyst-600 text-white shadow-amethyst-glow"
                  : "text-muted-foreground hover:bg-amethyst-600/10 hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-64">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            startIcon={<Search className="h-4 w-4" />}
            className="h-9 text-xs"
          />
        </div>
      </GlassCard>

      {/* Tasks Table */}
      <GlassCard elevated className="overflow-x-auto p-0">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-14 text-center">
            <CheckSquare className="h-8 w-8 text-amethyst-400/70" />
            <p className="text-sm font-semibold text-foreground">{t("empty")}</p>
          </div>
        ) : (
          <table className="w-full text-start text-sm">
            <thead className="border-b border-border/30 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-5 py-3.5 text-start">{t("colTask")}</th>
                <th className="px-5 py-3.5 text-start">{t("colProject")}</th>
                <th className="px-5 py-3.5 text-start">{t("colStatus")}</th>
                <th className="px-5 py-3.5 text-start">{t("colPriority")}</th>
                <th className="px-5 py-3.5 text-start">{t("colDue")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/25">
              {filtered.map((task) => (
                <tr
                  key={task.id}
                  onClick={() => setSelectedTaskId(task.id)}
                  className="cursor-pointer transition-colors hover:bg-amethyst-600/10"
                >
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-foreground">{task.title}</p>
                    {task.subtasks.length > 0 ? (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {tKanban("subtasksLabel")}: {task.subtasks.filter((s) => s.completed).length}/
                        {task.subtasks.length}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-muted-foreground">{task.projectName}</td>
                  <td className="px-5 py-3.5">
                    <Badge
                      variant={
                        task.status === "done"
                          ? "success"
                          : task.status === "pending_approval"
                            ? "warning"
                            : "info"
                      }
                    >
                      {task.status === "pending_approval" ? (
                        <ShieldCheck className="h-3 w-3" />
                      ) : null}
                      <span>{tStatus(task.status)}</span>
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge
                      variant={
                        task.priority === "urgent"
                          ? "danger"
                          : task.priority === "high"
                            ? "warning"
                            : "amethyst"
                      }
                    >
                      {tPriority(task.priority)}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-muted-foreground">
                    {task.dueDate ? (
                      <span className="inline-flex items-center gap-1" dir="ltr">
                        <Calendar className="h-3.5 w-3.5" />
                        {task.dueDate.slice(0, 10)}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </GlassCard>

      {selectedTaskId ? (
        <LazyTaskDetailDrawer
          workspaceId={workspaceId}
          taskId={selectedTaskId}
          initialTaskPreview={selectedTaskPreview}
          canApprove={canApprove}
          canDelete={canDelete}
          canWork={canWork}
          onClose={handleCloseDrawer}
          onTaskUpdated={refreshTasks}
        />
      ) : null}
    </div>
  );
}
