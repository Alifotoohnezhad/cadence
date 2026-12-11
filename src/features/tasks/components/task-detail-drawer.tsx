"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/http/api-client";
import { useNotify } from "@/lib/notifications/use-notify";
import { useAppDispatch } from "@/store/hooks";
import { adjustPendingApprovals } from "@/store/slices/workspace.slice";
import type { CommentDTO, SubtaskDTO, TaskItemDTO } from "@/features/tasks/types";
import { TASK_PRIORITIES, TASK_STATUSES, type TaskPriority, type TaskStatus } from "@/types/domain";

interface TaskDetailDrawerProps {
  workspaceId: string;
  taskId: string | null;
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

export function TaskDetailDrawer({
  workspaceId,
  taskId,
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
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [task, setTask] = useState<TaskItemDTO | null>(null);
  const [comments, setComments] = useState<CommentDTO[]>([]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [subtasks, setSubtasks] = useState<SubtaskDTO[]>([]);
  const [newSubtask, setNewSubtask] = useState("");

  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectBox, setShowRejectBox] = useState(false);

  useEffect(() => {
    if (!taskId) return;
    let active = true;
    setLoading(true);
    apiFetch<TaskDetailResponse>(`/api/workspaces/${workspaceId}/tasks/${taskId}`)
      .then((res) => {
        if (!active) return;
        setTask(res.task);
        setComments(res.comments);
        setTitle(res.task.title);
        setDescription(res.task.description);
        setStatus(res.task.status);
        setPriority(res.task.priority);
        setDueDate(res.task.dueDate ? res.task.dueDate.slice(0, 10) : "");
        setSubtasks(res.task.subtasks ?? []);
      })
      .catch((err) => {
        notify.apiError(err, "taskLoadFailed");
        onClose();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [taskId, workspaceId, onClose, notify]);

  if (!taskId) return null;

  async function handleSaveChanges() {
    if (!task) return;
    setSaving(true);
    try {
      await apiFetch(`/api/workspaces/${workspaceId}/tasks/${task.id}`, {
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
      notify.success("taskUpdated");
      onTaskUpdated();
      onClose();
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
      onTaskUpdated();
      onClose();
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
      onTaskUpdated();
      onClose();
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
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-amethyst-950/65 backdrop-blur-sm sm:items-stretch"
      onClick={onClose}
    >
      <div
        className="glass-elevated flex h-[88vh] w-full max-w-xl flex-col rounded-t-2xl border-t border-amethyst-400/40 sm:h-full sm:rounded-none sm:rounded-s-2xl sm:border-s sm:border-t-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-border/30 px-5 py-4">
          <div className="flex items-center gap-2">
            <Badge variant="amethyst">{task?.projectName ?? "Task Detail"}</Badge>
            {task?.requireManagerApproval ? (
              <Badge variant="warning" className="text-[10px]">
                <ShieldCheck className="h-3 w-3" />
                {t("drawerApprovalGate")}
              </Badge>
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
            <Button type="button" variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Body */}
        {loading || !task ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-amethyst-400" />
          </div>
        ) : (
          <div className="flex-1 space-y-6 overflow-y-auto p-5">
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
                onChange={(e) => setTitle(e.target.value)}
                disabled={!canWork}
              />

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-muted-foreground">
                    {t("statusLabel")}
                  </label>
                  <select
                    value={status}
                    disabled={!canWork}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="h-10 w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 px-2.5 text-xs font-semibold text-foreground outline-none dark:border-amethyst-400/30 dark:bg-amethyst-950/65"
                  >
                    {TASK_STATUSES.map((s) => (
                      <option
                        key={s}
                        value={s}
                        disabled={s === "done" && task.requireManagerApproval && !canApprove}
                      >
                        {tStatus(s)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-muted-foreground">
                    {t("priorityLabel")}
                  </label>
                  <select
                    value={priority}
                    disabled={!canWork}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="h-10 w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 px-2.5 text-xs font-semibold text-foreground outline-none dark:border-amethyst-400/30 dark:bg-amethyst-950/65"
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {tPriority(p)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2 space-y-1.5 sm:col-span-1">
                  <label className="block text-xs font-semibold text-muted-foreground">
                    {t("dueDateLabel")}
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    disabled={!canWork}
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="h-10 w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 px-2.5 text-xs text-foreground outline-none dark:border-amethyst-400/30 dark:bg-amethyst-950/65"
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
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 p-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-amethyst-400 dark:border-amethyst-400/30 dark:bg-amethyst-950/65"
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
                    key={`${st.title}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/35 bg-white/40 px-3 py-2 text-xs dark:bg-amethyst-900/50"
                  >
                    <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        disabled={!canWork}
                        checked={st.completed}
                        onChange={() =>
                          setSubtasks((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, completed: !item.completed } : item
                            )
                          )
                        }
                        className="h-4 w-4 accent-amethyst-600"
                      />
                      <span className={st.completed ? "line-through opacity-60" : "text-foreground"}>
                        {st.title}
                      </span>
                    </label>
                    {canWork ? (
                      <button
                        type="button"
                        onClick={() => setSubtasks((prev) => prev.filter((_, i) => i !== idx))}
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
              <div className="flex justify-end">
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
        )}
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
    </div>
  );
}
