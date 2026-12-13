"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import {
  Bell,
  Building2,
  CheckCircle2,
  KeyRound,
  Link2,
  Loader2,
  LogOut,
  Monitor,
  Palette,
  ShieldCheck,
  Trash2,
  Unlink,
  User,
  Users,
} from "lucide-react";
import { AccordionItem } from "@/components/ui/accordion";
import { AvatarUpload } from "@/components/ui/avatar-upload";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { SelectMenu } from "@/components/ui/select-menu";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { apiFetch } from "@/lib/http/api-client";
import { useNotify } from "@/lib/notifications/use-notify";
import {
  useArchiveWorkspaceMutation,
  useChangePasswordMutation,
  useUpdateProfileMutation,
  useUpdateWorkspaceMutation,
} from "@/store/api/cadence.api";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setActivePalette, type PaletteId } from "@/store/slices/ui.slice";
import type { WorkspaceRole } from "@/types/domain";

interface ConnectedAccountDTO {
  provider: "google" | "github";
  email: string | null;
  connectedAt: string | null;
}

interface SessionDTO {
  id: string;
  userAgent: string;
  ipAddress: string;
  lastUsedAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

interface SettingsSuiteProps {
  workspaceId: string;
  workspaceName: string;
  workspaceSlug: string;
  userRole: WorkspaceRole;
  defaultInviteRole: string;
  userName: string;
  userEmail: string;
  userImage: string | null;
  emailVerified: boolean;
  hasPassword: boolean;
  createdAt: string | null;
  lastLoginAt: string | null;
  emailNotificationsEnabled: boolean;
  connectedAccounts: ConnectedAccountDTO[];
  availableProviders: { google: boolean; github: boolean };
  canUpdateWorkspace: boolean;
  canDeleteWorkspace: boolean;
}

type SettingsSection =
  | "profile"
  | "accounts"
  | "security"
  | "workspace"
  | "appearance"
  | "notifications";

const PALETTES: Array<{ id: PaletteId; name: string; swatch: string }> = [
  { id: "royal-amethyst", name: "Royal Amethyst", swatch: "#6A2FC8" },
  { id: "nordic-slate", name: "Nordic Slate", swatch: "#303D59" },
  { id: "emerald-sage", name: "Emerald Sage", swatch: "#235347" },
  { id: "obsidian-teal", name: "Obsidian Teal", swatch: "#4CA3AF" },
];

export function SettingsSuite({
  workspaceId,
  workspaceName: initialWsName,
  workspaceSlug,
  userRole,
  defaultInviteRole: initialInviteRole,
  userName: initialUserName,
  userEmail,
  userImage: initialUserImage,
  emailVerified,
  hasPassword,
  createdAt,
  lastLoginAt,
  emailNotificationsEnabled: initialEmailNotif,
  connectedAccounts: initialConnectedAccounts,
  availableProviders,
  canUpdateWorkspace,
  canDeleteWorkspace,
}: SettingsSuiteProps) {
  const locale = useLocale();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const notify = useNotify();
  const t = useTranslations("settings");
  const tRoles = useTranslations("roles");
  const tCommon = useTranslations("common");
  const tConfirm = useTranslations("confirm");
  const tAuth = useTranslations("auth");

  const dateLocale = locale === "fa" ? "fa-IR" : "en-US";

  const reduxUserName = useAppSelector((s) => (s.user.hydrated ? s.user.name : initialUserName));
  const reduxUserImage = useAppSelector((s) => (s.user.hydrated ? s.user.image : initialUserImage));
  const reduxEmailNotif = useAppSelector((s) =>
    s.user.hydrated ? s.user.emailNotificationsEnabled : initialEmailNotif
  );
  const reduxWsName = useAppSelector((s) =>
    s.workspace.hydrated && s.workspace.activeId === workspaceId
      ? s.workspace.activeName
      : initialWsName
  );
  const activePalette = useAppSelector((s) => s.ui.activePalette);

  const [updateProfile, { isLoading: savingProfile }] = useUpdateProfileMutation();
  const [updateWorkspace, { isLoading: savingWs }] = useUpdateWorkspaceMutation();
  const [archiveWorkspaceMutation, { isLoading: archivingWs }] = useArchiveWorkspaceMutation();
  const [changePassword, { isLoading: savingPassword }] = useChangePasswordMutation();

  const [section, setSection] = useState<SettingsSection>("profile");

  // Profile
  const [profileName, setProfileName] = useState(reduxUserName);
  const [emailNotifications, setEmailNotifications] = useState(reduxEmailNotif);

  // Connected Accounts
  const [accounts, setAccounts] = useState<ConnectedAccountDTO[]>(initialConnectedAccounts);
  const [busyProvider, setBusyProvider] = useState<"google" | "github" | null>(null);

  // Security & Sessions
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [signingOutOthers, setSigningOutOthers] = useState(false);
  const [sessions, setSessions] = useState<SessionDTO[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  // Workspace
  const [wsName, setWsName] = useState(reduxWsName);
  const [wsDefaultRole, setWsDefaultRole] = useState(initialInviteRole);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);

  useEffect(() => setProfileName(reduxUserName), [reduxUserName]);
  useEffect(() => setEmailNotifications(reduxEmailNotif), [reduxEmailNotif]);
  useEffect(() => setWsName(reduxWsName), [reduxWsName]);

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-palette") as PaletteId | null;
    if (current && PALETTES.some((p) => p.id === current)) {
      dispatch(setActivePalette(current));
    }
  }, [dispatch]);

  // Load real active RefreshSessions when user opens Security tab
  useEffect(() => {
    if (section !== "security") return;
    let active = true;
    setLoadingSessions(true);
    apiFetch<{
      currentSessionId: string | null;
      sessions: Array<{
        sessionId: string;
        userAgent: string;
        ipAddress: string;
        lastUsedAt: string;
        expiresAt: string;
      }>;
    }>("/api/auth/sessions")
      .then((res) => {
        if (!active) return;
        setSessions(
          (res.sessions ?? []).map((s) => ({
            id: s.sessionId,
            userAgent: s.userAgent || "Browser Session",
            ipAddress: s.ipAddress || "—",
            lastUsedAt: s.lastUsedAt,
            expiresAt: s.expiresAt,
            isCurrent: Boolean(res.currentSessionId && s.sessionId === res.currentSessionId),
          }))
        );
      })
      .catch(() => {
        if (active) setSessions([]);
      })
      .finally(() => {
        if (active) setLoadingSessions(false);
      });
    return () => {
      active = false;
    };
  }, [section]);

  function applyPalette(palette: { id: PaletteId; name: string }) {
    dispatch(setActivePalette(palette.id));
    document.documentElement.setAttribute("data-palette", palette.id);
    notify.success("paletteApplied", { name: palette.name });
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = profileName.trim();
    if (trimmed.length < 2) return;
    try {
      await updateProfile({ name: trimmed }).unwrap();
      notify.success("profileUpdated");
    } catch (err) {
      notify.apiError(err, "profileUpdateFailed");
    }
  }

  async function saveNotificationPreference(nextVal: boolean) {
    setEmailNotifications(nextVal);
    try {
      await updateProfile({ emailNotificationsEnabled: nextVal }).unwrap();
      notify.success("profileUpdated");
    } catch (err) {
      setEmailNotifications(!nextVal);
      notify.apiError(err, "profileUpdateFailed");
    }
  }

  async function handleSaveAvatar(dataUrl: string) {
    try {
      await updateProfile({ image: dataUrl }).unwrap();
      notify.success("avatarUpdated");
    } catch (err) {
      notify.apiError(err, "profileUpdateFailed");
    }
  }

  async function handleRemoveAvatar() {
    try {
      await updateProfile({ image: null }).unwrap();
      notify.success("avatarRemoved");
    } catch (err) {
      notify.apiError(err, "profileUpdateFailed");
    }
  }

  async function handleConnectProvider(provider: "google" | "github") {
    if (!availableProviders[provider]) {
      notify.error("oauthNotConfigured", {
        provider: provider === "google" ? "Google" : "GitHub",
      });
      return;
    }
    setBusyProvider(provider);
    try {
      await apiFetch("/api/users/me/accounts", {
        method: "POST",
        body: JSON.stringify({ provider }),
      });
      await signIn(provider, { callbackUrl: `/app/${workspaceSlug}/settings` });
    } catch (err) {
      notify.apiError(err, "oauthStartFailed");
      setBusyProvider(null);
    }
  }

  async function handleDisconnectProvider(provider: "google" | "github") {
    setBusyProvider(provider);
    try {
      await apiFetch("/api/users/me/accounts", {
        method: "DELETE",
        body: JSON.stringify({ provider }),
      });
      setAccounts((prev) => prev.filter((a) => a.provider !== provider));
      notify.success("accountDisconnected", {
        provider: provider === "google" ? "Google" : "GitHub",
      });
    } catch (err) {
      notify.apiError(err, "accountDisconnectFailed");
    } finally {
      setBusyProvider(null);
    }
  }

  async function saveWorkspace(e: React.FormEvent) {
    e.preventDefault();
    try {
      await updateWorkspace({
        workspaceId,
        name: wsName.trim(),
        defaultInviteRole: wsDefaultRole,
      }).unwrap();
      notify.success("workspaceUpdated");
    } catch (err) {
      notify.apiError(err, "workspaceUpdateFailed");
    }
  }

  async function handleConfirmArchiveWorkspace() {
    try {
      await archiveWorkspaceMutation({ workspaceId }).unwrap();
      setArchiveConfirmOpen(false);
      notify.success("workspaceArchived");
      router.push("/app");
    } catch (err) {
      notify.apiError(err, "workspaceArchiveFailed");
    }
  }

  async function updatePassword(e: React.FormEvent) {
    e.preventDefault();
    try {
      await changePassword({ currentPassword, newPassword }).unwrap();
      setCurrentPassword("");
      setNewPassword("");
      notify.success("passwordUpdated");
    } catch (err) {
      notify.apiError(err, "passwordUpdateFailed");
    }
  }

  async function revokeSingleSession(sessionId: string) {
    try {
      await apiFetch("/api/auth/sessions", {
        method: "DELETE",
        body: JSON.stringify({ sessionId }),
      });
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      notify.success("sessionRevoked");
    } catch (err) {
      notify.apiError(err, "signOutOtherDevicesFailed");
    }
  }

  async function signOutOtherDevices() {
    setSigningOutOthers(true);
    try {
      await apiFetch("/api/auth/sessions", {
        method: "DELETE",
        body: JSON.stringify({ revokeOthers: true }),
      });
      setSessions((prev) => prev.filter((s) => s.isCurrent));
      notify.success("signedOutOtherDevices");
    } catch (err) {
      notify.apiError(err, "signOutOtherDevicesFailed");
    } finally {
      setSigningOutOthers(false);
    }
  }

  const navItems: Array<{ id: SettingsSection; label: string; icon: typeof User }> = [
    { id: "profile", label: t("tabProfile"), icon: User },
    { id: "accounts", label: t("tabAccounts"), icon: Link2 },
    { id: "security", label: t("tabSecurityNav"), icon: ShieldCheck },
    { id: "workspace", label: t("tabWorkspace"), icon: Building2 },
    { id: "appearance", label: t("tabAppearance"), icon: Palette },
    { id: "notifications", label: t("tabNotifications"), icon: Bell },
  ];

  const isProfileDirty = profileName.trim() !== reduxUserName.trim();
  const isWsDirty = wsName.trim() !== reduxWsName.trim() || wsDefaultRole !== initialInviteRole;

  const googleConn = accounts.find((a) => a.provider === "google");
  const githubConn = accounts.find((a) => a.provider === "github");

  return (
    <div className="min-w-0 max-w-full space-y-6 animate-fade-up">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      {/* Mobile & Tablet Compact Section Selector (Zero Horizontal Overflow!) */}
      <div className="lg:hidden">
        <SelectMenu
          ariaLabel={t("title")}
          value={section}
          onChange={(val) => setSection(val as SettingsSection)}
          options={navItems.map((item) => ({ value: item.id, label: item.label }))}
        />
      </div>

      <div className="grid min-w-0 max-w-full grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Desktop Structured Vertical Settings Navigation */}
        <aside className="hidden min-w-0 lg:col-span-3 lg:block">
          <GlassCard className="sticky top-20 flex flex-col gap-1.5 p-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`inline-flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-start text-xs font-semibold transition-colors ${
                    active
                      ? "border border-amethyst-400/50 bg-amethyst-600/20 text-foreground shadow-sm"
                      : "border border-transparent text-muted-foreground hover:bg-amethyst-600/10 hover:text-foreground"
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? "text-amethyst-400" : ""}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </GlassCard>
        </aside>

        {/* Main Section Surface — min-w-0 prevents CSS grid blowout on mobile */}
        <div className="min-w-0 max-w-full space-y-6 lg:col-span-9">
          {/* 1. Account & Profile */}
          {section === "profile" ? (
            <div className="space-y-6">
              <GlassCard elevated className="space-y-6">
                <div>
                  <h2 className="text-base font-bold text-foreground">{t("profilePhotoTitle")}</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">{t("profilePhotoDesc")}</p>
                </div>
                <AvatarUpload
                  name={reduxUserName}
                  image={reduxUserImage}
                  busy={savingProfile}
                  labels={{
                    upload: t("uploadPhoto"),
                    replace: t("replacePhoto"),
                    remove: t("removePhoto"),
                    cropTitle: t("cropPhotoTitle"),
                    cropDesc: t("cropPhotoDesc"),
                    savePhoto: t("savePhoto"),
                    cancel: tCommon("cancel"),
                    hint: t("photoHint"),
                  }}
                  onInvalidType={() => notify.error("avatarInvalidType")}
                  onTooLarge={() => notify.error("avatarTooLarge")}
                  onSaveCropped={handleSaveAvatar}
                  onRemove={handleRemoveAvatar}
                />
              </GlassCard>

              <GlassCard elevated className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-foreground">{t("personalInfoTitle")}</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">{t("personalInfoDesc")}</p>
                  </div>
                  {isProfileDirty ? (
                    <Badge variant="warning">{tCommon("unsavedChanges")}</Badge>
                  ) : null}
                </div>

                <form onSubmit={saveProfile} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label={t("fullNameLabel")}
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      minLength={2}
                      maxLength={80}
                      required
                    />
                    <div className="space-y-1.5">
                      <Input label={t("emailLabel")} value={userEmail} disabled dir="ltr" />
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <CheckCircle2
                          className={`h-3.5 w-3.5 ${emailVerified ? "text-emerald-400" : "text-amber-400"}`}
                        />
                        <span className="text-muted-foreground">
                          {emailVerified ? t("emailVerifiedBadge") : t("emailUnverifiedBadge")}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 rounded-xl border border-border/30 bg-amethyst-600/5 p-3.5 text-xs sm:grid-cols-2">
                    <div>
                      <p className="text-muted-foreground">{t("accountCreatedLabel")}</p>
                      <p className="mt-0.5 font-semibold text-foreground">
                        {createdAt ? new Date(createdAt).toLocaleDateString(dateLocale) : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">{t("lastActivityLabel")}</p>
                      <p className="mt-0.5 font-semibold text-foreground">
                        {lastLoginAt ? new Date(lastLoginAt).toLocaleString(dateLocale) : "—"}
                      </p>
                    </div>
                  </div>

                  <Button type="submit" disabled={savingProfile || !isProfileDirty}>
                    {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    <span>{t("saveProfile")}</span>
                  </Button>
                </form>
              </GlassCard>
            </div>
          ) : null}

          {/* 2. Connected Accounts */}
          {section === "accounts" ? (
            <GlassCard elevated className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-foreground">{t("connectedAccountsTitle")}</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">{t("connectedAccountsDesc")}</p>
              </div>

              <div className="space-y-3">
                {(
                  [
                    { id: "google" as const, title: "Google", conn: googleConn },
                    { id: "github" as const, title: "GitHub", conn: githubConn },
                  ] as const
                ).map((item) => {
                  const isConnected = Boolean(item.conn);
                  const isConfigured = availableProviders[item.id];
                  const isLastMethod = !hasPassword && accounts.length <= 1 && isConnected;
                  return (
                    <div
                      key={item.id}
                      className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/35 bg-white/50 p-4 dark:bg-amethyst-900/45 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-foreground">{item.title}</span>
                          <Badge variant={isConnected ? "success" : "amethyst"}>
                            {isConnected ? t("connectedBadge") : t("disconnectedBadge")}
                          </Badge>
                        </div>
                        {isConnected ? (
                          <p className="break-all text-xs text-muted-foreground">
                            <span dir="ltr">{item.conn?.email ?? userEmail}</span>
                            {item.conn?.connectedAt
                              ? ` · ${new Date(item.conn.connectedAt).toLocaleDateString(dateLocale)}`
                              : ""}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            {isConfigured
                              ? t("notConnectedHint", { provider: item.title })
                              : t("providerSetupRequired", { provider: item.title })}
                          </p>
                        )}
                      </div>

                      {isConnected ? (
                        <Button
                          type="button"
                          variant="glass"
                          size="sm"
                          disabled={busyProvider !== null || isLastMethod}
                          title={isLastMethod ? t("lastMethodGuard") : undefined}
                          onClick={() => handleDisconnectProvider(item.id)}
                        >
                          {busyProvider === item.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Unlink className="h-3.5 w-3.5 text-red-400" />
                          )}
                          <span>{t("disconnectBtn")}</span>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="glass"
                          size="sm"
                          disabled={busyProvider !== null}
                          onClick={() => handleConnectProvider(item.id)}
                        >
                          {busyProvider === item.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Link2 className="h-3.5 w-3.5 text-amethyst-400" />
                          )}
                          <span>{t("connectBtn")}</span>
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </GlassCard>
          ) : null}

          {/* 3. Password & Security */}
          {section === "security" ? (
            <div className="space-y-6">
              <GlassCard elevated className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-4 w-4 text-amethyst-400" />
                      <h2 className="text-base font-bold text-foreground">
                        {t("changePasswordTitle")}
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{t("passwordSub")}</p>
                  </div>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-amethyst-400 hover:text-amethyst-300"
                  >
                    {tAuth("forgotPassword")}
                  </Link>
                </div>

                <form onSubmit={updatePassword} className="grid gap-4 sm:grid-cols-2">
                  <Input
                    type="password"
                    label={t("currentPassLabel")}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required={hasPassword}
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
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-foreground">{t("activeSessionsTitle")}</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">{t("otherDevicesDesc")}</p>
                  </div>
                  <Button
                    type="button"
                    variant="glass"
                    size="sm"
                    disabled={signingOutOthers}
                    onClick={signOutOtherDevices}
                  >
                    {signingOutOthers ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <LogOut className="h-4 w-4 text-amethyst-400" />
                    )}
                    <span>{t("signOutOthers")}</span>
                  </Button>
                </div>

                {loadingSessions ? (
                  <div className="flex justify-center py-6">
                    <Loader2 className="h-5 w-5 animate-spin text-amethyst-400" />
                  </div>
                ) : sessions.length === 0 ? (
                  <p className="text-xs text-muted-foreground">{t("noSessions")}</p>
                ) : (
                  <ul className="divide-y divide-border/25">
                    {sessions.map((s) => (
                      <li
                        key={s.id}
                        className="flex min-w-0 flex-col gap-2.5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                      >
                        <div className="flex min-w-0 items-start gap-3 sm:items-center">
                          <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-amethyst-400 sm:mt-0" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="max-w-full truncate font-semibold text-foreground" dir="ltr">
                                {s.userAgent.slice(0, 56)}
                              </p>
                              {s.isCurrent ? (
                                <Badge variant="success" className="shrink-0 text-[10px]">
                                  {t("currentBadge")}
                                </Badge>
                              ) : null}
                            </div>
                            <p className="break-all text-[11px] text-muted-foreground" dir="ltr">
                              IP: {s.ipAddress} ·{" "}
                              {new Date(s.lastUsedAt).toLocaleString(dateLocale)}
                            </p>
                          </div>
                        </div>
                        {!s.isCurrent ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => revokeSingleSession(s.id)}
                            className="text-red-400 hover:bg-red-500/10"
                          >
                            {t("revokeSessionBtn")}
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </GlassCard>

              <AccordionItem
                title={t("privacyOverviewTitle")}
                subtitle={t("privacyOverviewSub")}
                icon={<ShieldCheck className="h-4 w-4" />}
              >
                <ul className="space-y-2 text-xs text-muted-foreground">
                  <li>• {t("privacyPoint1")}</li>
                  <li>• {t("privacyPoint2")}</li>
                  <li>• {t("privacyPoint3")}</li>
                </ul>
              </AccordionItem>
            </div>
          ) : null}

          {/* 4. Workspace & Team */}
          {section === "workspace" ? (
            <div className="space-y-6">
              <GlassCard elevated className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-foreground">{t("workspaceTitle")}</h2>
                  {isWsDirty ? <Badge variant="warning">{tCommon("unsavedChanges")}</Badge> : null}
                </div>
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
                    <SelectMenu
                      value={wsDefaultRole}
                      disabled={!canUpdateWorkspace}
                      onChange={setWsDefaultRole}
                      options={[
                        { value: "admin", label: tRoles("admin") },
                        { value: "manager", label: tRoles("manager") },
                        { value: "member", label: tRoles("member") },
                        { value: "guest", label: tRoles("guest") },
                      ]}
                    />
                  </div>
                  {canUpdateWorkspace ? (
                    <Button type="submit" disabled={savingWs || !isWsDirty}>
                      {savingWs ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      <span>{t("saveWorkspace")}</span>
                    </Button>
                  ) : (
                    <p className="text-xs text-muted-foreground">{t("ownerAdminOnly")}</p>
                  )}
                </form>
              </GlassCard>

              <GlassCard className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amethyst-600/15 text-amethyst-400">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">{t("teamShortcutTitle")}</h3>
                    <p className="text-xs text-muted-foreground">
                      {t("teamShortcutDesc", { role: tRoles(userRole) })}
                    </p>
                  </div>
                </div>
                <Button variant="glass" size="sm" asChild>
                  <Link href={`/app/${workspaceSlug}/members`}>{t("manageTeamBtn")}</Link>
                </Button>
              </GlassCard>

              {canDeleteWorkspace ? (
                <GlassCard className="space-y-3 border-red-500/40 bg-red-500/10">
                  <h2 className="text-sm font-bold text-red-400">{t("dangerZone")}</h2>
                  <p className="text-xs text-muted-foreground">{t("dangerDesc")}</p>
                  <Button variant="danger" size="sm" onClick={() => setArchiveConfirmOpen(true)}>
                    <Trash2 className="h-4 w-4" />
                    <span>{t("archiveWs")}</span>
                  </Button>
                </GlassCard>
              ) : null}
            </div>
          ) : null}

          {/* 5. Appearance & Localization */}
          {section === "appearance" ? (
            <GlassCard elevated className="space-y-6">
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
                      onClick={() => applyPalette(p)}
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
                      {activePalette === p.id ? (
                        <Badge variant="amethyst">{t("active")}</Badge>
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
            </GlassCard>
          ) : null}

          {/* 6. Notifications & Email Preferences */}
          {section === "notifications" ? (
            <GlassCard elevated className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-foreground">{t("tabNotifications")}</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">{t("notificationsSub")}</p>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-amethyst-400/30 bg-amethyst-600/10 p-4">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-foreground">
                    {t("emailNotificationsLabel")}
                  </p>
                  <p className="text-xs text-muted-foreground">{t("emailNotificationsDesc")}</p>
                </div>
                <input
                  type="checkbox"
                  checked={emailNotifications}
                  onChange={(e) => void saveNotificationPreference(e.target.checked)}
                  className="h-4 w-4 shrink-0 accent-amethyst-600"
                />
              </label>

              <p className="text-[11px] text-muted-foreground">{t("securityEmailsAlwaysOn")}</p>
            </GlassCard>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={archiveConfirmOpen}
        title={tConfirm("archiveWorkspaceTitle")}
        description={tConfirm("archiveWorkspaceDesc", { name: reduxWsName })}
        confirmLabel={tConfirm("archiveWorkspaceConfirm")}
        cancelLabel={tCommon("cancel")}
        busy={archivingWs}
        onConfirm={handleConfirmArchiveWorkspace}
        onCancel={() => setArchiveConfirmOpen(false)}
      />
    </div>
  );
}
