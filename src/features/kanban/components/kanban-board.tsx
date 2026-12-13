"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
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
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { SelectMenu } from "@/components/ui/select-menu";
import { apiFetch } from "@/lib/http/api-client";
import { useNotify } from "@/lib/notifications/use-notify";
import { useAppDispatch } from "@/store/hooks";
import { adjustPendingApprovals } from "@/store/slices/workspace.slice";
import type { TaskItemDTO, UserSummaryDTO } from "@/features/tasks/types";
import { TASK_STATUSES, type TaskPriority, type TaskStatus } from "@/types/domain";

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

const COLUMN_META: Array<{ status: TaskStatus; dotClass: string }> = [
  { status: "backlog", dotClass: "bg-slate-400" },
  { status: "todo", dotClass: "bg-amethyst-400" },
  { status: "in_progress", dotClass: "bg-blue-400" },
  { status: "pending_approval", dotClass: "bg-amber-400" },
  { status: "done", dotClass: "bg-emerald-400" },
];

const COLUMN_IDS = new Set<string>(TASK_STATUSES);

function isColumnId(id: string): id is TaskStatus {
  return COLUMN_IDS.has(id);
}

function priorityBadgeVariant(priority: TaskPriority) {
  if (priority === "urgent") return "danger" as const;
  if (priority === "high") return "warning" as const;
  if (priority === "medium") return "info" as const;
  return "amethyst" as const;
}

