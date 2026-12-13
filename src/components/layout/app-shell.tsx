"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  BarChart3,
  Bell,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  FolderKanban,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CadenceLogo } from "@/components/ui/cadence-logo";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import type { PermissionAction } from "@/lib/permissions/rbac";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  setCommandMenuOpen,
  setMobileDrawerOpen,
  setSidebarCollapsed,
} from "@/store/slices/ui.slice";
import { hydrateUser } from "@/store/slices/user.slice";
import { hydrateWorkspace } from "@/store/slices/workspace.slice";
import type { LocaleCode, WorkspaceRole } from "@/types/domain";

const LazyCommandMenu = dynamic(
  () => import("@/components/layout/command-menu").then((m) => m.CommandMenu),
  { ssr: false }
);

export interface AppShellWorkspaceItem {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
}

interface AppShellProps {
  workspaceId: string;
  workspaceSlug: string;
  workspaceName: string;
  userId: string;
  userRole: WorkspaceRole;
  permissions: PermissionAction[];
  userName: string;
  userEmail: string;
  userImage?: string | null;
  preferredLocale?: LocaleCode;
  preferredTheme?: "dark" | "light" | "system";
  emailNotificationsEnabled?: boolean;
  workspaces: AppShellWorkspaceItem[];
  pendingApprovalsCount: number;
  unreadNotificationsCount: number;
  children: React.ReactNode;
}

