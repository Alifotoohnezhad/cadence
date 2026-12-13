import { AppError } from "@/lib/api/response";
import type { CustomRolePermissions, TaskStatus, WorkspaceRole } from "@/types/domain";

/**
 * Centralized Permission Registry — Single Source of Truth for
 * Server Components, API Route Handlers, DB query scoping, and UI navigation.
 */
export type PermissionAction =
  | "workspace:delete"
  | "workspace:update"
  | "workspace:settings_view"
  | "member:view"
  | "member:view_emails"
  | "member:manage"
  | "project:create"
  | "project:delete"
  | "task:create_and_assign"
  | "task:work"
  | "task:submit_for_approval"
  | "task:approve_or_reject"
  | "approvals:view_queue"
  | "analytics:view"
  | "reports:export"
  | "comment:create"
  | "audit:view"
  | "audit:view_full";

const ROLE_MATRIX: Record<WorkspaceRole, ReadonlySet<PermissionAction>> = {
  owner: new Set<PermissionAction>([
    "workspace:delete",
    "workspace:update",
    "workspace:settings_view",
    "member:view",
    "member:view_emails",
    "member:manage",
    "project:create",
    "project:delete",
    "task:create_and_assign",
    "task:work",
    "task:submit_for_approval",
    "task:approve_or_reject",
    "approvals:view_queue",
    "analytics:view",
    "reports:export",
    "comment:create",
    "audit:view",
    "audit:view_full",
  ]),
  admin: new Set<PermissionAction>([
    "workspace:update",
    "workspace:settings_view",
    "member:view",
    "member:view_emails",
    "member:manage",
    "project:create",
    "project:delete",
    "task:create_and_assign",
    "task:work",
    "task:submit_for_approval",
    "task:approve_or_reject",
    "approvals:view_queue",
    "analytics:view",
    "reports:export",
    "comment:create",
    "audit:view",
  ]),
  manager: new Set<PermissionAction>([
    "member:view",
    "task:create_and_assign",
    "task:work",
    "task:submit_for_approval",
    "task:approve_or_reject",
    "approvals:view_queue",
    "analytics:view",
    "reports:export",
    "comment:create",
  ]),
  member: new Set<PermissionAction>([
    "member:view",
    "task:work",
    "task:submit_for_approval",
    "comment:create",
  ]),
  guest: new Set<PermissionAction>(["comment:create"]),
};

export interface ActorMembershipContext {
  role: WorkspaceRole;
  customPermissions?: CustomRolePermissions;
}

/**
 * Evaluates whether a workspace member can perform a given action,
 * combining their base RBAC role with per-member Custom Permission Overrides.
 * Guests can NEVER receive elevated permissions via overrides.
 */
export function hasPermission(
  actor: ActorMembershipContext,
  action: PermissionAction
): boolean {
  if (ROLE_MATRIX[actor.role].has(action)) {
    return true;
  }

  // Defense-in-depth: guests are strictly read/comment-only regardless of overrides
  if (actor.role === "guest") return false;

  const overrides = actor.customPermissions;
  if (!overrides) return false;

  if (action === "task:create_and_assign" && overrides.canCreateAndAssignTasks) {
    return true;
  }
  if (
    (action === "task:approve_or_reject" || action === "approvals:view_queue") &&
    overrides.canApproveTasks
  ) {
    return true;
  }
  if (action === "project:create" && overrides.canCreateProjects) {
    return true;
  }

  return false;
}

const ALL_PERMISSIONS: readonly PermissionAction[] = [
  "workspace:delete",
  "workspace:update",
  "workspace:settings_view",
  "member:view",
  "member:view_emails",
  "member:manage",
  "project:create",
  "project:delete",
  "task:create_and_assign",
  "task:work",
  "task:submit_for_approval",
  "task:approve_or_reject",
  "approvals:view_queue",
  "analytics:view",
  "reports:export",
  "comment:create",
  "audit:view",
  "audit:view_full",
];

