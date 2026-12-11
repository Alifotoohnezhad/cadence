"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertTriangle,
  Calendar,
  CheckSquare,
  GripVertical,
  Loader2,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/http/api-client";
import { useNotify } from "@/lib/notifications/use-notify";
import { useAppDispatch } from "@/store/hooks";
import { adjustPendingApprovals } from "@/store/slices/workspace.slice";
import type { TaskItemDTO, UserSummaryDTO } from "@/features/tasks/types";
import type { TaskPriority, TaskStatus } from "@/types/domain";

const LazyTaskDetailDrawer = dynamic(
  () => import("@/features/tasks/components/task-detail-drawer").then((m) => m.TaskDetailDrawer),
  { ssr: false }
);

interface KanbanBoardProps {
  workspaceId: string;
  projectId: string;
  projectName: string;
  requireManagerApproval: boolean;
  initialTasks: TaskItemDTO[];
  workspaceMembers: UserSummaryDTO[];
  canCreateTask: boolean;
  canApprove: boolean;
  canWork: boolean;
  initialOpenTaskId?: string | null;
}

const COLUMNS: Array<{
  status: TaskStatus;
  title: string;
  dotClass: string;
}> = [
  { status: "backlog", title: "Backlog", dotClass: "bg-slate-400" },
  { status: "todo", title: "Todo", dotClass: "bg-amethyst-400" },
  { status: "in_progress", title: "In Progress", dotClass: "bg-blue-400" },
  { status: "pending_approval", title: "Pending Approval", dotClass: "bg-amber-400" },
  { status: "done", title: "Done", dotClass: "bg-emerald-400" },
];

function priorityBadgeVariant(priority: TaskPriority) {
  if (priority === "urgent") return "danger" as const;
  if (priority === "high") return "warning" as const;
  if (priority === "medium") return "info" as const;
  return "amethyst" as const;
}

