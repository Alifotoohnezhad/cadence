"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, Download, FileSpreadsheet, FileText, ScrollText, Search, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { SelectMenu } from "@/components/ui/select-menu";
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
  const locale = useLocale();
  const t = useTranslations("audit");
  const tAnalytics = useTranslations("analytics");
  const tRoles = useTranslations("roles");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");

  const triggerExport = (format: "xlsx" | "csv") => {
    window.location.assign(
      `/api/workspaces/${workspaceId}/export?format=${format}&scope=audit&locale=${locale}`
    );
  };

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

        <DropdownMenu
          align="end"
          minWidth={230}
          trigger={
            <Button variant="glass" size="sm" type="button">
              <Download className="h-4 w-4 text-amethyst-400" />
              <span>{tAnalytics("exportBtn")}</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-75" />
            </Button>
          }
          items={[
            {
              id: "xlsx",
              label: tAnalytics("exportXlsx"),
              description: tAnalytics("exportXlsxDesc"),
              icon: <FileSpreadsheet className="h-4 w-4 text-emerald-400" />,
              onSelect: () => triggerExport("xlsx"),
            },
            {
              id: "csv",
              label: t("exportCsv"),
              description: tAnalytics("exportCsvDesc"),
              icon: <FileText className="h-4 w-4 text-amethyst-400" />,
              onSelect: () => triggerExport("csv"),
            },
          ]}
        />
      </div>

      {/* Filters Toolbar — Stacked cleanly on mobile */}
      <GlassCard className="grid grid-cols-1 gap-2.5 p-3.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:p-4">
        <div className="min-w-0 sm:min-w-[220px] sm:flex-1">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            startIcon={<Search className="h-4 w-4" />}
            className="h-9 text-xs"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3">
          <div className="min-w-0 sm:w-40">
            <SelectMenu
              size="sm"
              ariaLabel={t("allRoles")}
              value={roleFilter}
              onChange={setRoleFilter}
              options={[
                { value: "all", label: t("allRoles") },
                { value: "owner", label: tRoles("owner") },
                { value: "admin", label: tRoles("admin") },
                { value: "manager", label: tRoles("manager") },
                { value: "member", label: tRoles("member") },
                { value: "guest", label: tRoles("guest") },
              ]}
            />
          </div>

          <div className="min-w-0 sm:w-40">
            <SelectMenu
              size="sm"
              ariaLabel={t("allEntities")}
              value={entityFilter}
              onChange={setEntityFilter}
              options={[
                { value: "all", label: t("allEntities") },
                { value: "workspace", label: t("entityWorkspace") },
                { value: "project", label: t("entityProject") },
                { value: "task", label: t("entityTask") },
                { value: "member", label: t("entityMember") },
                { value: "invitation", label: t("entityInvitation") },
              ]}
            />
          </div>
        </div>
      </GlassCard>

      {/* Logs: Responsive Mobile Cards (< md) + Desktop Table (md+) */}
      <GlassCard elevated className="min-w-0 overflow-hidden p-0">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 py-14 text-center">
            <ScrollText className="h-9 w-9 text-amethyst-400/70" />
            <p className="text-sm font-semibold text-foreground">{t("empty")}</p>
          </div>
        ) : (
          <>
            {/* Mobile Compact Activity Cards */}
            <ul className="divide-y divide-border/25 md:hidden">
              {filtered.map((log) => (
                <li key={log.id} className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {log.actorName}
                      </span>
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
                        className="shrink-0 text-[10px]"
                      >
                        {tRoles(log.actorRole)}
                      </Badge>
                    </div>
                    <span className="text-[11px] capitalize text-muted-foreground">
                      {log.entityType}
                    </span>
                  </div>

                  {log.actorEmail ? (
                    <p className="break-all text-[11px] text-muted-foreground" dir="ltr">
                      {log.actorEmail}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <Badge variant="amethyst" className="max-w-full break-all font-mono text-[11px]">
                      {log.action}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground" dir="ltr">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>

                  {log.metadata && Object.keys(log.metadata).length > 0 ? (
                    <p
                      className="break-words rounded-lg bg-amethyst-600/5 px-2.5 py-1.5 text-[11px] text-muted-foreground"
                      dir="ltr"
                    >
                      {Object.entries(log.metadata)
                        .slice(0, 3)
                        .map(([k, v]) => `${k}: ${String(v)}`)
                        .join(" · ")}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>

            {/* Desktop Full Audit Table */}
            <div className="hidden overflow-x-auto md:block">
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
                          <p
                            className="mt-1 max-w-md truncate text-[11px] text-muted-foreground"
                            dir="ltr"
                          >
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
            </div>
          </>
        )}
      </GlassCard>
    </div>
  );
}
