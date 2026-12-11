"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Check,
  Copy,
  History,
  Loader2,
  Mail,
  Shield,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { useNotify } from "@/lib/notifications/use-notify";
import {
  useInviteMemberMutation,
  useRemoveMemberMutation,
  useRevokeInvitationMutation,
  useUpdateMemberMutation,
} from "@/store/api/cadence.api";
import { useAppSelector } from "@/store/hooks";
import type { CustomRolePermissions, WorkspaceRole } from "@/types/domain";

export interface MemberRowDTO {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  customPermissions: CustomRolePermissions;
  joinedAt: string;
}

export interface PendingInviteDTO {
  id: string;
  email: string;
  role: Exclude<WorkspaceRole, "owner">;
  expiresAt: string;
}

export interface AuditLogRowDTO {
  id: string;
  action: string;
  entityType: string;
  actorName: string;
  createdAt: string;
}

interface MembersRbacPanelProps {
  workspaceId: string;
  currentUserId: string;
  canManageMembers: boolean;
  canViewAudit: boolean;
  initialMembers: MemberRowDTO[];
  initialInvitations: PendingInviteDTO[];
  initialAuditLogs: AuditLogRowDTO[];
}

export function MembersRbacPanel({
  workspaceId,
  currentUserId,
  canManageMembers,
  canViewAudit,
  initialMembers,
  initialInvitations,
  initialAuditLogs,
}: MembersRbacPanelProps) {
  const locale = useLocale();
  const notify = useNotify();
  const t = useTranslations("members");
  const tRoles = useTranslations("roles");
  const tCommon = useTranslations("common");
  const tConfirm = useTranslations("confirm");

  // Subscribe to Redux live user name so `(You)` row reflects profile edits instantaneously
  const liveCurrentUserName = useAppSelector((s) => (s.user.hydrated ? s.user.name : null));

  const [updateMember] = useUpdateMemberMutation();
  const [removeMember, { isLoading: removingMember }] = useRemoveMemberMutation();
  const [inviteMember, { isLoading: sending }] = useInviteMemberMutation();
  const [revokeInvitation] = useRevokeInvitationMutation();

  const [members, setMembers] = useState<MemberRowDTO[]>(initialMembers);
  const [invitations, setInvitations] = useState<PendingInviteDTO[]>(initialInvitations);
  const [memberToRemove, setMemberToRemove] = useState<MemberRowDTO | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Exclude<WorkspaceRole, "owner">>("member");
  const [canAssignOverride, setCanAssignOverride] = useState(false);
  const [canApproveOverride, setCanApproveOverride] = useState(false);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleRoleOrOverrideUpdate(
    member: MemberRowDTO,
    patch: { role?: Exclude<WorkspaceRole, "owner">; customPermissions?: CustomRolePermissions }
  ) {
    const previous = members;
    setMembers((prev) =>
      prev.map((m) =>
        m.membershipId === member.membershipId
          ? {
              ...m,
              role: patch.role ?? m.role,
              customPermissions: patch.customPermissions ?? m.customPermissions,
            }
          : m
      )
    );

    try {
      const res = await updateMember({
        workspaceId,
        membershipId: member.membershipId,
        ...patch,
      }).unwrap();

      setMembers((prev) =>
        prev.map((m) =>
          m.membershipId === member.membershipId
            ? { ...m, role: res.member.role, customPermissions: res.member.customPermissions }
            : m
        )
      );
      notify.success("memberUpdated", { name: member.name });
    } catch (error) {
      setMembers(previous);
      notify.apiError(error, "memberUpdateFailed");
    }
  }

  async function handleConfirmRemoveMember() {
    if (!memberToRemove) return;
    const target = memberToRemove;
    const previous = members;
    setMembers((prev) => prev.filter((m) => m.membershipId !== target.membershipId));

    try {
      await removeMember({ workspaceId, membershipId: target.membershipId }).unwrap();
      setMemberToRemove(null);
      notify.success("memberRemoved", { name: target.name });
    } catch (error) {
      setMembers(previous);
      notify.apiError(error, "memberRemoveFailed");
    }
  }

  async function handleSendInvite(e: React.FormEvent) {
    e.preventDefault();
    setGeneratedLink(null);
    try {
      const res = await inviteMember({
        workspaceId,
        email: inviteEmail.trim().toLowerCase(),
        role: inviteRole,
        customPermissions:
          inviteRole === "member"
            ? {
                canCreateAndAssignTasks: canAssignOverride,
                canApproveTasks: canApproveOverride,
                canCreateProjects: false,
              }
            : undefined,
      }).unwrap();

      setInvitations((prev) => [
        { id: res.id, email: res.email, role: res.role, expiresAt: res.expiresAt },
        ...prev,
      ]);
      const fullUrl =
        typeof window !== "undefined" ? `${window.location.origin}${res.invitePath}` : res.invitePath;
      setGeneratedLink(fullUrl);
      setInviteEmail("");

      if (res.emailSent) {
        notify.success("inviteSentEmail", { email: res.email });
      } else {
        notify.success("inviteLinkCreated", { email: res.email });
      }
    } catch (error) {
      notify.apiError(error, "inviteSendFailed");
    }
  }

  async function handleRevokeInvite(inv: PendingInviteDTO) {
    const previous = invitations;
    setInvitations((prev) => prev.filter((i) => i.id !== inv.id));
    try {
      await revokeInvitation({ workspaceId, invitationId: inv.id }).unwrap();
      notify.success("inviteRevoked", { email: inv.email });
    } catch (error) {
      setInvitations(previous);
      notify.apiError(error, "inviteRevokeFailed");
    }
  }

  async function copyLink() {
    if (!generatedLink) return;
    await navigator.clipboard.writeText(generatedLink);
    setCopied(true);
    notify.success("inviteLinkCopied");
    setTimeout(() => setCopied(false), 2000);
  }

  const dateLocale = locale === "fa" ? "fa-IR" : "en-US";

  return (
    <div className="space-y-8 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>

        {canManageMembers ? (
          <Button size="sm" onClick={() => setInviteOpen(true)}>
            <UserPlus className="h-4 w-4" />
            <span>{t("inviteBtn")}</span>
          </Button>
        ) : null}
      </div>

      {/* Active Members Table */}
      <GlassCard elevated className="overflow-x-auto p-0">
        <div className="flex items-center justify-between border-b border-border/30 px-5 py-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-amethyst-400" />
            <h2 className="text-base font-bold text-foreground">
              {t("membersCount", { count: members.length })}
            </h2>
          </div>
          <Badge variant="amethyst">{t("rbacBadge")}</Badge>
        </div>

        <table className="w-full text-start text-sm">
          <thead className="border-b border-border/30 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-5 py-3 text-start">{t("colMember")}</th>
              <th className="px-5 py-3 text-start">{t("colRole")}</th>
              <th className="px-5 py-3 text-start">{t("colOverrides")}</th>
              {canManageMembers ? <th className="px-5 py-3 text-end">{t("colActions")}</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/25">
            {members.map((m) => {
              const isOwner = m.role === "owner";
              const isSelf = m.userId === currentUserId;
              const displayName = isSelf && liveCurrentUserName ? liveCurrentUserName : m.name;
              return (
                <tr key={m.membershipId} className="hover:bg-amethyst-600/5">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-foreground">
                      {displayName}{" "}
                      {isSelf ? (
                        <span className="text-xs text-amethyst-400">({tCommon("you")})</span>
                      ) : null}
                    </p>
                    <p className="text-xs text-muted-foreground" dir="ltr">
                      {m.email}
                    </p>
                  </td>

                  <td className="px-5 py-3.5">
                    {canManageMembers && !isOwner ? (
                      <select
                        aria-label={displayName}
                        value={m.role}
                        onChange={(e) =>
                          handleRoleOrOverrideUpdate(m, {
                            role: e.target.value as Exclude<WorkspaceRole, "owner">,
                          })
                        }
                        className="h-9 rounded-lg border border-amethyst-400/35 bg-white/85 px-2.5 text-xs font-semibold text-foreground dark:bg-amethyst-900/75"
                      >
                        <option value="admin">{tRoles("admin")}</option>
                        <option value="manager">{tRoles("manager")}</option>
                        <option value="member">{tRoles("member")}</option>
                        <option value="guest">{tRoles("guest")}</option>
                      </select>
                    ) : (
                      <Badge variant={isOwner ? "amethyst" : "info"}>{tRoles(m.role)}</Badge>
                    )}
                  </td>

                  <td className="px-5 py-3.5">
                    {m.role === "member" ? (
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            disabled={!canManageMembers}
                            checked={Boolean(m.customPermissions.canCreateAndAssignTasks)}
                            onChange={(e) =>
                              handleRoleOrOverrideUpdate(m, {
                                customPermissions: {
                                  ...m.customPermissions,
                                  canCreateAndAssignTasks: e.target.checked,
                                },
                              })
                            }
                            className="h-3.5 w-3.5 accent-amethyst-600"
                          />
                          <span className="text-muted-foreground">{t("overrideAssign")}</span>
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            disabled={!canManageMembers}
                            checked={Boolean(m.customPermissions.canApproveTasks)}
                            onChange={(e) =>
                              handleRoleOrOverrideUpdate(m, {
                                customPermissions: {
                                  ...m.customPermissions,
                                  canApproveTasks: e.target.checked,
                                },
                              })
                            }
                            className="h-3.5 w-3.5 accent-amethyst-600"
                          />
                          <span className="text-muted-foreground">{t("overrideApprove")}</span>
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            disabled={!canManageMembers}
                            checked={Boolean(m.customPermissions.canCreateProjects)}
                            onChange={(e) =>
                              handleRoleOrOverrideUpdate(m, {
                                customPermissions: {
                                  ...m.customPermissions,
                                  canCreateProjects: e.target.checked,
                                },
                              })
                            }
                            className="h-3.5 w-3.5 accent-amethyst-600"
                          />
                          <span className="text-muted-foreground">{t("overrideProjects")}</span>
                        </label>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {isOwner || m.role === "admin"
                          ? t("descFullMgmt")
                          : m.role === "manager"
                            ? t("descManager")
                            : t("descGuest")}
                      </span>
                    )}
                  </td>

                  {canManageMembers ? (
                    <td className="px-5 py-3.5 text-end">
                      {!isOwner && !isSelf ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={tConfirm("removeMemberConfirm")}
                          onClick={() => setMemberToRemove(m)}
                        >
                          <Trash2 className="h-4 w-4 text-red-400" />
                        </Button>
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </GlassCard>

      {/* Pending Invitations */}
      {canManageMembers && invitations.length > 0 ? (
        <GlassCard elevated className="space-y-3">
          <h2 className="text-base font-bold text-foreground">
            {t("pendingInvites", { count: invitations.length })}
          </h2>
          <ul className="divide-y divide-border/25">
            {invitations.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-foreground" dir="ltr">
                    {inv.email}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("colRole")}: {tRoles(inv.role)} · {t("expires")}{" "}
                    {new Date(inv.expiresAt).toLocaleString(dateLocale)}
                  </p>
                </div>
                <Button variant="danger" size="sm" onClick={() => handleRevokeInvite(inv)}>
                  {t("revoke")}
                </Button>
              </li>
            ))}
          </ul>
        </GlassCard>
      ) : null}

      {/* Immutable Audit Log */}
      {canViewAudit ? (
        <GlassCard elevated className="space-y-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-amethyst-400" />
            <h2 className="text-base font-bold text-foreground">{t("auditLogTitle")}</h2>
          </div>

          <ul className="divide-y divide-border/25 text-xs">
            {initialAuditLogs.map((log) => (
              <li key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="flex items-center gap-2">
                  <Badge variant="amethyst" className="font-mono text-[10px]">
                    {log.action}
                  </Badge>
                  <span className="font-semibold text-foreground">{log.actorName}</span>
                  <span className="text-muted-foreground">({log.entityType})</span>
                </div>
                <span className="text-muted-foreground">
                  {new Date(log.createdAt).toLocaleString(dateLocale)}
                </span>
              </li>
            ))}
          </ul>
        </GlassCard>
      ) : null}

      {/* Invite Modal — Clean UI with zero technical RESEND_API_KEY / .env.local notices */}
      {inviteOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-amethyst-950/70 px-4 backdrop-blur-sm"
          onClick={() => setInviteOpen(false)}
        >
          <GlassCard
            elevated
            className="w-full max-w-md animate-fade-up space-y-5 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">{t("inviteModalTitle")}</h2>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                aria-label={tCommon("cancel")}
                className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSendInvite} className="space-y-4">
              <Input
                type="email"
                dir="ltr"
                label={t("inviteEmailLabel")}
                placeholder="teammate@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                startIcon={<Mail className="h-4 w-4" />}
                required
                autoFocus
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-muted-foreground">
                  {t("assignedRoleLabel")}
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) =>
                    setInviteRole(e.target.value as Exclude<WorkspaceRole, "owner">)
                  }
                  className="h-10 w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 px-3 text-xs font-semibold text-foreground dark:border-amethyst-400/30 dark:bg-amethyst-950/65"
                >
                  <option value="admin">{tRoles("admin")}</option>
                  <option value="manager">{tRoles("manager")}</option>
                  <option value="member">{tRoles("member")}</option>
                  <option value="guest">{tRoles("guest")}</option>
                </select>
              </div>

              {inviteRole === "member" ? (
                <div className="space-y-2 rounded-xl border border-amethyst-400/30 bg-amethyst-600/10 p-3 text-xs">
                  <label className="flex cursor-pointer items-center justify-between">
                    <span>{t("allowAssign")}</span>
                    <input
                      type="checkbox"
                      checked={canAssignOverride}
                      onChange={(e) => setCanAssignOverride(e.target.checked)}
                      className="h-4 w-4 accent-amethyst-600"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between">
                    <span>{t("allowApprove")}</span>
                    <input
                      type="checkbox"
                      checked={canApproveOverride}
                      onChange={(e) => setCanApproveOverride(e.target.checked)}
                      className="h-4 w-4 accent-amethyst-600"
                    />
                  </label>
                </div>
              ) : null}

              <Button type="submit" className="w-full" disabled={sending}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>{t("generateLinkBtn")}</span>
              </Button>
            </form>

            {generatedLink ? (
              <div className="rounded-xl border border-status-success/40 bg-status-success/10 p-3">
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    dir="ltr"
                    aria-label={t("inviteReady")}
                    value={generatedLink}
                    className="h-9 flex-1 rounded-lg border border-border/40 bg-background/80 px-2.5 font-mono text-[11px] text-foreground"
                  />
                  <Button
                    type="button"
                    variant="glass"
                    size="icon"
                    aria-label={t("inviteReady")}
                    onClick={copyLink}
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            ) : null}
          </GlassCard>
        </div>
      ) : null}

      <ConfirmDialog
        open={memberToRemove !== null}
        title={tConfirm("removeMemberTitle")}
        description={tConfirm("removeMemberDesc", { name: memberToRemove?.name ?? "" })}
        confirmLabel={tConfirm("removeMemberConfirm")}
        cancelLabel={tCommon("cancel")}
        busy={removingMember}
        onConfirm={handleConfirmRemoveMember}
        onCancel={() => setMemberToRemove(null)}
      />
    </div>
  );
}