export function AppShell({
  workspaceId,
  workspaceSlug,
  workspaceName,
  userId,
  userRole,
  permissions,
  userName,
  userEmail,
  userImage = null,
  preferredLocale = "en",
  preferredTheme = "dark",
  emailNotificationsEnabled = true,
  workspaces,
  pendingApprovalsCount,
  unreadNotificationsCount,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const tNav = useTranslations("nav");
  const tCommon = useTranslations("common");
  const tRoles = useTranslations("roles");
  const tCmd = useTranslations("command");
  const [switcherOpen, setSwitcherOpen] = useState(false);

  // Hydrate Redux domain slices from live Server Component props
  useEffect(() => {
    dispatch(
      hydrateUser({
        id: userId,
        name: userName,
        email: userEmail,
        image: userImage,
        preferredLocale,
        preferredTheme,
        emailNotificationsEnabled,
      })
    );
  }, [
    dispatch,
    userId,
    userName,
    userEmail,
    userImage,
    preferredLocale,
    preferredTheme,
    emailNotificationsEnabled,
  ]);

  useEffect(() => {
    dispatch(
      hydrateWorkspace({
        activeId: workspaceId,
        activeSlug: workspaceSlug,
        activeName: workspaceName,
        userRole,
        workspaces,
        pendingApprovalsCount,
        unreadNotificationsCount,
      })
    );
  }, [
    dispatch,
    workspaceId,
    workspaceSlug,
    workspaceName,
    userRole,
    workspaces,
    pendingApprovalsCount,
    unreadNotificationsCount,
  ]);

  // Read live reactive state from Redux (falls back to SSR props before hydration)
  const sidebarCollapsed = useAppSelector((s) => s.ui.isSidebarCollapsed);
  const mobileOpen = useAppSelector((s) => s.ui.isMobileDrawerOpen);
  const commandOpen = useAppSelector((s) => s.ui.isCommandMenuOpen);

  const liveUserName = useAppSelector((s) => (s.user.hydrated ? s.user.name : userName));
  const liveUserEmail = useAppSelector((s) => (s.user.hydrated ? s.user.email : userEmail));
  const liveUserImage = useAppSelector((s) => (s.user.hydrated ? s.user.image : userImage));
  const liveWorkspaceName = useAppSelector((s) =>
    s.workspace.hydrated && s.workspace.activeId === workspaceId
      ? s.workspace.activeName
      : workspaceName
  );
  const liveWorkspaces = useAppSelector((s) =>
    s.workspace.hydrated && s.workspace.workspaces.length > 0 ? s.workspace.workspaces : workspaces
  );
  const livePendingApprovals = useAppSelector((s) =>
    s.workspace.hydrated && s.workspace.activeId === workspaceId
      ? s.workspace.pendingApprovalsCount
      : pendingApprovalsCount
  );
  const liveUnreadNotifications = useAppSelector((s) =>
    s.workspace.hydrated && s.workspace.activeId === workspaceId
      ? s.workspace.unreadNotificationsCount
      : unreadNotificationsCount
  );

  const base = `/app/${workspaceSlug}`;
  const permSet = new Set<PermissionAction>(permissions);
  const canViewApprovalQueue = permSet.has("approvals:view_queue");
  const canViewAnalytics = permSet.has("analytics:view");
  const canViewMembers = permSet.has("member:view");
  const canViewFullAudit = permSet.has("audit:view_full");

  const navItems = [
    { href: base, label: tNav("overview"), icon: LayoutDashboard, exact: true },
    { href: `${base}/projects`, label: tNav("projects"), icon: FolderKanban },
    { href: `${base}/tasks`, label: tNav("myTasks"), icon: CheckSquare },
    ...(canViewApprovalQueue
      ? [
          {
            href: `${base}/approvals`,
            label: tNav("approvals"),
            icon: ShieldCheck,
            badge: livePendingApprovals > 0 ? livePendingApprovals : undefined,
            badgeVariant: "warning" as const,
          },
        ]
      : []),
    {
      href: `${base}/inbox`,
      label: tNav("inbox"),
      icon: Bell,
      badge: liveUnreadNotifications > 0 ? liveUnreadNotifications : undefined,
      badgeVariant: "amethyst" as const,
    },
    { href: `${base}/calendar`, label: tNav("calendar"), icon: CalendarDays },
    ...(canViewAnalytics
      ? [{ href: `${base}/analytics`, label: tNav("analytics"), icon: BarChart3 }]
      : []),
    ...(canViewMembers ? [{ href: `${base}/members`, label: tNav("members"), icon: Users }] : []),
    ...(canViewFullAudit
      ? [{ href: `${base}/audit-logs`, label: tNav("auditLogs"), icon: ScrollText }]
      : []),
    { href: `${base}/settings`, label: tNav("settings"), icon: Settings },
  ];

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand + Collapse (Zero overlap in collapsed Icon Rail mode!) */}
      <div
        className={cn(
          "flex h-16 items-center border-b border-border/25",
          collapsed ? "justify-center px-2" : "justify-between px-4"
        )}
      >
        <Link
          href={base}
          className="group inline-flex items-center justify-center overflow-hidden"
          title={liveWorkspaceName}
        >
          <CadenceLogo size={32} showWordmark={!collapsed} />
        </Link>
        {!collapsed ? (
          <button
            type="button"
            onClick={() => dispatch(setSidebarCollapsed(true))}
            aria-label={tNav("collapseSidebar")}
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-amethyst-600/15 hover:text-foreground lg:inline-flex"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {/* Dedicated Centered Expand Control when collapsed */}
      {collapsed ? (
        <div className="hidden justify-center border-b border-border/20 py-2.5 lg:flex">
          <button
            type="button"
            onClick={() => dispatch(setSidebarCollapsed(false))}
            aria-label={tNav("expandSidebar")}
            title={tNav("expandSidebar")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amethyst-400/25 bg-amethyst-600/10 text-amethyst-400 transition-colors hover:border-amethyst-400/60 hover:bg-amethyst-600/20"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Workspace Switcher */}
      {!collapsed ? (
        <div className="relative border-b border-border/25 p-3">
          <button
            type="button"
            onClick={() => setSwitcherOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-amethyst-400/25 bg-amethyst-600/10 px-3 py-2.5 text-start transition-colors hover:border-amethyst-400/50"
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-foreground">{liveWorkspaceName}</p>
              <p className="truncate text-[11px] font-medium text-amethyst-400">
                {tRoles(userRole)}
              </p>
            </div>
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                switcherOpen && "rotate-180"
              )}
            />
          </button>

          {switcherOpen ? (
            <div className="glass-elevated absolute inset-x-3 top-full z-30 mt-1.5 space-y-1 p-2">
              {liveWorkspaces.map((ws) => (
                <Link
                  key={ws.id}
                  href={`/app/${ws.slug}`}
                  onClick={() => {
                    setSwitcherOpen(false);
                    dispatch(setMobileDrawerOpen(false));
                  }}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                    ws.slug === workspaceSlug
                      ? "bg-amethyst-600/20 text-foreground"
                      : "text-muted-foreground hover:bg-amethyst-600/10 hover:text-foreground"
                  )}
                >
                  <span className="truncate">{ws.name}</span>
                  <Badge variant="amethyst" className="text-[10px]">
                    {tRoles(ws.role)}
                  </Badge>
                </Link>
              ))}
              <Link
                href="/onboarding"
                onClick={() => setSwitcherOpen(false)}
                className="flex items-center gap-2 rounded-lg border-t border-border/25 px-2.5 pt-2.5 pb-1.5 text-xs font-semibold text-amethyst-400 hover:text-amethyst-300"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{tCommon("createWorkspace")}</span>
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Navigation Links */}
      <nav aria-label="Workspace Navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              onClick={() => dispatch(setMobileDrawerOpen(false))}
              title={collapsed ? item.label : undefined}
              className={cn(
                "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                collapsed && "mx-auto h-10 w-10 justify-center p-0",
                active
                  ? "border border-amethyst-400/45 bg-amethyst-600/20 text-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-amethyst-600/10 hover:text-foreground"
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active && "text-amethyst-400")} />
              {!collapsed ? (
                <>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge !== undefined ? (
                    <Badge variant={item.badgeVariant} className="min-h-[20px] px-2 text-[10px]">
                      {item.badge}
                    </Badge>
                  ) : null}
                </>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {/* Bottom User Card (Real-time reactive to Redux `user.name` & `user.image`!) */}
      <div className="border-t border-border/25 p-3">
        {!collapsed ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-amethyst-600/10 p-2.5">
            <Link
              href={`${base}/settings`}
              prefetch={false}
              className="flex min-w-0 items-center gap-2.5"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-amethyst-600 text-xs font-bold text-white">
                {liveUserImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={liveUserImage} alt={liveUserName} className="h-full w-full object-cover" />
                ) : (
                  liveUserName.slice(0, 1).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-foreground">{liveUserName}</p>
                <p className="truncate text-[11px] text-muted-foreground" dir="ltr">
                  {liveUserEmail}
                </p>
              </div>
            </Link>
            <SignOutButton />
          </div>
        ) : (
          <div className="flex justify-center">
            <SignOutButton />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen bg-background">
      {/* Subtle Ambient Background Glow */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 left-1/3 h-[420px] w-[420px] rounded-full bg-amethyst-600/15 blur-[150px]" />
        <div className="absolute bottom-0 right-1/4 h-[360px] w-[360px] rounded-full bg-amethyst-400/10 blur-[140px]" />
      </div>

      {/* Desktop Fixed Sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 border-e border-border/30 bg-sidebar/85 backdrop-blur-xl transition-all duration-300 lg:block",
          sidebarCollapsed ? "w-[76px]" : "w-[260px]"
        )}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile / Tablet Slide-Over Sidebar */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-amethyst-950/70 backdrop-blur-sm"
            onClick={() => dispatch(setMobileDrawerOpen(false))}
          />
          <aside className="relative z-10 flex h-full w-[270px] flex-col border-e border-border/35 bg-sidebar shadow-2xl">
            <button
              type="button"
              onClick={() => dispatch(setMobileDrawerOpen(false))}
              aria-label={tNav("closeMenu")}
              className="absolute end-3 top-4 inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-amethyst-600/15 hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent(false)}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Sticky Glass Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border/25 bg-sidebar/75 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="glass"
              size="icon"
              aria-label={tNav("openMenu")}
              onClick={() => dispatch(setMobileDrawerOpen(true))}
              className="lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <Breadcrumbs workspaceSlug={workspaceSlug} workspaceName={liveWorkspaceName} />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Command Menu Trigger */}
            <button
              type="button"
              onClick={() => dispatch(setCommandMenuOpen(true))}
              aria-label={tCmd("trigger")}
              className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-amethyst-200/80 bg-white/85 px-3 text-xs font-medium text-muted-foreground backdrop-blur-md transition-all hover:border-amethyst-400/70 hover:text-foreground dark:border-amethyst-400/35 dark:bg-amethyst-800/75"
            >
              <Search className="h-3.5 w-3.5 text-amethyst-400" />
              <span className="hidden md:inline">{tCmd("trigger")}</span>
              <kbd
                dir="ltr"
                className="hidden rounded bg-amethyst-600/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amethyst-400 sm:inline"
              >
                ⌘K
              </kbd>
            </button>

            <Link
              href={`${base}/inbox`}
              prefetch={false}
              aria-label={tNav("inbox")}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-amethyst-200/80 bg-white/85 text-foreground backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-amethyst-400/70 dark:border-amethyst-400/35 dark:bg-amethyst-800/75"
            >
              <Bell className="h-4 w-4" />
              {liveUnreadNotifications > 0 ? (
                <span className="absolute -end-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amethyst-600 px-1 text-[10px] font-bold text-white">
                  {liveUnreadNotifications > 9 ? "9+" : liveUnreadNotifications}
                </span>
              ) : null}
            </Link>

            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </header>

        {/* Routed Workspace Page */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      {/* Lazy-Loaded Command Menu Modal */}
      {commandOpen ? (
        <LazyCommandMenu
          workspaceId={workspaceId}
          workspaceSlug={workspaceSlug}
          permissions={permissions}
          open={commandOpen}
          onOpenChange={(open) => dispatch(setCommandMenuOpen(open))}
        />
      ) : null}
    </div>
  );
}
