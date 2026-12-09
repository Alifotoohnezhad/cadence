import { AppError } from "@/lib/api/response";
import type { CustomRolePermissions, TaskStatus, WorkspaceRole } from "@/types/domain";

export type PermissionAction =
  | "workspace:delete"
  | "workspace:update"
  | "member:manage"
  | "project:create"
  | "project:delete"
  | "task:create_and_assign"
  | "task:work"
  | "task:submit_for_approval"
  | "task:approve_or_reject"
  | "comment:create"
  | "audit:view";

const ROLE_MATRIX: Record<WorkspaceRole, ReadonlySet<PermissionAction>> = {
  owner: new Set<PermissionAction>([
    "workspace:delete",
    "workspace:update",
    "member:manage",
    "project:create",
    "project:delete",
    "task:create_and_assign",
    "task:work",
    "task:submit_for_approval",
    "task:approve_or_reject",
    "comment:create",
    "audit:view",
  ]),
  admin: new Set<PermissionAction>([
    "workspace:update",
    "member:manage",
    "project:create",
    "project:delete",
    "task:create_and_assign",
    "task:work",
    "task:submit_for_approval",
    "task:approve_or_reject",
    "comment:create",
    "audit:view",
  ]),
  manager: new Set<PermissionAction>([
    "task:create_and_assign",
    "task:work",
    "task:submit_for_approval",
    "task:approve_or_reject",
    "comment:create",
  ]),
  member: new Set<PermissionAction>([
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
 */
export function hasPermission(
  actor: ActorMembershipContext,
  action: PermissionAction
): boolean {
  if (ROLE_MATRIX[actor.role].has(action)) {
    return true;
  }

  const overrides = actor.customPermissions;
  if (!overrides) return false;

  if (action === "task:create_and_assign" && overrides.canCreateAndAssignTasks) {
    return true;
  }
  if (action === "task:approve_or_reject" && overrides.canApproveTasks) {
    return true;
  }
  if (action === "project:create" && overrides.canCreateProjects) {
    return true;
  }

  return false;
}

export function assertPermission(
  actor: ActorMembershipContext,
  action: PermissionAction
): void {
  if (!hasPermission(actor, action)) {
    throw new AppError(
      "FORBIDDEN",
      `Your role (${actor.role}) does not have permission for '${action}'.`,
      403
    );
  }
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
