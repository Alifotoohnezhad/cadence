"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { SelectMenu } from "@/components/ui/select-menu";
import { apiFetch } from "@/lib/http/api-client";
import { useNotify } from "@/lib/notifications/use-notify";
import { useAppDispatch } from "@/store/hooks";
import { adjustPendingApprovals } from "@/store/slices/workspace.slice";
import type { CommentDTO, SubtaskDTO, TaskItemDTO } from "@/features/tasks/types";
import { TASK_PRIORITIES, TASK_STATUSES, type TaskPriority, type TaskStatus } from "@/types/domain";

interface TaskDetailDrawerProps {
  workspaceId: string;
  taskId: string | null;
  initialTaskPreview?: TaskItemDTO | null;
  canApprove: boolean;
  canDelete: boolean;
  canWork: boolean;
  onClose: () => void;
  onTaskUpdated: () => void;
}

interface TaskDetailResponse {
  task: TaskItemDTO;
  comments: CommentDTO[];
}

/**
 * Flicker-Free Task Detail Slide-Over Drawer:
 * - Stabilizes effect dependencies (`[taskId, workspaceId]` ONLY) so parent re-renders
 *   or inline callbacks NEVER trigger infinite fetch/loading flicker loops.
 * - Cancels outdated requests with `AbortController` + monotonic sequence guard.
 * - Displays skeleton ONLY on initial cold load; keeps content mounted during refreshes.
 * - Preserves unsaved edits (`isDirty`) and updates in place without closing the drawer.
 */
