"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Command } from "cmdk";
import {
  BarChart3,
  Bell,
  CalendarDays,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/http/api-client";
import type { PermissionAction } from "@/lib/permissions/rbac";

interface CommandMenuProps {
  workspaceId: string;
  workspaceSlug: string;
  permissions?: PermissionAction[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface SearchResults {
  projects: Array<{ id: string; name: string; status: string; href: string }>;
  tasks: Array<{ id: string; title: string; status: string; priority: string; href: string }>;
  members: Array<{ id: string; name: string; email: string; role: string; href: string }>;
}

export function CommandMenu({
  workspaceId,
  workspaceSlug,
  permissions = [],
  open,
  onOpenChange,
}: CommandMenuProps) {
  const router = useRouter();
  const tNav = useTranslations("nav");
  const tCmd = useTranslations("command");
  const tStatus = useTranslations("statuses");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      apiFetch<SearchResults>(
        `/api/workspaces/${workspaceId}/search?q=${encodeURIComponent(query)}`
      )
        .then(setResults)
        .catch(() => null);
    }, 180);
    return () => clearTimeout(timer);
  }, [open, query, workspaceId]);

  if (!open) return null;

  const navigate = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  const permSet = new Set<PermissionAction>(permissions);
  const quickNav = [
    { label: tNav("overview"), href: `/app/${workspaceSlug}`, icon: LayoutDashboard },
    { label: tNav("projects"), href: `/app/${workspaceSlug}/projects`, icon: FolderKanban },
    { label: tNav("myTasks"), href: `/app/${workspaceSlug}/tasks`, icon: CheckSquare },
    ...(permSet.has("approvals:view_queue")
      ? [{ label: tNav("approvals"), href: `/app/${workspaceSlug}/approvals`, icon: ShieldCheck }]
      : []),
    { label: tNav("calendar"), href: `/app/${workspaceSlug}/calendar`, icon: CalendarDays },
    ...(permSet.has("analytics:view")
      ? [{ label: tNav("analytics"), href: `/app/${workspaceSlug}/analytics`, icon: BarChart3 }]
      : []),
    { label: tNav("inbox"), href: `/app/${workspaceSlug}/inbox`, icon: Bell },
    ...(permSet.has("member:view")
      ? [{ label: tNav("members"), href: `/app/${workspaceSlug}/members`, icon: Users }]
      : []),
    { label: tNav("settings"), href: `/app/${workspaceSlug}/settings`, icon: Settings },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-amethyst-950/70 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="glass-elevated w-full max-w-xl animate-fade-up overflow-hidden border-amethyst-400/45 shadow-amethyst-glow"
        onClick={(e) => e.stopPropagation()}
      >
        <Command shouldFilter={false} className="flex flex-col">
          <div className="flex items-center gap-3 border-b border-border/35 px-4 py-3.5">
            <Search className="h-4 w-4 shrink-0 text-amethyst-400" />
            <Command.Input
              autoFocus
              value={query}
              onValueChange={setQuery}
              placeholder={tCmd("placeholder")}
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/70"
            />
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Close command menu"
              className="rounded-md p-1 text-muted-foreground hover:bg-amethyst-600/15 hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <Command.List className="max-h-[60vh] overflow-y-auto p-2">
            {results && results.tasks.length > 0 ? (
              <Command.Group
                heading={tCmd("tasksGroup")}
                className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
              >
                {results.tasks.map((task) => (
                  <Command.Item
                    key={task.id}
                    value={`task-${task.id}`}
                    onSelect={() => navigate(task.href)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition-colors aria-selected:bg-amethyst-600/20 hover:bg-amethyst-600/15"
                  >
                    <span className="truncate font-medium">{task.title}</span>
                    <Badge variant="amethyst" className="shrink-0 text-[10px]">
                      {tStatus(task.status)}
                    </Badge>
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}

            {results && results.projects.length > 0 ? (
              <Command.Group
                heading={tCmd("projectsGroup")}
                className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
              >
                {results.projects.map((project) => (
                  <Command.Item
                    key={project.id}
                    value={`project-${project.id}`}
                    onSelect={() => navigate(project.href)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition-colors aria-selected:bg-amethyst-600/20 hover:bg-amethyst-600/15"
                  >
                    <span className="flex items-center gap-2 truncate font-medium">
                      <FolderKanban className="h-4 w-4 text-amethyst-400" />
                      {project.name}
                    </span>
                    <Badge variant="info" className="shrink-0 text-[10px]">
                      {tStatus(project.status)}
                    </Badge>
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}

            <Command.Group
              heading={tCmd("navGroup")}
              className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
            >
              {quickNav.map((item) => {
                const Icon = item.icon;
                return (
                  <Command.Item
                    key={item.href}
                    value={item.label}
                    onSelect={() => navigate(item.href)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground transition-colors aria-selected:bg-amethyst-600/20 hover:bg-amethyst-600/15"
                  >
                    <Icon className="h-4 w-4 text-amethyst-400" />
                    <span>{item.label}</span>
                  </Command.Item>
                );
              })}
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
