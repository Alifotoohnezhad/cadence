"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  FolderKanban,
  Loader2,
  Mail,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CadenceLogo } from "@/components/ui/cadence-logo";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { slugifyWorkspaceName } from "@/features/workspaces/validations/workspace.schema";
import { cn } from "@/lib/utils";

type InvitableRole = "admin" | "manager" | "member" | "guest";

interface ExistingWorkspace {
  id: string;
  name: string;
  slug: string;
  role: string;
}

interface OnboardingWizardProps {
  userName: string;
  existingWorkspaces: ExistingWorkspace[];
}

interface CreatedWorkspaceState {
  id: string;
  name: string;
  slug: string;
}

interface InvitedTeammate {
  email: string;
  role: InvitableRole;
  canCreateAndAssignTasks: boolean;
}

const ROLE_OPTIONS: Array<{
  value: InvitableRole;
  labelEn: string;
  badgeClass: string;
}> = [
  { value: "admin", labelEn: "Admin", badgeClass: "text-amethyst-300" },
  { value: "manager", labelEn: "Manager", badgeClass: "text-blue-400" },
  { value: "member", labelEn: "Member", badgeClass: "text-emerald-400" },
  { value: "guest", labelEn: "Guest", badgeClass: "text-amber-400" },
];

export function OnboardingWizard({ userName, existingWorkspaces }: OnboardingWizardProps) {
  const t = useTranslations("onboarding");
  const tCommon = useTranslations("common");
  const router = useRouter();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);

  // Step 1 — Workspace
  const [workspaceName, setWorkspaceName] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [createdWorkspace, setCreatedWorkspace] = useState<CreatedWorkspaceState | null>(null);

  // Step 2 — Team Invitations
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<InvitableRole>("member");
  const [canCreateAndAssignTasks, setCanCreateAndAssignTasks] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [invitedList, setInvitedList] = useState<InvitedTeammate[]>([]);

  // Step 3 — First Project
  const [projectName, setProjectName] = useState("");
  const [projectPriority, setProjectPriority] = useState<"low" | "medium" | "high" | "urgent">(
    "high"
  );
  const [requireManagerApproval, setRequireManagerApproval] = useState(true);
  const [step3Error, setStep3Error] = useState<string | null>(null);

  const effectiveSlug = useMemo(() => {
    if (slugTouched && customSlug.trim().length > 0) {
      return customSlug.trim().toLowerCase();
    }
    if (workspaceName.trim().length === 0) return "";
    return slugifyWorkspaceName(workspaceName);
  }, [customSlug, slugTouched, workspaceName]);

  async function handleCreateWorkspace(e: React.FormEvent) {
    e.preventDefault();
    setStep1Error(null);

    if (workspaceName.trim().length < 2) {
      setStep1Error("Workspace name must be at least 2 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: workspaceName.trim(),
          ...(effectiveSlug ? { slug: effectiveSlug } : {}),
        }),
      });

      const payload = (await response.json()) as {
        success: boolean;
        data?: { workspace: CreatedWorkspaceState };
        error?: { message?: string };
      };

      if (!response.ok || !payload.success || !payload.data?.workspace) {
        const msg = payload.error?.message ?? "Unable to create workspace.";
        setStep1Error(msg);
        toast.error(msg);
        return;
      }

      setCreatedWorkspace(payload.data.workspace);
      toast.success(`Workspace "${payload.data.workspace.name}" created!`);
      setStep(2);
    } catch {
      toast.error("Network error while creating workspace.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviteError(null);

    if (!createdWorkspace) {
      setStep(1);
      return;
    }

    const emailTrimmed = inviteEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      setInviteError("Please enter a valid teammate email address.");
      return;
    }

    if (invitedList.some((m) => m.email === emailTrimmed)) {
      setInviteError("This email has already been invited.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`/api/workspaces/${createdWorkspace.id}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailTrimmed,
          role: inviteRole,
          customPermissions:
            inviteRole === "member"
              ? { canCreateAndAssignTasks, canApproveTasks: false, canCreateProjects: false }
              : undefined,
        }),
      });

      const payload = (await response.json()) as {
        success: boolean;
        error?: { message?: string };
      };

      if (!response.ok || !payload.success) {
        const msg = payload.error?.message ?? "Could not send invitation.";
        setInviteError(msg);
        toast.error(msg);
        return;
      }

      setInvitedList((prev) => [
        ...prev,
        {
          email: emailTrimmed,
          role: inviteRole,
          canCreateAndAssignTasks: inviteRole === "member" && canCreateAndAssignTasks,
        },
      ]);
      setInviteEmail("");
      setCanCreateAndAssignTasks(false);
      toast.success(`Invitation created for ${emailTrimmed}`);
    } catch {
      toast.error("Network error while sending invitation.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateFirstProject(e: React.FormEvent) {
    e.preventDefault();
    setStep3Error(null);

    if (!createdWorkspace) {
      setStep(1);
      return;
    }

    if (projectName.trim().length < 2) {
      setStep3Error("Project name must be at least 2 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`/api/workspaces/${createdWorkspace.id}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: projectName.trim(),
          priority: projectPriority,
          requireManagerApproval,
        }),
      });

      const payload = (await response.json()) as {
        success: boolean;
        error?: { message?: string };
      };

      if (!response.ok || !payload.success) {
        const msg = payload.error?.message ?? "Could not create project.";
        setStep3Error(msg);
        toast.error(msg);
        return;
      }

      toast.success("Your workspace is ready!");
      router.push(`/app/${createdWorkspace.slug}`);
      router.refresh();
    } catch {
      toast.error("Network error while creating project.");
    } finally {
      setSubmitting(false);
    }
  }

  function enterWorkspaceNow() {
    if (!createdWorkspace) return;
    router.push(`/app/${createdWorkspace.slug}`);
    router.refresh();
  }

  const stepsMeta = [
    { num: 1 as const, title: t("s1Title"), icon: Building2 },
    { num: 2 as const, title: t("s2Title"), icon: Users },
    { num: 3 as const, title: t("s3Title"), icon: FolderKanban },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden px-4 py-8 sm:px-8">
      {/* Ambient Royal Amethyst glow orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="animate-float-slow absolute -top-28 start-1/4 h-[420px] w-[420px] rounded-full bg-amethyst-600/20 blur-[150px]" />
        <div className="absolute -bottom-24 end-1/4 h-[380px] w-[380px] rounded-full bg-amethyst-400/15 blur-[140px]" />
      </div>

      {/* Top Header — Aligned with max-w-3xl wizard container */}
      <header className="mx-auto mb-8 flex max-w-3xl items-center justify-between">
        <Link href="/" className="group transition-opacity hover:opacity-90">
          <CadenceLogo size={32} />
        </Link>
        <div className="flex items-center gap-2.5">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 animate-fade-up">
        {/* Returning user quick-jump banner */}
        {existingWorkspaces.length > 0 && !createdWorkspace ? (
          <GlassCard className="flex flex-wrap items-center justify-between gap-3 border-amethyst-400/40 bg-amethyst-600/10 py-3.5">
            <div className="flex items-center gap-2.5 text-sm">
              <Sparkles className="h-4 w-4 text-amethyst-400" />
              <span className="text-muted-foreground">
                Welcome back, <strong className="text-foreground">{userName}</strong>. Jump to an
                existing workspace:
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {existingWorkspaces.slice(0, 3).map((ws) => (
                <Button key={ws.id} variant="glass" size="sm" asChild>
                  <Link href={`/app/${ws.slug}`}>
                    {ws.name}
                    <Badge variant="amethyst" className="ms-1 text-[10px] uppercase">
                      {ws.role}
                    </Badge>
                  </Link>
                </Button>
              ))}
            </div>
          </GlassCard>
        ) : null}

        {/* 3-Step Visual Stepper */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>{t("stepLabel", { current: step, total: 3 })}</span>
            <span>{Math.round((step / 3) * 100)}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-amethyst-200/50 dark:bg-amethyst-900/80">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amethyst-600 to-amethyst-400 transition-all duration-500 ease-out"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1 sm:gap-3">
            {stepsMeta.map(({ num, title, icon: Icon }) => {
              const isActive = step === num;
              const isDone = step > num;
              return (
                <div
                  key={num}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs font-medium transition-all duration-300",
                    isActive
                      ? "border-amethyst-400/70 bg-amethyst-600/15 text-foreground shadow-amethyst-glow"
                      : isDone
                        ? "border-status-success/40 bg-status-success/10 text-foreground"
                        : "border-border/40 bg-white/40 text-muted-foreground dark:bg-amethyst-900/40"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                      isDone
                        ? "bg-status-success text-white"
                        : isActive
                          ? "bg-amethyst-600 text-white"
                          : "bg-amethyst-500/20 text-muted-foreground"
                    )}
                  >
                    {isDone ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                  </span>
                  <span className="truncate">{title}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Card */}
        <GlassCard elevated className="p-6 sm:p-8">
          {step === 1 ? (
            <form onSubmit={handleCreateWorkspace} className="space-y-6" noValidate>
              <div className="space-y-1.5">
                <Badge variant="amethyst">
                  <Building2 className="h-3.5 w-3.5" />
                  Step 1 · Multi-Tenant Workspace
                </Badge>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  {t("s1Title")}
                </h1>
                <p className="text-sm text-muted-foreground">{t("s1Desc")}</p>
              </div>

              <div className="space-y-4">
                <Input
                  label={t("wsNameLabel")}
                  placeholder={t("wsNamePlaceholder")}
                  value={workspaceName}
                  onChange={(e) => {
                    setWorkspaceName(e.target.value);
                    setStep1Error(null);
                  }}
                  startIcon={<Building2 className="h-4 w-4" />}
                  error={step1Error ?? undefined}
                  autoFocus
                  required
                />

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground/90">
                    {t("wsSlugLabel")}
                  </label>
                  <div className="flex items-center overflow-hidden rounded-md border border-amethyst-300/60 bg-white/75 focus-within:border-amethyst-400 focus-within:ring-2 focus-within:ring-amethyst-400/25 dark:border-amethyst-400/30 dark:bg-amethyst-900/65">
                    <span
                      dir="ltr"
                      className="border-e border-border/40 bg-amethyst-500/10 px-3 py-2.5 text-xs font-medium text-muted-foreground"
                    >
                      cadence.app/app/
                    </span>
                    <input
                      dir="ltr"
                      type="text"
                      value={slugTouched ? customSlug : effectiveSlug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setCustomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                      }}
                      placeholder="design-team"
                      className="h-10 w-full bg-transparent px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/60"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button type="submit" size="lg" disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>{tCommon("continue")}</span>
                      <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          ) : null}

          {step === 2 ? (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <Badge variant="info">
                  <Users className="h-3.5 w-3.5" />
                  Step 2 · RBAC Team Invitations
                </Badge>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  {t("s2Title")}
                </h1>
                <p className="text-sm text-muted-foreground">{t("s2Desc")}</p>
              </div>

              <form onSubmit={handleSendInvite} className="space-y-4" noValidate>
                <Input
                  type="email"
                  dir="ltr"
                  label={t("inviteEmailLabel")}
                  placeholder={t("inviteEmailPlaceholder")}
                  value={inviteEmail}
                  onChange={(e) => {
                    setInviteEmail(e.target.value);
                    setInviteError(null);
                  }}
                  startIcon={<Mail className="h-4 w-4" />}
                  error={inviteError ?? undefined}
                />

                {/* Role Selector Chips */}
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-foreground/90">
                    {t("roleLabel")}
                  </span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {ROLE_OPTIONS.map((opt) => {
                      const active = inviteRole === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setInviteRole(opt.value)}
                          className={cn(
                            "rounded-lg border px-3 py-2.5 text-center text-xs font-semibold transition-all duration-200",
                            active
                              ? "border-amethyst-400 bg-amethyst-600/20 text-foreground shadow-amethyst-glow"
                              : "border-border/50 bg-white/40 text-muted-foreground hover:border-amethyst-400/50 dark:bg-amethyst-900/50"
                          )}
                        >
                          {opt.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Member Override Toggle */}
                {inviteRole === "member" ? (
                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-amethyst-400/30 bg-amethyst-600/10 p-3.5 transition-colors hover:border-amethyst-400/60">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-amethyst-400" />
                      <span className="text-xs font-medium text-foreground">
                        {t("customTaskToggle")}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={canCreateAndAssignTasks}
                      onChange={(e) => setCanCreateAndAssignTasks(e.target.checked)}
                      className="h-4 w-4 rounded accent-amethyst-600"
                    />
                  </label>
                ) : null}

                <Button type="submit" variant="glass" className="w-full" disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}
                  <span>Send Invite Link</span>
                </Button>
              </form>

              {/* Invited list */}
              {invitedList.length > 0 ? (
                <div className="space-y-2 rounded-lg border border-border/40 bg-amethyst-500/5 p-3">
                  <p className="text-xs font-semibold text-muted-foreground">
                    Invited ({invitedList.length})
                  </p>
                  <ul className="space-y-1.5">
                    {invitedList.map((item) => (
                      <li
                        key={item.email}
                        className="flex items-center justify-between rounded-md bg-white/50 px-3 py-2 text-xs dark:bg-amethyst-900/60"
                      >
                        <span className="font-medium text-foreground" dir="ltr">
                          {item.email}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="amethyst" className="uppercase">
                            {item.role}
                          </Badge>
                          {item.canCreateAndAssignTasks ? (
                            <Badge variant="success">+Assign</Badge>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-3 pt-2">
                <Button type="button" variant="ghost" onClick={() => setStep(3)}>
                  {tCommon("skip")}
                </Button>
                <Button type="button" size="lg" onClick={() => setStep(3)}>
                  <span>{tCommon("continue")}</span>
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Button>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <form onSubmit={handleCreateFirstProject} className="space-y-6" noValidate>
              <div className="space-y-1.5">
                <Badge variant="success">
                  <FolderKanban className="h-3.5 w-3.5" />
                  Step 3 · Kanban & Approval Workflow
                </Badge>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  {t("s3Title")}
                </h1>
                <p className="text-sm text-muted-foreground">{t("s3Desc")}</p>
              </div>

              <div className="space-y-4">
                <Input
                  label={t("projNameLabel")}
                  placeholder={t("projNamePlaceholder")}
                  value={projectName}
                  onChange={(e) => {
                    setProjectName(e.target.value);
                    setStep3Error(null);
                  }}
                  startIcon={<FolderKanban className="h-4 w-4" />}
                  error={step3Error ?? undefined}
                  autoFocus
                  required
                />

                {/* Priority Selector */}
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-foreground/90">
                    Default Priority
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {(["low", "medium", "high", "urgent"] as const).map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setProjectPriority(level)}
                        className={cn(
                          "rounded-lg border px-2.5 py-2 text-xs font-semibold capitalize transition-all",
                          projectPriority === level
                            ? "border-amethyst-400 bg-amethyst-600/20 text-foreground"
                            : "border-border/50 bg-white/40 text-muted-foreground hover:border-amethyst-400/50 dark:bg-amethyst-900/50"
                        )}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Manager Approval Gate Toggle */}
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-amethyst-400/40 bg-amethyst-600/10 p-4 transition-colors hover:border-amethyst-400/70">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-success" />
                    <span className="text-xs font-medium leading-relaxed text-foreground">
                      {t("approvalToggle")}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={requireManagerApproval}
                    onChange={(e) => setRequireManagerApproval(e.target.checked)}
                    className="h-4 w-4 shrink-0 rounded accent-amethyst-600"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <Button type="button" variant="ghost" onClick={() => setStep(2)}>
                    <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
                    <span>{tCommon("back")}</span>
                  </Button>
                  <Button type="button" variant="ghost" onClick={enterWorkspaceNow}>
                    {tCommon("skip")}
                  </Button>
                </div>

                <Button type="submit" size="lg" disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>{tCommon("finish")}</span>
                      <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          ) : null}
        </GlassCard>
      </main>
    </div>
  );
}