export function TaskDetailDrawer({
  workspaceId,
  taskId,
  initialTaskPreview = null,
  canApprove,
  canDelete,
  canWork,
  onClose,
  onTaskUpdated,
}: TaskDetailDrawerProps) {
  const locale = useLocale();
  const dispatch = useAppDispatch();
  const notify = useNotify();
  const t = useTranslations("kanban");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("statuses");
  const tPriority = useTranslations("priorities");
  const tConfirm = useTranslations("confirm");

  // Keep latest callbacks in refs so `useEffect` never re-runs when parent re-renders
  const onCloseRef = useRef(onClose);
  const onTaskUpdatedRef = useRef(onTaskUpdated);
  const notifyRef = useRef(notify);
  onCloseRef.current = onClose;
  onTaskUpdatedRef.current = onTaskUpdated;
  notifyRef.current = notify;

  const requestSeqRef = useRef(0);
  const isDirtyRef = useRef(false);

  const [initialLoading, setInitialLoading] = useState(!initialTaskPreview);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [task, setTask] = useState<TaskItemDTO | null>(initialTaskPreview);
  const [comments, setComments] = useState<CommentDTO[]>([]);

  const [title, setTitle] = useState(initialTaskPreview?.title ?? "");
  const [description, setDescription] = useState(initialTaskPreview?.description ?? "");
  const [status, setStatus] = useState<TaskStatus>(initialTaskPreview?.status ?? "todo");
  const [priority, setPriority] = useState<TaskPriority>(initialTaskPreview?.priority ?? "medium");
  const [dueDate, setDueDate] = useState(
    initialTaskPreview?.dueDate ? initialTaskPreview.dueDate.slice(0, 10) : ""
  );
  const [subtasks, setSubtasks] = useState<SubtaskDTO[]>(initialTaskPreview?.subtasks ?? []);
  const [newSubtask, setNewSubtask] = useState("");
  const [isDirty, setIsDirty] = useState(false);

  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectBox, setShowRejectBox] = useState(false);

  const applyTaskToForm = useCallback((nextTask: TaskItemDTO) => {
    setTitle(nextTask.title);
    setDescription(nextTask.description);
    setStatus(nextTask.status);
    setPriority(nextTask.priority);
    setDueDate(nextTask.dueDate ? nextTask.dueDate.slice(0, 10) : "");
    setSubtasks(nextTask.subtasks ?? []);
    setIsDirty(false);
    isDirtyRef.current = false;
  }, []);

  const fetchTaskDetails = useCallback(
    async (targetTaskId: string, signal?: AbortSignal, background = false) => {
      const seq = ++requestSeqRef.current;
      setLoadError(null);
      if (background) {
        setRefreshing(true);
      } else {
        setInitialLoading(true);
      }

      try {
        const res = await apiFetch<TaskDetailResponse>(
          `/api/workspaces/${workspaceId}/tasks/${targetTaskId}`,
          { signal }
        );
        if (signal?.aborted || seq !== requestSeqRef.current) return;

        setTask(res.task);
        setComments(res.comments);
        if (!background || !isDirtyRef.current) {
          applyTaskToForm(res.task);
        }
      } catch (err) {
        if (signal?.aborted || seq !== requestSeqRef.current) return;
        const msg = err instanceof Error ? err.message : "Could not load task details.";
        setLoadError(msg);
        notifyRef.current.apiError(err, "taskLoadFailed");
      } finally {
        if (!signal?.aborted && seq === requestSeqRef.current) {
          setInitialLoading(false);
          setRefreshing(false);
        }
      }
    },
    [workspaceId, applyTaskToForm]
  );

  // Trigger fetch strictly when `taskId` or `workspaceId` changes
  useEffect(() => {
    if (!taskId) return;
    const controller = new AbortController();
    const hasMatchingPreview = Boolean(initialTaskPreview && initialTaskPreview.id === taskId);
    if (hasMatchingPreview && initialTaskPreview) {
      setTask(initialTaskPreview);
      applyTaskToForm(initialTaskPreview);
      setInitialLoading(false);
    }
    void fetchTaskDetails(taskId, controller.signal, hasMatchingPreview);

    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, workspaceId]);

  // Escape-to-close support
  useEffect(() => {
    if (!taskId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !deleteConfirmOpen) {
        onCloseRef.current();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [taskId, deleteConfirmOpen]);

  if (!taskId || typeof document === "undefined") return null;

  function markDirty() {
    setIsDirty(true);
    isDirtyRef.current = true;
  }

  async function handleSaveChanges() {
    if (!task) return;
    setSaving(true);
    try {
      const res = await apiFetch<{
        task: {
          id: string;
          title: string;
          status: TaskStatus;
          priority: TaskPriority;
          version: number;
          updatedAt: string;
        };
      }>(`/api/workspaces/${workspaceId}/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: title.trim(),
          description,
          status,
          priority,
          dueDate: dueDate || null,
          subtasks,
          expectedVersion: task.version,
        }),
      });
      if (status === "pending_approval" && task.status !== "pending_approval") {
        dispatch(adjustPendingApprovals(1));
      } else if (task.status === "pending_approval" && status !== "pending_approval") {
        dispatch(adjustPendingApprovals(-1));
      }

      // Update task in place WITHOUT closing or remounting the drawer
      setTask((prev) =>
        prev
          ? {
              ...prev,
              title: res.task.title,
              description,
              status: res.task.status,
              priority: res.task.priority,
              dueDate: dueDate || null,
              subtasks,
              version: res.task.version,
              updatedAt: res.task.updatedAt,
            }
          : prev
      );
      setIsDirty(false);
      isDirtyRef.current = false;
      notify.success("taskUpdated");
      onTaskUpdatedRef.current();
    } catch (error) {
      notify.apiError(error, "taskUpdateFailed");
    } finally {
      setSaving(false);
    }
  }

  async function handleApprovalDecision(decision: "approve" | "request_changes") {
    if (!task) return;
    setSaving(true);
    try {
      await apiFetch(`/api/workspaces/${workspaceId}/tasks/${task.id}/approval`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          ...(decision === "request_changes" ? { reason: rejectReason.trim() } : {}),
        }),
      });
      dispatch(adjustPendingApprovals(-1));
      notify.success(decision === "approve" ? "taskApproved" : "taskChangesRequested");
      setShowRejectBox(false);
      setRejectReason("");
      onTaskUpdatedRef.current();
      void fetchTaskDetails(task.id, undefined, true);
    } catch (error) {
      notify.apiError(error, "taskApprovalFailed");
    } finally {
      setSaving(false);
    }
  }

  async function handlePostComment(e: React.FormEvent) {
    e.preventDefault();
    if (!task || !commentText.trim()) return;
    setPostingComment(true);
    try {
      const res = await apiFetch<{ comment: CommentDTO }>(
        `/api/workspaces/${workspaceId}/tasks/${task.id}/comments`,
        {
          method: "POST",
          body: JSON.stringify({ content: commentText.trim() }),
        }
      );
      setComments((prev) => [...prev, res.comment]);
      setCommentText("");
      notify.success("commentPosted");
    } catch (error) {
      notify.apiError(error, "commentPostFailed");
    } finally {
      setPostingComment(false);
    }
  }

  async function handleConfirmDeleteTask() {
    if (!task) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/workspaces/${workspaceId}/tasks/${task.id}`, { method: "DELETE" });
      if (task.status === "pending_approval") {
        dispatch(adjustPendingApprovals(-1));
      }
      setDeleteConfirmOpen(false);
      notify.success("taskDeleted");
      onTaskUpdatedRef.current();
      onCloseRef.current();
    } catch (error) {
      notify.apiError(error, "taskDeleteFailed");
    } finally {
      setDeleting(false);
    }
  }

  function addSubtask() {
    if (!newSubtask.trim()) return;
    setSubtasks((prev) => [...prev, { title: newSubtask.trim(), completed: false }]);
    setNewSubtask("");
    markDirty();
  }

  const statusOptions = TASK_STATUSES.map((s) => ({
    value: s,
    label: tStatus(s),
    disabled: Boolean(s === "done" && task?.requireManagerApproval && !canApprove),
  }));

  const priorityOptions = TASK_PRIORITIES.map((p) => ({
    value: p,
    label: tPriority(p),
  }));

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-end justify-end bg-amethyst-950/70 backdrop-blur-sm sm:items-stretch"
      onClick={() => onCloseRef.current()}
    >
      <div
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        className="flex h-[90dvh] w-full max-w-full min-w-0 flex-col overflow-hidden rounded-t-2xl border-t border-amethyst-300/35 bg-white/95 shadow-2xl backdrop-blur-xl dark:border-amethyst-400/30 dark:bg-[#140B31]/95 sm:h-[100dvh] sm:max-w-xl sm:rounded-none sm:rounded-s-2xl sm:border-s sm:border-t-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-border/30 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2">
            <Badge variant="amethyst" className="truncate">
              {task?.projectName ?? t("drawerApprovalGate")}
            </Badge>
            {task?.requireManagerApproval ? (
              <Badge variant="warning" className="shrink-0 text-[10px]">
                <ShieldCheck className="h-3 w-3" />
                {t("drawerApprovalGate")}
              </Badge>
            ) : null}
            {refreshing ? (
              <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-amethyst-400" />
            ) : null}
          </div>
          <div className="flex items-center gap-1.5">
            {canDelete && task ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={tConfirm("deleteTaskConfirm")}
                onClick={() => setDeleteConfirmOpen(true)}
              >
                <Trash2 className="h-4 w-4 text-red-400" />
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={tCommon("cancel")}
              onClick={() => onCloseRef.current()}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Body — Skeleton ONLY on cold initial load */}
        {initialLoading && !task ? (
          <div className="flex-1 space-y-5 p-5">
            <div className="h-10 w-full animate-pulse rounded-xl bg-amethyst-500/15" />
            <div className="grid grid-cols-3 gap-3">
              <div className="h-10 animate-pulse rounded-xl bg-amethyst-500/15" />
              <div className="h-10 animate-pulse rounded-xl bg-amethyst-500/15" />
              <div className="h-10 animate-pulse rounded-xl bg-amethyst-500/15" />
            </div>
            <div className="h-24 w-full animate-pulse rounded-xl bg-amethyst-500/15" />
            <div className="h-28 w-full animate-pulse rounded-xl bg-amethyst-500/15" />
          </div>
        ) : loadError && !task ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <AlertTriangle className="h-8 w-8 text-amber-400" />
            <p className="text-sm font-semibold text-foreground">{loadError}</p>
            <Button
              type="button"
              variant="glass"
              size="sm"
              onClick={() => void fetchTaskDetails(taskId, undefined, false)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{tCommon("retry")}</span>
            </Button>
          </div>
        ) : task ? (
          <div className="flex-1 space-y-6 overflow-y-auto p-5">
            {loadError ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-300">
                <span>{loadError}</span>
                <button
                  type="button"
                  onClick={() => void fetchTaskDetails(task.id, undefined, true)}
                  className="font-semibold underline"
                >
                  {tCommon("retry")}
                </button>
              </div>
            ) : null}

            {/* Manager Change Request Banner */}
            {task.changeRequestReason ? (
              <div className="rounded-xl border border-amber-400/45 bg-amber-500/15 p-3.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                  <span>{t("changesBanner")}</span>
                </div>
                <p className="mt-1 text-foreground">{task.changeRequestReason}</p>
              </div>
            ) : null}

            {/* Inline Manager Approval Box */}
            {task.status === "pending_approval" && canApprove ? (
              <div className="space-y-3 rounded-xl border border-amethyst-400/50 bg-amethyst-600/15 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-amethyst-200">
                  <ShieldCheck className="h-4 w-4" />
                  <span>{t("awaitingSignOff")}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={saving}
                    onClick={() => handleApprovalDecision("approve")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{t("approveBtn")}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="glass"
                    size="sm"
                    disabled={saving}
                    onClick={() => setShowRejectBox((v) => !v)}
                  >
                    {t("requestChangesBtn")}
                  </Button>
                </div>
                {showRejectBox ? (
                  <div className="space-y-2 pt-1">
                    <textarea
                      rows={2}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder={t("rejectPlaceholder")}
                      className="w-full rounded-lg border border-border/50 bg-background/80 p-2.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-amethyst-400"
                    />
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={saving || rejectReason.trim().length < 3}
                      onClick={() => handleApprovalDecision("request_changes")}
                    >
                      {t("sendBackBtn")}
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Core Fields */}
            <div className="space-y-4">
              <Input
                label={t("titleLabel")}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  markDirty();
                }}
                disabled={!canWork}
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-muted-foreground">
                    {t("statusLabel")}
                  </label>
                  <SelectMenu
                    ariaLabel={t("statusLabel")}
                    value={status}
                    disabled={!canWork}
                    options={statusOptions}
                    onChange={(val) => {
                      setStatus(val as TaskStatus);
                      markDirty();
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-muted-foreground">
                    {t("priorityLabel")}
                  </label>
                  <SelectMenu
                    ariaLabel={t("priorityLabel")}
                    value={priority}
                    disabled={!canWork}
                    options={priorityOptions}
                    onChange={(val) => {
                      setPriority(val as TaskPriority);
                      markDirty();
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-muted-foreground">
                    {t("dueDateLabel")}
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    disabled={!canWork}
                    value={dueDate}
                    onChange={(e) => {
                      setDueDate(e.target.value);
                      markDirty();
                    }}
                    className="h-10 w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 px-2.5 text-xs text-foreground outline-none focus:border-amethyst-400 focus:ring-2 focus:ring-amethyst-400/30 dark:border-amethyst-400/25 dark:bg-amethyst-900/75"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-muted-foreground">
                  {t("descLabel")}
                </label>
                <textarea
                  rows={3}
                  disabled={!canWork}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    markDirty();
                  }}
                  className="w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 p-3 text-sm text-foreground outline-none focus:border-amethyst-400 focus:ring-2 focus:ring-amethyst-400/30 dark:border-amethyst-400/25 dark:bg-amethyst-900/75"
                />
              </div>
            </div>

            {/* Subtasks Checklist */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t("subtasksLabel")} ({subtasks.filter((s) => s.completed).length}/{subtasks.length})
              </p>
              <ul className="space-y-1.5">
                {subtasks.map((st, idx) => (
                  <li
                    key={`${idx}-${st.title}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/35 bg-white/40 px-3 py-2 text-xs dark:bg-amethyst-900/50"
                  >
                    <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        disabled={!canWork}
                        checked={st.completed}
                        onChange={() => {
                          setSubtasks((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, completed: !item.completed } : item
                            )
                          );
                          markDirty();
                        }}
                        className="h-4 w-4 accent-amethyst-600"
                      />
                      <span className={st.completed ? "line-through opacity-60" : "text-foreground"}>
                        {st.title}
                      </span>
                    </label>
                    {canWork ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSubtasks((prev) => prev.filter((_, i) => i !== idx));
                          markDirty();
                        }}
                        className="text-muted-foreground hover:text-red-400"
                        aria-label="Remove subtask"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
              {canWork ? (
                <div className="flex gap-2">
                  <Input
                    value={newSubtask}
                    onChange={(e) => setNewSubtask(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addSubtask();
                      }
                    }}
                    placeholder={t("addSubtaskPlaceholder")}
                    className="h-9 text-xs"
                  />
                  <Button type="button" variant="glass" size="sm" onClick={addSubtask}>
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : null}
            </div>

            {canWork ? (
              <div className="flex items-center justify-end gap-2">
                {isDirty ? (
                  <span className="text-[11px] font-medium text-amber-400">
                    {tCommon("unsavedChanges")}
                  </span>
                ) : null}
                <Button type="button" onClick={handleSaveChanges} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  <span>{tCommon("save")}</span>
                </Button>
              </div>
            ) : null}

            {/* Comments Thread */}
            <div className="space-y-3 border-t border-border/30 pt-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <MessageSquare className="h-3.5 w-3.5 text-amethyst-400" />
                <span>
                  {t("commentsLabel")} ({comments.length})
                </span>
              </div>

              <div className="space-y-2.5">
                {comments.length === 0 ? (
                  <p className="text-xs text-muted-foreground">{t("noComments")}</p>
                ) : (
                  comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-border/35 bg-white/45 p-3 dark:bg-amethyst-900/50"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-foreground">{c.author.name}</span>
                        <span className="text-muted-foreground">
                          {new Date(c.createdAt).toLocaleDateString(
                            locale === "fa" ? "fa-IR" : "en-US"
                          )}
                        </span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-foreground/90">
                        {c.content}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handlePostComment} className="flex gap-2">
                <Input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={t("commentPlaceholder")}
                  className="h-9 text-xs"
                />
                <Button type="submit" size="sm" disabled={postingComment || !commentText.trim()}>
                  {postingComment ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                </Button>
              </form>
            </div>
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={deleteConfirmOpen}
        title={tConfirm("deleteTaskTitle")}
        description={tConfirm("deleteTaskDesc", { title: task?.title ?? "" })}
        confirmLabel={tConfirm("deleteTaskConfirm")}
        cancelLabel={tCommon("cancel")}
        busy={deleting}
        onConfirm={handleConfirmDeleteTask}
        onCancel={() => setDeleteConfirmOpen(false)}
      />
    </div>,
    document.body
  );
}