function CardContent({
  task,
  priorityLabel,
  dragHandleProps,
  canWork,
  isOverlay = false,
}: {
  task: TaskItemDTO;
  priorityLabel: string;
  dragHandleProps?: Record<string, unknown>;
  canWork: boolean;
  isOverlay?: boolean;
}) {
  const doneSubs = task.subtasks.filter((s) => s.completed).length;

  return (
    <div
      className={`group rounded-xl border bg-white/90 p-3.5 dark:bg-amethyst-800/85 ${
        isOverlay
          ? "rotate-[1deg] border-amethyst-400 shadow-2xl ring-2 ring-amethyst-400/40"
          : "border-amethyst-300/35 shadow-sm hover:border-amethyst-400/70 dark:border-amethyst-400/25"
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <Badge variant={priorityBadgeVariant(task.priority)} className="text-[10px]">
          {priorityLabel}
        </Badge>
        {canWork ? (
          <button
            type="button"
            {...dragHandleProps}
            onClick={(e) => e.stopPropagation()}
            aria-label="Drag task card"
            className="cursor-grab touch-none rounded p-1 text-muted-foreground/70 hover:bg-amethyst-600/15 hover:text-foreground active:cursor-grabbing"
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
            <span className="inline-flex items-center gap-1" dir="ltr">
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

function SortableKanbanCard({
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
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !canWork,
    data: { type: "task", status: task.status },
  });

  // Never mix Tailwind `transition-all` with dnd-kit transform — use dnd-kit's native transition only
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={() => onSelect(task.id)}
      className="cursor-pointer select-none"
    >
      <CardContent
        task={task}
        priorityLabel={priorityLabel}
        canWork={canWork}
        dragHandleProps={{ ...attributes, ...listeners }}
      />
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
  const { setNodeRef, isOver } = useDroppable({
    id: status,
    data: { type: "column", status },
  });

  const itemIds = useMemo(() => tasks.map((t) => t.id), [tasks]);

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[440px] w-[290px] shrink-0 flex-col rounded-2xl border p-3.5 transition-colors duration-150 ${
        isOver
          ? "border-amethyst-400 bg-amethyst-600/15 ring-1 ring-amethyst-400/35"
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

      <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
        <div className="flex flex-1 flex-col gap-2.5">
          {tasks.map((task) => (
            <SortableKanbanCard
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
      </SortableContext>
    </div>
  );
}

/**
 * Pointer-first collision detection: uses exact pointer hit (`pointerWithin`)
 * when cursor is inside a column or card, falling back cleanly to `closestCorners`.
 * Eliminates unpredictable column jumps on horizontal Kanban boards.
 */
const kanbanCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    return pointerCollisions;
  }
  return closestCorners(args);
};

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

  const [tasks, setTasks] = useState<TaskItemDTO[]>(() =>
    [...initialTasks].sort((a, b) => a.position - b.position)
  );
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [movingTaskId, setMovingTaskId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(initialOpenTaskId);
  const [mobileColumn, setMobileColumn] = useState<TaskStatus>("todo");
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");

  // Snapshot taken at drag start for reliable cross-column rollback & original status comparison
  const dragOriginRef = useRef<{
    snapshot: TaskItemDTO[];
    originalStatus: TaskStatus;
    originalPosition: number;
    version: number;
  } | null>(null);
  const inFlightMoveRef = useRef<Set<string>>(new Set());

  // New Task Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState<TaskPriority>("high");
  const [newStatus, setNewStatus] = useState<TaskStatus>("todo");
  const [newAssigneeId, setNewAssigneeId] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [creating, setCreating] = useState(false);

  // Precision sensors preventing accidental drag during clicks or scrolling
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const refreshBoard = useCallback(async () => {
    try {
      const res = await apiFetch<{ tasks: TaskItemDTO[] }>(
        `/api/workspaces/${workspaceId}/tasks?projectId=${projectId}&limit=100`
      );
      setTasks(res.tasks.sort((a, b) => a.position - b.position));
    } catch {
      // Keep current optimistic board state if background refresh fails
    }
  }, [workspaceId, projectId]);

  const handleCloseDrawer = useCallback(() => {
    setSelectedTaskId(null);
  }, []);

  const filteredTasks = useMemo(
    () =>
      tasks.filter((item) => {
        const matchesSearch =
          !search.trim() || item.title.toLowerCase().includes(search.trim().toLowerCase());
        const matchesPriority = priorityFilter === "all" || item.priority === priorityFilter;
        return matchesSearch && matchesPriority;
      }),
    [tasks, search, priorityFilter]
  );

  const tasksByColumn = useMemo(() => {
    const map: Record<TaskStatus, TaskItemDTO[]> = {
      backlog: [],
      todo: [],
      in_progress: [],
      pending_approval: [],
      done: [],
    };
    for (const item of filteredTasks) {
      map[item.status].push(item);
    }
    return map;
  }, [filteredTasks]);

  const activeTask = activeTaskId ? tasks.find((item) => item.id === activeTaskId) ?? null : null;
  const selectedTaskPreview = selectedTaskId
    ? tasks.find((item) => item.id === selectedTaskId) ?? null
    : null;

  function findContainer(id: string, list: TaskItemDTO[]): TaskStatus | null {
    if (isColumnId(id)) return id;
    return list.find((item) => item.id === id)?.status ?? null;
  }

  function handleDragStart(event: DragStartEvent) {
    const id = String(event.active.id);
    const task = tasks.find((item) => item.id === id);
    if (!task) return;
    setActiveTaskId(id);
    dragOriginRef.current = {
      snapshot: tasks,
      originalStatus: task.status,
      originalPosition: tasks.filter((x) => x.status === task.status).findIndex((x) => x.id === id),
      version: task.version,
    };
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    setTasks((prev) => {
      const activeContainer = findContainer(activeId, prev);
      const overContainer = findContainer(overId, prev);
      if (!activeContainer || !overContainer || activeContainer === overContainer) {
        return prev;
      }

      const activeItem = prev.find((item) => item.id === activeId);
      if (!activeItem) return prev;

      const withoutActive = prev.filter((item) => item.id !== activeId);
      const updatedActive: TaskItemDTO = { ...activeItem, status: overContainer };

      if (isColumnId(overId)) {
        return [...withoutActive, updatedActive];
      }

      const overIdx = withoutActive.findIndex((item) => item.id === overId);
      if (overIdx === -1) return [...withoutActive, updatedActive];

      const next = [...withoutActive];
      next.splice(overIdx, 0, updatedActive);
      return next;
    });
  }

  function handleDragCancel() {
    setActiveTaskId(null);
    if (dragOriginRef.current) {
      setTasks(dragOriginRef.current.snapshot);
      dragOriginRef.current = null;
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveTaskId(null);
    const origin = dragOriginRef.current;
    dragOriginRef.current = null;

    const { active, over } = event;
    if (!over || !origin) {
      if (origin) setTasks(origin.snapshot);
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);

    let finalTasks = tasks;
    const activeContainer = findContainer(activeId, finalTasks);
    const overContainer = findContainer(overId, finalTasks);

    if (!activeContainer || !overContainer) {
      setTasks(origin.snapshot);
      return;
    }

    // Within-column reordering
    if (activeContainer === overContainer && activeId !== overId && !isColumnId(overId)) {
      const colTasks = finalTasks.filter((item) => item.status === activeContainer);
      const oldIdx = colTasks.findIndex((item) => item.id === activeId);
      const newIdx = colTasks.findIndex((item) => item.id === overId);
      if (oldIdx !== -1 && newIdx !== -1 && oldIdx !== newIdx) {
        const reorderedCol = arrayMove(colTasks, oldIdx, newIdx).map((item, idx) => ({
          ...item,
          position: idx,
        }));
        finalTasks = [
          ...finalTasks.filter((item) => item.status !== activeContainer),
          ...reorderedCol,
        ];
        setTasks(finalTasks);
      }
    } else {
      // Re-index positions cleanly in destination column
      let idx = 0;
      finalTasks = finalTasks.map((item) =>
        item.status === activeContainer ? { ...item, position: idx++ } : item
      );
      setTasks(finalTasks);
    }

    const finalColTasks = finalTasks.filter((item) => item.status === activeContainer);
    const targetPosition = Math.max(
      0,
      finalColTasks.findIndex((item) => item.id === activeId)
    );

    if (
      activeContainer === origin.originalStatus &&
      targetPosition === origin.originalPosition
    ) {
      return;
    }

    if (inFlightMoveRef.current.has(activeId)) {
      return;
    }
    inFlightMoveRef.current.add(activeId);

    try {
      const res = await apiFetch<{
        task: { version: number; status: TaskStatus; position: number };
      }>(`/api/workspaces/${workspaceId}/tasks/${activeId}/move`, {
        method: "PATCH",
        body: JSON.stringify({
          status: activeContainer,
          position: targetPosition,
          expectedVersion: origin.version,
        }),
      });

      setTasks((prev) =>
        prev.map((item) =>
          item.id === activeId
            ? {
                ...item,
                status: res.task.status,
                position: res.task.position,
                version: res.task.version,
              }
            : item
        )
      );

      if (res.task.status === "pending_approval" && origin.originalStatus !== "pending_approval") {
        dispatch(adjustPendingApprovals(1));
        notify.success("taskSubmittedApproval");
      } else if (
        origin.originalStatus === "pending_approval" &&
        res.task.status !== "pending_approval"
      ) {
        dispatch(adjustPendingApprovals(-1));
      }
    } catch (error) {
      setTasks(origin.snapshot);
      notify.apiError(error, "taskMoveFailed");
    } finally {
      inFlightMoveRef.current.delete(activeId);
    }
  }

  async function handleQuickStatusChange(taskId: string, nextStatus: TaskStatus) {
    if (!canWork) return;
    const target = tasks.find((item) => item.id === taskId);
    if (!target || target.status === nextStatus) return;

    if (nextStatus === "done" && requireManagerApproval && !canApprove) {
      notify.error("taskMoveFailed");
      return;
    }

    if (inFlightMoveRef.current.has(taskId)) return;
    inFlightMoveRef.current.add(taskId);
    setMovingTaskId(taskId);

    const snapshot = tasks;
    const originalStatus = target.status;
    const destCount = tasks.filter((item) => item.status === nextStatus).length;

    // Optimistic update
    setTasks((prev) =>
      prev.map((item) =>
        item.id === taskId ? { ...item, status: nextStatus, position: destCount } : item
      )
    );

    try {
      const res = await apiFetch<{
        task: { version: number; status: TaskStatus; position: number };
      }>(`/api/workspaces/${workspaceId}/tasks/${taskId}/move`, {
        method: "PATCH",
        body: JSON.stringify({
          status: nextStatus,
          position: destCount,
          expectedVersion: target.version,
        }),
      });

      setTasks((prev) =>
        prev.map((item) =>
          item.id === taskId
            ? {
                ...item,
                status: res.task.status,
                position: res.task.position,
                version: res.task.version,
              }
            : item
        )
      );

      if (res.task.status === "pending_approval" && originalStatus !== "pending_approval") {
        dispatch(adjustPendingApprovals(1));
        notify.success("taskSubmittedApproval");
      } else if (originalStatus === "pending_approval" && res.task.status !== "pending_approval") {
        dispatch(adjustPendingApprovals(-1));
        notify.success("taskMoved");
      } else {
        notify.success("taskMoved");
      }
    } catch (error) {
      setTasks(snapshot);
      notify.apiError(error, "taskMoveFailed");
    } finally {
      inFlightMoveRef.current.delete(taskId);
      setMovingTaskId(null);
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

  const priorityFilterOptions = [
    { value: "all", label: t("allPriorities") },
    { value: "urgent", label: tPriority("urgent") },
    { value: "high", label: tPriority("high") },
    { value: "medium", label: tPriority("medium") },
    { value: "low", label: tPriority("low") },
  ];

  const statusMoveOptions = COLUMN_META.map((col) => ({
    value: col.status,
    label: tStatus(col.status),
    disabled: col.status === "done" && requireManagerApproval && !canApprove,
  }));

  return (
    <div className="min-w-0 max-w-full space-y-5 animate-fade-up sm:space-y-6">
      {/* Board Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="break-words text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {projectName}
            </h1>
            {requireManagerApproval ? (
              <Badge variant="amethyst">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{t("gateOn")}</span>
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{t("subtitle")}</p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
          <div className="min-w-0 sm:w-52">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("filterPlaceholder")}
              startIcon={<Search className="h-3.5 w-3.5" />}
              className="h-9 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1 sm:w-40 sm:flex-none">
              <SelectMenu
                size="sm"
                ariaLabel={t("priorityLabel")}
                value={priorityFilter}
                onChange={setPriorityFilter}
                options={priorityFilterOptions}
              />
            </div>

            {canCreateTask ? (
              <Button size="sm" onClick={() => setCreateOpen(true)} className="shrink-0">
                <Plus className="h-4 w-4" />
                <span>{t("newTask")}</span>
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Mobile Responsive Column Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 sm:hidden">
        {COLUMN_META.map((col) => {
          const count = tasksByColumn[col.status].length;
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

      {/* Sortable Drag & Drop Board */}
      <DndContext
        sensors={sensors}
        collisionDetection={kanbanCollisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragCancel={handleDragCancel}
        onDragEnd={handleDragEnd}
      >
        <div className="hidden gap-4 overflow-x-auto pb-4 sm:flex">
          {COLUMN_META.map((col) => (
            <KanbanColumn
              key={col.status}
              status={col.status}
              title={tStatus(col.status)}
              dotClass={col.dotClass}
              lockedForUser={col.status === "done" && requireManagerApproval && !canApprove}
              lockedTooltip={t("lockedTooltip")}
              dropHereLabel={t("dropHere")}
              tasks={tasksByColumn[col.status]}
              canWork={canWork}
              getPriorityLabel={(p) => tPriority(p)}
              onSelectTask={setSelectedTaskId}
            />
          ))}
        </div>

        {/* Mobile Active Column Cards — Dedicated Touch-Friendly Status Controls */}
        <div className="space-y-3 sm:hidden">
          {tasksByColumn[mobileColumn].length === 0 ? (
            <GlassCard className="py-10 text-center text-xs text-muted-foreground">
              {t("dropHere")}
            </GlassCard>
          ) : (
            tasksByColumn[mobileColumn].map((task) => {
              const isMoving = movingTaskId === task.id;
              return (
                <div
                  key={task.id}
                  className="space-y-2 rounded-xl"
                >
                  <div onClick={() => setSelectedTaskId(task.id)} className="cursor-pointer">
                    <CardContent
                      task={task}
                      canWork={false}
                      priorityLabel={tPriority(task.priority)}
                    />
                  </div>
                  {canWork ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-2 rounded-xl border border-amethyst-300/25 bg-white/70 px-3 py-2 dark:border-amethyst-400/20 dark:bg-amethyst-900/60"
                    >
                      <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                        {t("quickStatusLabel")}:
                      </span>
                      <div className="min-w-0 flex-1">
                        <SelectMenu
                          size="sm"
                          ariaLabel={t("quickStatusLabel")}
                          disabled={isMoving}
                          value={task.status}
                          onChange={(val) => void handleQuickStatusChange(task.id, val as TaskStatus)}
                          options={statusMoveOptions}
                        />
                      </div>
                      {isMoving ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amethyst-400" />
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>

        <DragOverlay dropAnimation={null}>
          {activeTask ? (
            <div className="w-[274px]">
              <CardContent
                task={activeTask}
                priorityLabel={tPriority(activeTask.priority)}
                canWork={canWork}
                isOverlay
              />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Flicker-Free Task Detail Drawer */}
      {selectedTaskId ? (
        <LazyTaskDetailDrawer
          workspaceId={workspaceId}
          taskId={selectedTaskId}
          initialTaskPreview={selectedTaskPreview}
          canApprove={canApprove}
          canDelete={canCreateTask}
          canWork={canWork}
          onClose={handleCloseDrawer}
          onTaskUpdated={refreshBoard}
        />
      ) : null}

      {/* Create Task Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t("modalTitle")}
        size="md"
        closeLabel={tCommon("cancel")}
      >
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
              className="w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 p-3 text-sm text-foreground outline-none focus:border-amethyst-400 focus:ring-2 focus:ring-amethyst-400/30 dark:border-amethyst-400/25 dark:bg-amethyst-900/75"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-muted-foreground">
                {t("priorityLabel")}
              </label>
              <SelectMenu
                value={newPriority}
                onChange={(val) => setNewPriority(val as TaskPriority)}
                options={[
                  { value: "low", label: tPriority("low") },
                  { value: "medium", label: tPriority("medium") },
                  { value: "high", label: tPriority("high") },
                  { value: "urgent", label: tPriority("urgent") },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-muted-foreground">
                {t("columnLabel")}
              </label>
              <SelectMenu
                value={newStatus}
                onChange={(val) => setNewStatus(val as TaskStatus)}
                options={[
                  { value: "backlog", label: tStatus("backlog") },
                  { value: "todo", label: tStatus("todo") },
                  { value: "in_progress", label: tStatus("in_progress") },
                  { value: "pending_approval", label: tStatus("pending_approval") },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-muted-foreground">
                {t("assignToLabel")}
              </label>
              <SelectMenu
                searchable
                value={newAssigneeId}
                onChange={setNewAssigneeId}
                options={[
                  { value: "", label: tCommon("unassigned") },
                  ...workspaceMembers.map((m) => ({ value: m.id, label: m.name })),
                ]}
              />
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
                className="h-10 w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 px-3 text-xs text-foreground outline-none focus:border-amethyst-400 focus:ring-2 focus:ring-amethyst-400/30 dark:border-amethyst-400/25 dark:bg-amethyst-900/75"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end sm:gap-2.5">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setCreateOpen(false)}
              className="w-full sm:w-auto"
            >
              {tCommon("cancel")}
            </Button>
            <Button type="submit" disabled={creating} className="w-full sm:w-auto">
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{t("createCta")}</span>
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
