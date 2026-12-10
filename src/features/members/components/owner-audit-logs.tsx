"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Download, ScrollText, Search, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import type { WorkspaceRole } from "@/types/domain";

export interface OwnerAuditLogDTO {
  id: string;
  action: string;
  entityType: string;
  actorName: string;
  actorEmail: string;
  actorRole: WorkspaceRole;
  metadata: Record<string, unknown>;
  createdAt: string;
}

interface OwnerAuditLogsViewProps {
  workspaceId: string;
  initialLogs: OwnerAuditLogDTO[];
}

export function OwnerAuditLogsView({ workspaceId, initialLogs }: OwnerAuditLogsViewProps) {
  const t = useTranslations("audit");
  const tRoles = useTranslations("roles");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");

  const filtered = initialLogs.filter((log) => {
    if (roleFilter !== "all" && log.actorRole !== roleFilter) return false;
    if (entityFilter !== "all" && log.entityType !== entityFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hit =
        log.actorName.toLowerCase().includes(q) ||
        log.actorEmail.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("title")}
            </h1>
            <Badge variant="amethyst">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{t("ownerOnlyBadge")}</span>
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>

        <Button variant="glass" size="sm" asChild>
          <a href={`/api/workspaces/${workspaceId}/audit-logs?format=csv`}>
            <Download className="h-4 w-4 text-amethyst-400" />
            <span>{t("exportCsv")}</span>
          </a>
        </Button>
      </div>

      {/* Filters Toolbar */}
      <GlassCard className="flex flex-wrap items-center gap-3 p-4">
        <div className="min-w-[220px] flex-1">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            startIcon={<Search className="h-4 w-4" />}
            className="h-9 text-xs"
          />
        </div>

        <select
          aria-label={t("allRoles")}
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="h-9 rounded-[10px] border border-amethyst-200/80 bg-white/85 px-3 text-xs font-semibold text-foreground outline-none dark:border-amethyst-400/35 dark:bg-amethyst-900/75"
        >
          <option value="all">{t("allRoles")}</option>
          <option value="owner">{tRoles("owner")}</option>
          <option value="admin">{tRoles("admin")}</option>
          <option value="manager">{tRoles("manager")}</option>
          <option value="member">{tRoles("member")}</option>
          <option value="guest">{tRoles("guest")}</option>
        </select>

        <select
          aria-label={t("allEntities")}
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          className="h-9 rounded-[10px] border border-amethyst-200/80 bg-white/85 px-3 text-xs font-semibold text-foreground outline-none dark:border-amethyst-400/35 dark:bg-amethyst-900/75"
        >
          <option value="all">{t("allEntities")}</option>
          <option value="workspace">Workspace</option>
          <option value="project">Project</option>
          <option value="task">Task</option>
          <option value="member">Member</option>
          <option value="invitation">Invitation</option>
        </select>
      </GlassCard>

      {/* Logs Table */}
      <GlassCard elevated className="overflow-x-auto p-0">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 py-14 text-center">
            <ScrollText className="h-9 w-9 text-amethyst-400/70" />
            <p className="text-sm font-semibold text-foreground">{t("empty")}</p>
          </div>
        ) : (
          <table className="w-full text-start text-sm">
            <thead className="border-b border-border/30 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-5 py-3.5 text-start">{t("colActor")}</th>
                <th className="px-5 py-3.5 text-start">{t("colAction")}</th>
                <th className="px-5 py-3.5 text-start">{t("colEntity")}</th>
                <th className="px-5 py-3.5 text-end">{t("colTime")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/25">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-amethyst-600/5">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{log.actorName}</span>
                      <Badge
                        variant={
                          log.actorRole === "owner"
                            ? "amethyst"
                            : log.actorRole === "admin"
                              ? "info"
                              : log.actorRole === "manager"
                                ? "warning"
                                : "success"
                        }
                        className="text-[10px]"
                      >
                        {tRoles(log.actorRole)}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground" dir="ltr">
                      {log.actorEmail}
                    </p>
                  </td>

                  <td className="px-5 py-3.5">
                    <Badge variant="amethyst" className="font-mono text-[11px]">
                      {log.action}
                    </Badge>
                    {log.metadata && Object.keys(log.metadata).length > 0 ? (
                      <p className="mt-1 max-w-md truncate text-[11px] text-muted-foreground" dir="ltr">
                        {Object.entries(log.metadata)
                          .slice(0, 3)
                          .map(([k, v]) => `${k}: ${String(v)}`)
                          .join(" · ")}
                      </p>
                    ) : null}
                  </td>

                  <td className="px-5 py-3.5 text-xs capitalize text-muted-foreground">
                    {log.entityType}
                  </td>

                  <td className="px-5 py-3.5 text-end text-xs text-muted-foreground" dir="ltr">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </GlassCard>
    </div>
  );
}