function KanbanCard({
  task,
  canWork,
  priorityLabel,
  onSelect,
}: {
  task: TaskItemDTO;
  canWork: boolean;
  priorityLabel: string;
  onSelect: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    disabled: !canWork,
  });

  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined;
  const doneSubs = task.subtasks.filter((s) => s.completed).length;

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={() => onSelect(task.id)}
      className={`group cursor-pointer rounded-xl border border-amethyst-300/35 bg-white/85 p-3.5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-amethyst-400/70 hover:shadow-amethyst-glow dark:border-amethyst-400/25 dark:bg-amethyst-800/80 ${
        isDragging ? "opacity-40" : ""
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <Badge variant={priorityBadgeVariant(task.priority)} className="text-[10px]">
          {priorityLabel}
        </Badge>
        {canWork ? (
          <button
            type="button"
            {...listeners}
            {...attributes}
            onClick={(e) => e.stopPropagation()}
            aria-label="Drag task card"
            className="cursor-grab rounded p-0.5 text-muted-foreground/70 hover:text-foreground active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <p className="text-sm font-semibold leading-snug text-foreground group-hover:text-amethyst-400">
        {task.title}
      </p>

      {task.changeRequestReason ? (
        <div className="mt-2 flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-1 text-[10px] font-medium text-amber-400">
          <AlertTriangle className="h-3 w-3 shrink-0" />
          <span className="truncate">{task.changeRequestReason}</span>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-2">
          {task.subtasks.length > 0 ? (
            <span className="inline-flex items-center gap-1">
              <CheckSquare className="h-3 w-3 text-amethyst-400" />
              {doneSubs}/{task.subtasks.length}
            </span>
          ) : null}
          {task.dueDate ? (
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {task.dueDate.slice(5, 10)}
            </span>
          ) : null}
        </div>

        <div className="flex -space-x-1.5 rtl:space-x-reverse">
          {task.assignees.slice(0, 3).map((a) => (
            <span
              key={a.id}
              title={a.name}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-background bg-amethyst-600 text-[10px] font-bold text-white"
            >
              {a.name.slice(0, 1).toUpperCase()}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function KanbanColumn({
  status,
  title,
  dotClass,
  lockedForUser,
  lockedTooltip,
  dropHereLabel,
  tasks,
  canWork,
  getPriorityLabel,
  onSelectTask,
}: {
  status: TaskStatus;
  title: string;
  dotClass: string;
  lockedForUser: boolean;
  lockedTooltip: string;
  dropHereLabel: string;
  tasks: TaskItemDTO[];
  canWork: boolean;
  getPriorityLabel: (p: TaskPriority) => string;
  onSelectTask: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[420px] w-[285px] shrink-0 flex-col rounded-2xl border p-3.5 transition-colors ${
        isOver
          ? "border-amethyst-400 bg-amethyst-600/15"
          : "border-amethyst-300/30 bg-white/45 dark:border-amethyst-400/20 dark:bg-amethyst-900/50"
      }`}
    >
      <div className="mb-3.5 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${dotClass}`} />
          <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">{title}</h2>
          <span className="rounded-full bg-amethyst-600/15 px-2 py-0.5 text-[11px] font-bold text-amethyst-400">
            {tasks.length}
          </span>
        </div>
        {lockedForUser ? (
          <span title={lockedTooltip}>
            <Lock className="h-3.5 w-3.5 text-amber-400" />
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-2.5">
        {tasks.map((task) => (
          <KanbanCard
            key={task.id}
            task={task}
            canWork={canWork}
            priorityLabel={getPriorityLabel(task.priority)}
            onSelect={onSelectTask}
          />
        ))}
        {tasks.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/35 p-4 text-center text-xs text-muted-foreground/70">
            {dropHereLabel}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function KanbanBoard({
  workspaceId,
  projectId,
  projectName,
  requireManagerApproval,
  initialTasks,
  workspaceMembers,
  canCreateTask,
  canApprove,
  canWork,
  initialOpenTaskId = null,
}: KanbanBoardProps) {
  const dispatch = useAppDispatch();
  const notify = useNotify();
  const t = useTranslations("kanban");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("statuses");
  const tPriority = useTranslations("priorities");
  const [tasks, setTasks] = useState<TaskItemDTO[]>(initialTasks);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(initialOpenTaskId);
  const [mobileColumn, setMobileColumn] = useState<TaskStatus>("todo");
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");

  // New Task Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState<TaskPriority>("high");
  const [newStatus, setNewStatus] = useState<TaskStatus>("todo");
  const [newAssigneeId, setNewAssigneeId] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [creating, setCreating] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const refreshBoard = useCallback(async () => {
    try {
      const res = await apiFetch<{ tasks: TaskItemDTO[] }>(
        `/api/workspaces/${workspaceId}/tasks?projectId=${projectId}&limit=100`
      );
      setTasks(res.tasks);
    } catch {
      // Keep current optimistic board state if background refresh fails
    }
  }, [workspaceId, projectId]);

  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      !search.trim() || t.title.toLowerCase().includes(search.toLowerCase());
    const matchesPriority = priorityFilter === "all" || t.priority === priorityFilter;
    return matchesSearch && matchesPriority;
  });

  const activeTask = activeTaskId ? tasks.find((t) => t.id === activeTaskId) ?? null : null;

  function handleDragStart(event: DragStartEvent) {
    setActiveTaskId(String(event.active.id));
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveTaskId(null);
    const { active, over } = event;
    if (!over) return;

    const draggedId = String(active.id);
    const targetStatus = String(over.id) as TaskStatus;
    const currentTask = tasks.find((t) => t.id === draggedId);
    if (!currentTask || currentTask.status === targetStatus) return;

    // Optimistic UI update
    const previousSnapshot = tasks;
    setTasks((prev) =>
      prev.map((t) => (t.id === draggedId ? { ...t, status: targetStatus } : t))
    );

    try {
      const res = await apiFetch<{ task: { version: number; status: TaskStatus } }>(
        `/api/workspaces/${workspaceId}/tasks/${draggedId}/move`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: targetStatus,
            position: 0,
            expectedVersion: currentTask.version,
          }),
        }
      );

      setTasks((prev) =>
        prev.map((t) =>
          t.id === draggedId ? { ...t, status: res.task.status, version: res.task.version } : t
        )
      );

      if (res.task.status === "pending_approval" && currentTask.status !== "pending_approval") {
        dispatch(adjustPendingApprovals(1));
        notify.success("taskSubmittedApproval");
      } else if (
        currentTask.status === "pending_approval" &&
        res.task.status !== "pending_approval"
      ) {
        dispatch(adjustPendingApprovals(-1));
      }
    } catch (error) {
      // Automatic Optimistic Rollback on 403 MANAGER_APPROVAL_REQUIRED or 409 conflict
      setTasks(previousSnapshot);
      notify.apiError(error, "taskMoveFailed");
    }
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (newTitle.trim().length < 2) {
      notify.error("taskCreateFailed");
      return;
    }

    setCreating(true);
    try {
      await apiFetch(`/api/workspaces/${workspaceId}/tasks`, {
        method: "POST",
        body: JSON.stringify({
          projectId,
          title: newTitle.trim(),
          description: newDesc.trim() || undefined,
          priority: newPriority,
          status: newStatus,
          assigneeIds: newAssigneeId ? [newAssigneeId] : [],
          dueDate: newDueDate || null,
        }),
      });
      if (newStatus === "pending_approval") {
        dispatch(adjustPendingApprovals(1));
      }
      setNewTitle("");
      setNewDesc("");
      setNewDueDate("");
      setCreateOpen(false);
      notify.success("taskCreated");
      await refreshBoard();
    } catch (error) {
      notify.apiError(error, "taskCreateFailed");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Board Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{projectName}</h1>
            {requireManagerApproval ? (
              <Badge variant="amethyst">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{t("gateOn")}</span>
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{t("subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-52">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("filterPlaceholder")}
              startIcon={<Search className="h-3.5 w-3.5" />}
              className="h-9 text-xs"
            />
          </div>

          <select
            aria-label={t("priorityLabel")}
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-9 rounded-[10px] border border-amethyst-200/80 bg-white/85 px-3 text-xs font-semibold text-foreground outline-none dark:border-amethyst-400/35 dark:bg-amethyst-900/75"
          >
            <option value="all">{t("allPriorities")}</option>
            <option value="urgent">{tPriority("urgent")}</option>
            <option value="high">{tPriority("high")}</option>
            <option value="medium">{tPriority("medium")}</option>
            <option value="low">{tPriority("low")}</option>
          </select>

          {canCreateTask ? (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>{t("newTask")}</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Mobile Responsive Column Tabs (Figma 03 · Responsive Mobile Kanban) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 sm:hidden">
        {COLUMNS.map((col) => {
          const count = filteredTasks.filter((tItem) => tItem.status === col.status).length;
          return (
            <button
              key={col.status}
              type="button"
              onClick={() => setMobileColumn(col.status)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                mobileColumn === col.status
                  ? "border-amethyst-400 bg-amethyst-600/25 text-foreground"
                  : "border-border/35 bg-white/40 text-muted-foreground dark:bg-amethyst-900/40"
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${col.dotClass}`} />
              <span>{tStatus(col.status)}</span>
              <span className="opacity-75">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Horizontal Scrollable Drag & Drop Board */}
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="hidden gap-4 overflow-x-auto pb-4 sm:flex">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.status}
              status={col.status}
              title={tStatus(col.status)}
              dotClass={col.dotClass}
              lockedForUser={col.status === "done" && requireManagerApproval && !canApprove}
              lockedTooltip={t("lockedTooltip")}
              dropHereLabel={t("dropHere")}
              tasks={filteredTasks.filter((tItem) => tItem.status === col.status)}
              canWork={canWork}
              getPriorityLabel={(p) => tPriority(p)}
              onSelectTask={setSelectedTaskId}
            />
          ))}
        </div>

        {/* Mobile Active Column Cards */}
        <div className="space-y-3 sm:hidden">
          {filteredTasks.filter((tItem) => tItem.status === mobileColumn).length === 0 ? (
            <GlassCard className="py-10 text-center text-xs text-muted-foreground">
              {t("dropHere")}
            </GlassCard>
          ) : (
            filteredTasks
              .filter((tItem) => tItem.status === mobileColumn)
              .map((task) => (
                <KanbanCard
                  key={task.id}
                  task={task}
                  canWork={canWork}
                  priorityLabel={tPriority(task.priority)}
                  onSelect={setSelectedTaskId}
                />
              ))
          )}
        </div>

        <DragOverlay>
          {activeTask ? (
            <div className="w-[260px] rounded-xl border border-amethyst-400 bg-amethyst-800/95 p-3.5 shadow-amethyst-glow">
              <p className="text-sm font-semibold text-white">{activeTask.title}</p>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Lazy-Loaded Task Detail Slide-Over */}
      {selectedTaskId ? (
        <LazyTaskDetailDrawer
          workspaceId={workspaceId}
          taskId={selectedTaskId}
          canApprove={canApprove}
          canDelete={canCreateTask}
          canWork={canWork}
          onClose={() => setSelectedTaskId(null)}
          onTaskUpdated={refreshBoard}
        />
      ) : null}

      {/* Create Task Modal */}
      {createOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-amethyst-950/70 px-4 backdrop-blur-sm"
          onClick={() => setCreateOpen(false)}
        >
          <GlassCard
            elevated
            className="w-full max-w-lg animate-fade-up space-y-5 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">{t("modalTitle")}</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label={tCommon("cancel")}
                className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4">
              <Input
                label={t("titleLabel")}
                placeholder={t("titlePlaceholder")}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
                autoFocus
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-muted-foreground">
                  {t("descLabel")}
                </label>
                <textarea
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder={t("descPlaceholder")}
                  className="w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 p-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-amethyst-400 dark:border-amethyst-400/30 dark:bg-amethyst-950/65"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-muted-foreground">
                    {t("priorityLabel")}
                  </label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                    className="h-10 w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 px-3 text-xs font-semibold text-foreground dark:border-amethyst-400/30 dark:bg-amethyst-950/65"
                  >
                    <option value="low">{tPriority("low")}</option>
                    <option value="medium">{tPriority("medium")}</option>
                    <option value="high">{tPriority("high")}</option>
                    <option value="urgent">{tPriority("urgent")}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-muted-foreground">
                    {t("columnLabel")}
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as TaskStatus)}
                    className="h-10 w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 px-3 text-xs font-semibold text-foreground dark:border-amethyst-400/30 dark:bg-amethyst-950/65"
                  >
                    <option value="backlog">{tStatus("backlog")}</option>
                    <option value="todo">{tStatus("todo")}</option>
                    <option value="in_progress">{tStatus("in_progress")}</option>
                    <option value="pending_approval">{tStatus("pending_approval")}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-muted-foreground">
                    {t("assignToLabel")}
                  </label>
                  <select
                    value={newAssigneeId}
                    onChange={(e) => setNewAssigneeId(e.target.value)}
                    className="h-10 w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 px-3 text-xs font-semibold text-foreground dark:border-amethyst-400/30 dark:bg-amethyst-950/65"
                  >
                    <option value="">{tCommon("unassigned")}</option>
                    {workspaceMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-muted-foreground">
                    {t("dueDateLabel")}
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="h-10 w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 px-3 text-xs text-foreground dark:border-amethyst-400/30 dark:bg-amethyst-950/65"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                  {tCommon("cancel")}
                </Button>
                <Button type="submit" disabled={creating}>
                  {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  <span>{t("createCta")}</span>
                </Button>
              </div>
            </form>
          </GlassCard>
        </div>
      ) : null}
    </div>
  );
}