/**
 * Resolves the complete effective permission list for an actor so Layouts and
 * Navigation components consume the exact same RBAC rules as the backend.
 */
export function getEffectivePermissions(actor: ActorMembershipContext): PermissionAction[] {
  return ALL_PERMISSIONS.filter((action) => hasPermission(actor, action));
}

export function assertPermission(
  actor: ActorMembershipContext,
  action: PermissionAction,
  customCode = "FORBIDDEN"
): void {
  if (!hasPermission(actor, action)) {
    throw new AppError(
      customCode,
      `Your role (${actor.role}) does not have permission for '${action}'.`,
      403
    );
  }
}

export interface TaskPrivacyScopeTarget {
  status: TaskStatus;
  assigneeIds: ReadonlyArray<string>;
  reporterId?: string | null;
  submittedById?: string | null;
}

/**
 * Determines if the actor is directly involved with a task (assigned, reported, or submitted).
 */
export function isTaskParticipant(
  task: Pick<TaskPrivacyScopeTarget, "assigneeIds" | "reporterId" | "submittedById">,
  userId: string
): boolean {
  if (task.assigneeIds.includes(userId)) return true;
  if (task.reporterId && task.reporterId === userId) return true;
  if (task.submittedById && task.submittedById === userId) return true;
  return false;
}

/**
 * Enforces Manager Approval Queue confidentiality on task queries:
 * - Authorized approvers (`approvals:view_queue`) can view all `pending_approval` tasks.
 * - Employees (`member`) may ONLY view their OWN `pending_approval` submissions, never
 *   other employees' pending approval requests.
 * - Guests cannot view `pending_approval` queue items.
 */
export function canViewTaskItem(
  actor: ActorMembershipContext,
  task: TaskPrivacyScopeTarget,
  currentUserId: string
): boolean {
  if (task.status !== "pending_approval") {
    return true;
  }
  if (hasPermission(actor, "approvals:view_queue")) {
    return true;
  }
  if (actor.role === "guest") {
    return false;
  }
  return isTaskParticipant(task, currentUserId);
}

/**
 * Controls visibility of managerial change-request reasons / approval review notes.
 */
export function canViewApprovalReason(
  actor: ActorMembershipContext,
  task: Pick<TaskPrivacyScopeTarget, "assigneeIds" | "reporterId" | "submittedById">,
  currentUserId: string
): boolean {
  if (hasPermission(actor, "approvals:view_queue")) return true;
  if (actor.role === "guest") return false;
  return isTaskParticipant(task, currentUserId);
}

/**
 * Field-level DTO sanitizer that prevents leaking other teammates' private email addresses
 * to roles without `member:view_emails`. Users always retain visibility of their own email.
 */
export function sanitizeUserRefForActor<
  T extends { id: string; name: string; email: string; image?: string | null },
>(user: T, actor: ActorMembershipContext, currentUserId: string): T {
  if (user.id === currentUserId || hasPermission(actor, "member:view_emails")) {
    return user;
  }
  return { ...user, email: "" };
}

/**
 * Server-side guard for the Manager Task Approval Workflow:
 * When `requireManagerApproval` is enabled on a project, regular Members
 * cannot move tasks directly to `done` — they must submit to `pending_approval`
 * and wait for a Manager, Admin, Owner (or member with `canApproveTasks`) to approve.
 */
export function assertCanTransitionTaskStatus(params: {
  actor: ActorMembershipContext;
  nextStatus: TaskStatus;
  requireManagerApproval: boolean;
}): void {
  const { actor, nextStatus, requireManagerApproval } = params;

  if (actor.role === "guest") {
    throw new AppError("FORBIDDEN", "Guests have read/comment-only access.", 403);
  }

  if (nextStatus === "done" && requireManagerApproval) {
    if (!hasPermission(actor, "task:approve_or_reject")) {
      throw new AppError(
        "MANAGER_APPROVAL_REQUIRED",
        "Final completion requires manager approval. Submit this task to 'pending_approval' first.",
        403
      );
    }
  }
}
