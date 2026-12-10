"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Building2,
  KeyRound,
  Laptop,
  Loader2,
  Palette,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { apiFetch } from "@/lib/http/api-client";

interface ActiveSessionDTO {
  sessionId: string;
  userAgent: string;
  ipAddress: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
}

interface SettingsSuiteProps {
  workspaceId: string;
  workspaceName: string;
  workspaceSlug: string;
  defaultInviteRole: string;
  userName: string;
  userEmail: string;
  canUpdateWorkspace: boolean;
  canDeleteWorkspace: boolean;
}

const PALETTES = [
  { id: "royal-amethyst", name: "Royal Amethyst", swatch: "#6A2FC8" },
  { id: "nordic-slate", name: "Nordic Slate", swatch: "#303D59" },
  { id: "emerald-sage", name: "Emerald Sage", swatch: "#235347" },
  { id: "obsidian-teal", name: "Obsidian Teal", swatch: "#4CA3AF" },
];

export function SettingsSuite({
  workspaceId,
  workspaceName: initialWsName,
  workspaceSlug,
  defaultInviteRole: initialInviteRole,
  userName: initialUserName,
  userEmail,
  canUpdateWorkspace,
  canDeleteWorkspace,
}: SettingsSuiteProps) {
  const router = useRouter();
  const t = useTranslations("settings");
  const tRoles = useTranslations("roles");
  const tMembers = useTranslations("members");
  const [tab, setTab] = useState<"profile" | "appearance" | "workspace" | "security">("profile");

  // Profile
  const [profileName, setProfileName] = useState(initialUserName);
  const [savingProfile, setSavingProfile] = useState(false);

  // Palette
  const [activePalette, setActivePalette] = useState("royal-amethyst");

  // Workspace
  const [wsName, setWsName] = useState(initialWsName);
  const [wsDefaultRole, setWsDefaultRole] = useState(initialInviteRole);
  const [savingWs, setSavingWs] = useState(false);

  // Security & Sessions
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [sessions, setSessions] = useState<ActiveSessionDTO[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [loadingSessions, setLoadingSessions] = useState(false);

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-palette");
    if (current) setActivePalette(current);
  }, []);

  useEffect(() => {
    if (tab !== "security") return;
    setLoadingSessions(true);
    apiFetch<{ currentSessionId: string | null; sessions: ActiveSessionDTO[] }>(
      "/api/auth/sessions"
    )
      .then((res) => {
        setCurrentSessionId(res.currentSessionId);
        setSessions(res.sessions);
      })
      .catch(() => null)
      .finally(() => setLoadingSessions(false));
  }, [tab]);

  function applyPalette(paletteId: string) {
    setActivePalette(paletteId);
    document.documentElement.setAttribute("data-palette", paletteId);
    toast.success(`Applied ${paletteId.replace("-", " ")} theme palette`);
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch("/api/users/me", {
        method: "PATCH",
        body: JSON.stringify({ name: profileName.trim() }),
      });
      toast.success("Profile updated!");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function saveWorkspace(e: React.FormEvent) {
    e.preventDefault();
    setSavingWs(true);
    try {
      await apiFetch(`/api/workspaces/${workspaceId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: wsName.trim(), defaultInviteRole: wsDefaultRole }),
      });
      toast.success("Workspace settings updated!");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update workspace.");
    } finally {
      setSavingWs(false);
    }
  }

  async function archiveWorkspace() {
    if (!confirm(`Archive workspace "${initialWsName}"? Members will lose access immediately.`)) {
      return;
    }
    try {
      await apiFetch(`/api/workspaces/${workspaceId}`, { method: "DELETE" });
      toast.success("Workspace archived.");
      router.push("/app");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not archive workspace.");
    }
  }

  async function updatePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await apiFetch<{ revokedOtherSessions: number }>("/api/users/me", {
        method: "PUT",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      toast.success(
        `Password updated! Revoked ${res.revokedOtherSessions} other active session(s).`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update password.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function revokeSession(sessionId?: string) {
    try {
      await apiFetch("/api/auth/sessions", {
        method: "DELETE",
        body: JSON.stringify(sessionId ? { sessionId } : { revokeOthers: true }),
      });
      if (sessionId) {
        setSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
        toast.success("Session revoked.");
      } else {
        setSessions((prev) => prev.filter((s) => s.sessionId === currentSessionId));
        toast.success("All other device sessions signed out.");
      }
    } catch {
      toast.error("Failed to revoke session.");
    }
  }

  const tabs = [
    { id: "profile" as const, label: t("tabProfile"), icon: User },
    { id: "appearance" as const, label: t("tabAppearance"), icon: Palette },
    { id: "workspace" as const, label: t("tabWorkspace"), icon: Building2 },
    { id: "security" as const, label: t("tabSecurity"), icon: ShieldCheck },
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-all ${
                tab === item.id
                  ? "border-amethyst-400 bg-amethyst-600/20 text-foreground shadow-amethyst-glow"
                  : "border-border/40 bg-white/40 text-muted-foreground hover:text-foreground dark:bg-amethyst-900/40"
              }`}
            >
              <Icon className="h-4 w-4 text-amethyst-400" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Profile Tab */}
      {tab === "profile" ? (
        <GlassCard elevated className="max-w-2xl space-y-5">
          <h2 className="text-base font-bold text-foreground">{t("tabProfile")}</h2>
          <form onSubmit={saveProfile} className="space-y-4">
            <Input
              label={t("fullNameLabel")}
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              required
            />
            <Input label={t("emailLabel")} value={userEmail} disabled dir="ltr" />
            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{t("saveProfile")}</span>
            </Button>
          </form>
        </GlassCard>
      ) : null}

      {/* Appearance & 4-Palette Switcher Tab */}
      {tab === "appearance" ? (
        <GlassCard elevated className="max-w-2xl space-y-6">
          <div className="space-y-2">
            <h2 className="text-base font-bold text-foreground">{t("modeAndLang")}</h2>
            <p className="text-xs text-muted-foreground">{t("modeAndLangSub")}</p>
            <div className="flex items-center gap-3 pt-2">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </div>

          <div className="space-y-3 border-t border-border/30 pt-5">
            <h2 className="text-base font-bold text-foreground">{t("palettesTitle")}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPalette(p.id)}
                  className={`flex items-center justify-between rounded-xl border p-3.5 text-start transition-all ${
                    activePalette === p.id
                      ? "border-amethyst-400 bg-amethyst-600/20 shadow-amethyst-glow"
                      : "border-border/40 bg-white/40 hover:border-amethyst-400/50 dark:bg-amethyst-900/40"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="h-7 w-7 rounded-lg border border-white/25"
                      style={{ backgroundColor: p.swatch }}
                    />
                    <span className="text-xs font-bold text-foreground">{p.name}</span>
                  </div>
                  {activePalette === p.id ? <Badge variant="amethyst">{t("active")}</Badge> : null}
                </button>
              ))}
            </div>
          </div>
        </GlassCard>
      ) : null}

      {/* Workspace Tab */}
      {tab === "workspace" ? (
        <div className="max-w-2xl space-y-6">
          <GlassCard elevated className="space-y-5">
            <h2 className="text-base font-bold text-foreground">{t("workspaceTitle")}</h2>
            <form onSubmit={saveWorkspace} className="space-y-4">
              <Input
                label={t("wsNameLabel")}
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                disabled={!canUpdateWorkspace}
              />
              <Input
                label={t("wsUrlLabel")}
                value={`cadence.app/app/${workspaceSlug}`}
                disabled
                dir="ltr"
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-muted-foreground">
                  {t("defaultRoleLabel")}
                </label>
                <select
                  value={wsDefaultRole}
                  disabled={!canUpdateWorkspace}
                  onChange={(e) => setWsDefaultRole(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-amethyst-200/80 bg-white/90 px-3 text-xs font-semibold text-foreground dark:border-amethyst-400/30 dark:bg-amethyst-950/65"
                >
                  <option value="admin">{tRoles("admin")}</option>
                  <option value="manager">{tRoles("manager")}</option>
                  <option value="member">{tRoles("member")}</option>
                  <option value="guest">{tRoles("guest")}</option>
                </select>
              </div>
              {canUpdateWorkspace ? (
                <Button type="submit" disabled={savingWs}>
                  {savingWs ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  <span>{t("saveWorkspace")}</span>
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">{t("ownerAdminOnly")}</p>
              )}
            </form>
          </GlassCard>

          {canDeleteWorkspace ? (
            <GlassCard className="space-y-3 border-red-500/40 bg-red-500/10">
              <h2 className="text-sm font-bold text-red-400">{t("dangerZone")}</h2>
              <p className="text-xs text-muted-foreground">{t("dangerDesc")}</p>
              <Button variant="danger" size="sm" onClick={archiveWorkspace}>
                <Trash2 className="h-4 w-4" />
                <span>{t("archiveWs")}</span>
              </Button>
            </GlassCard>
          ) : null}
        </div>
      ) : null}

      {/* Security & HttpOnly Sessions Tab */}
      {tab === "security" ? (
        <div className="max-w-3xl space-y-6">
          <GlassCard elevated className="space-y-3 border-amethyst-400/40">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <h2 className="text-base font-bold text-foreground">{t("tokenArchTitle")}</h2>
            </div>
            <div className="grid gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-xl bg-amethyst-600/10 p-3">
                <p className="font-bold text-foreground">{t("accessTokenTitle")}</p>
                <p className="mt-0.5 text-muted-foreground">{t("accessTokenDesc")}</p>
              </div>
              <div className="rounded-xl bg-amethyst-600/10 p-3">
                <p className="font-bold text-foreground">{t("refreshTokenTitle")}</p>
                <p className="mt-0.5 text-muted-foreground">{t("refreshTokenDesc")}</p>
              </div>
              <div className="rounded-xl bg-amethyst-600/10 p-3">
                <p className="font-bold text-foreground">{t("reuseTitle")}</p>
                <p className="mt-0.5 text-muted-foreground">{t("reuseDesc")}</p>
              </div>
            </div>
          </GlassCard>

          <GlassCard elevated className="space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-amethyst-400" />
              <h2 className="text-base font-bold text-foreground">{t("changePasswordTitle")}</h2>
            </div>
            <form onSubmit={updatePassword} className="grid gap-4 sm:grid-cols-2">
              <Input
                type="password"
                label={t("currentPassLabel")}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <Input
                type="password"
                label={t("newPassLabel")}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <div className="sm:col-span-2">
                <Button type="submit" disabled={savingPassword}>
                  {savingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  <span>{t("updatePassBtn")}</span>
                </Button>
              </div>
            </form>
          </GlassCard>

          <GlassCard elevated className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Laptop className="h-4 w-4 text-amethyst-400" />
                <h2 className="text-base font-bold text-foreground">{t("activeSessionsTitle")}</h2>
              </div>
              {sessions.length > 1 ? (
                <Button variant="danger" size="sm" onClick={() => revokeSession()}>
                  {t("signOutOthers")}
                </Button>
              ) : null}
            </div>

            {loadingSessions ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-amethyst-400" />
              </div>
            ) : sessions.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t("noSessions")}</p>
            ) : (
              <ul className="divide-y divide-border/25 text-xs">
                {sessions.map((s) => {
                  const isCurrent = s.sessionId === currentSessionId;
                  return (
                    <li key={s.sessionId} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-semibold text-foreground">{s.userAgent}</p>
                          {isCurrent ? <Badge variant="success">{t("currentBadge")}</Badge> : null}
                        </div>
                        <p className="mt-0.5 text-muted-foreground" dir="ltr">
                          IP: {s.ipAddress} · {tMembers("expires")}{" "}
                          {new Date(s.expiresAt).toLocaleDateString()}
                        </p>
                      </div>
                      {!isCurrent ? (
                        <Button
                          variant="glass"
                          size="sm"
                          onClick={() => revokeSession(s.sessionId)}
                        >
                          {tMembers("revoke")}
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </GlassCard>
        </div>
      ) : null}
    </div>
  );
}
