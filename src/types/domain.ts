export const WORKSPACE_ROLES = ["owner", "admin", "manager", "member", "guest"] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export interface CustomRolePermissions {
  /** Allows a Member to define and assign tasks to employees without admin powers */
  canCreateAndAssignTasks?: boolean;
  /** Allows approving submitted tasks into final `done` status */
  canApproveTasks?: boolean;
  /** Allows creating new projects inside the workspace */
  canCreateProjects?: boolean;
}

export const PROJECT_STATUSES = [
  "planning",
  "active",
  "on_hold",
  "completed",
  "archived",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const TASK_STATUSES = [
  "backlog",
  "todo",
  "in_progress",
  "pending_approval",
  "done",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const SUPPORTED_LOCALES = ["en", "fa"] as const;
export type LocaleCode = (typeof SUPPORTED_LOCALES)[number];

export interface PaginationMeta {
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
  total?: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: Record<string, string[]>;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorDetail;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
