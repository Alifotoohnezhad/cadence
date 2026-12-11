"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  FolderKanban,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { useNotify } from "@/lib/notifications/use-notify";
import { useCreateProjectMutation, useDeleteProjectMutation } from "@/store/api/cadence.api";
import type { ProjectItemDTO } from "@/features/tasks/types";
import type { TaskPriority } from "@/types/domain";

interface ProjectsManagerProps {
  workspaceId: string;
  workspaceSlug: string;
  initialProjects: ProjectItemDTO[];
  canCreate: boolean;
  canDelete: boolean;
}

export function ProjectsManager({
  workspaceId,
  workspaceSlug,
  initialProjects,
  canCreate,
  canDelete,
}: ProjectsManagerProps) {
  const notify = useNotify();
  const t = useTranslations("projects");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("statuses");
  const tPriority = useTranslations("priorities");
  const tNav = useTranslations("nav");
  const tConfirm = useTranslations("confirm");
  const [createProject, { isLoading: submitting }] = useCreateProjectMutation();
  const [deleteProject, { isLoading: deleting }] = useDeleteProjectMutation();

  const [projects, setProjects] = useState<ProjectItemDTO[]>(initialProjects);
  const [projectToDelete, setProjectToDelete] = useState<ProjectItemDTO | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);

  // Create form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("high");
  const [requireManagerApproval, setRequireManagerApproval] = useState(true);

  const filtered = projects.filter((p) => {
    const matchesSearch =
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      notify.error("projectNameTooShort");
      return;
    }

    try {
      const res = await createProject({
        workspaceId,
        name: name.trim(),
        description: description.trim() || undefined,
        priority,
        requireManagerApproval,
      }).unwrap();

      const created: ProjectItemDTO = {
        id: res.project.id,
        name: res.project.name,
        description: res.project.description ?? "",
        priority: res.project.priority,
        status: res.project.status as ProjectItemDTO["status"],
        requireManagerApproval: res.project.requireManagerApproval,
        taskCount: 0,
        doneCount: 0,
        pendingApprovalCount: 0,
        dueDate: null,
        createdAt: new Date().toISOString(),
      };
      setProjects((prev) => [created, ...prev]);
      setName("");
      setDescription("");
      setCreateOpen(false);
      notify.success("projectCreated", { name: created.name });
    } catch (error) {
      notify.apiError(error, "projectCreateFailed");
    }
  }

  async function handleConfirmDeleteProject() {
    if (!projectToDelete) return;
    const target = projectToDelete;
    const previous = projects;
    setProjects((prev) => prev.filter((p) => p.id !== target.id));
    try {
      await deleteProject({ workspaceId, projectId: target.id }).unwrap();
      setProjectToDelete(null);
      notify.success("projectDeleted", { name: target.name });
    } catch (error) {
      setProjects(previous);
      notify.apiError(error, "projectDeleteFailed");
    }
  }

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>

        {canCreate ? (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>{t("newProject")}</span>
          </Button>
        ) : null}
      </div>

      {/* Filters Toolbar */}
      <GlassCard className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex min-w-[220px] flex-1 items-center gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            startIcon={<Search className="h-4 w-4" />}
            className="h-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t("colStatus")}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-[10px] border border-amethyst-200/80 bg-white/85 px-3 text-xs font-semibold text-foreground outline-none dark:border-amethyst-400/35 dark:bg-amethyst-900/75"
          >
            <option value="all">{t("allStatuses")}</option>
            <option value="active">{tStatus("active")}</option>
            <option value="planning">{tStatus("planning")}</option>
            <option value="on_hold">{tStatus("on_hold")}</option>
            <option value="completed">{tStatus("completed")}</option>
          </select>

          <div className="flex items-center rounded-[10px] border border-border/40 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === "grid"
                  ? "bg-amethyst-600 text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === "list"
                  ? "bg-amethyst-600 text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </GlassCard>

      {/* Empty State or Projects */}
      {filtered.length === 0 ? (
        <GlassCard className="flex flex-col items-center gap-3 py-14 text-center">
          <FolderKanban className="h-10 w-10 text-amethyst-400/70" />
          <p className="text-base font-semibold text-foreground">{t("emptyTitle")}</p>
          <p className="max-w-sm text-xs text-muted-foreground">{t("emptySub")}</p>
        </GlassCard>
      ) : viewMode === "grid" ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => {
            const pct =
              project.taskCount > 0 ? Math.round((project.doneCount / project.taskCount) * 100) : 0;
            return (
              <GlassCard
                key={project.id}
                className="glass-interactive flex h-full flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/app/${workspaceSlug}/projects/${project.id}`}
                      className="text-base font-bold text-foreground hover:text-amethyst-400"
                    >
                      {project.name}
                    </Link>
                    <Badge
                      variant={
                        project.priority === "urgent"
                          ? "danger"
                          : project.priority === "high"
                            ? "warning"
                            : "amethyst"
                      }
                      className="shrink-0"
                    >
                      {tPriority(project.priority)}
                    </Badge>
                  </div>

                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {project.description || t("noDesc")}
                  </p>

                  {project.requireManagerApproval ? (
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amethyst-400">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>{t("approvalActive")}</span>
                    </div>
                  ) : null}
                </div>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{t("tasksCompleted", { done: project.doneCount, total: project.taskCount })}</span>
                      <span className="font-semibold text-foreground">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-amethyst-200/50 dark:bg-amethyst-950/70">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amethyst-600 to-amethyst-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Button variant="glass" size="sm" asChild>
                      <Link href={`/app/${workspaceSlug}/projects/${project.id}`}>
                        {t("openBoard")}
                      </Link>
                    </Button>
                    {canDelete ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={tConfirm("archiveProjectConfirm")}
                        onClick={() => setProjectToDelete(project)}
                      >
                        <Trash2 className="h-4 w-4 text-red-400" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      ) : (
        <GlassCard elevated className="overflow-x-auto p-0">
          <table className="w-full text-start text-sm">
            <thead className="border-b border-border/30 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-5 py-3.5 text-start">{t("colProject")}</th>
                <th className="px-5 py-3.5 text-start">{t("colStatus")}</th>
                <th className="px-5 py-3.5 text-start">{t("colPriority")}</th>
                <th className="px-5 py-3.5 text-start">{t("colProgress")}</th>
                <th className="px-5 py-3.5 text-end">{t("colActions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/25">
              {filtered.map((project) => (
                <tr key={project.id} className="hover:bg-amethyst-600/5">
                  <td className="px-5 py-3.5 font-semibold text-foreground">
                    <Link
                      href={`/app/${workspaceSlug}/projects/${project.id}`}
                      className="hover:text-amethyst-400"
                    >
                      {project.name}
                    </Link>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant="info">{tStatus(project.status)}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-muted-foreground">
                    {tPriority(project.priority)}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-muted-foreground">
                    {t("tasksCompleted", { done: project.doneCount, total: project.taskCount })}
                  </td>
                  <td className="px-5 py-3.5 text-end">
                    <Button variant="glass" size="sm" asChild>
                      <Link href={`/app/${workspaceSlug}/projects/${project.id}`}>
                        {tNav("board")}
                      </Link>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      )}

      {/* Create Project Modal */}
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

            <form onSubmit={handleCreateProject} className="space-y-4">
              <Input
                label={t("nameLabel")}
                placeholder={t("namePlaceholder")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-muted-foreground">
                  {t("descLabel")}
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t("descPlaceholder")}
                  className="w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 px-3.5 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-amethyst-400 dark:border-amethyst-400/30 dark:bg-amethyst-950/65"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-muted-foreground">
                  {t("priorityLabel")}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(["low", "medium", "high", "urgent"] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setPriority(level)}
                      className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-all ${
                        priority === level
                          ? "border-amethyst-400 bg-amethyst-600/20 text-foreground"
                          : "border-border/40 text-muted-foreground"
                      }`}
                    >
                      {tPriority(level)}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-amethyst-400/35 bg-amethyst-600/10 p-3.5">
                <span className="text-xs font-medium text-foreground">{t("approvalToggle")}</span>
                <input
                  type="checkbox"
                  checked={requireManagerApproval}
                  onChange={(e) => setRequireManagerApproval(e.target.checked)}
                  className="h-4 w-4 accent-amethyst-600"
                />
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                  {tCommon("cancel")}
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  <span>{t("createCta")}</span>
                </Button>
              </div>
            </form>
          </GlassCard>
        </div>
      ) : null}

      <ConfirmDialog
        open={projectToDelete !== null}
        title={tConfirm("archiveProjectTitle")}
        description={tConfirm("archiveProjectDesc", { name: projectToDelete?.name ?? "" })}
        confirmLabel={tConfirm("archiveProjectConfirm")}
        cancelLabel={tCommon("cancel")}
        busy={deleting}
        onConfirm={handleConfirmDeleteProject}
        onCancel={() => setProjectToDelete(null)}
      />
    </div>
  );
}
