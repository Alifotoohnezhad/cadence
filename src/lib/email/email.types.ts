import type { EmailEventType } from "@/models/EmailLog.model";
import type { LocaleCode, TaskPriority, WorkspaceRole } from "@/types/domain";

export interface EmailSendResult {
  sent: boolean;
  status: "sent" | "failed" | "skipped" | "duplicate";
  provider: "resend" | "none";
  locale: LocaleCode;
  providerMessageId?: string;
  attempts: number;
  reason?: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export interface BaseEmailEvent {
  type: EmailEventType;
  idempotencyKey: string;
  recipientEmail: string;
  recipientUserId?: string;
  /** Optional fallback locale only when recipient is not yet a registered user in DB */
  fallbackLocale?: LocaleCode;
}

export interface WorkspaceInvitationEmailEvent extends BaseEmailEvent {
  type: "workspace_invitation";
  inviterName: string;
  workspaceName: string;
  role: WorkspaceRole;
  inviteUrl: string;
  expiresInHours?: number;
}

export interface TaskAssignedEmailEvent extends BaseEmailEvent {
  type: "task_assigned" | "task_reassigned";
  taskTitle: string;
  taskSummary?: string;
  workspaceName: string;
  assignedByName: string;
  priority?: TaskPriority;
  dueDate?: string | null;
  taskUrl: string;
}

export interface TaskApprovedEmailEvent extends BaseEmailEvent {
  type: "task_approved";
  taskTitle: string;
  workspaceName: string;
  approvedByName: string;
  taskUrl: string;
}

export interface TaskRejectedEmailEvent extends BaseEmailEvent {
  type: "task_rejected";
  taskTitle: string;
  workspaceName: string;
  reviewerName: string;
  reason?: string;
  taskUrl: string;
}

export interface TaskPendingApprovalEmailEvent extends BaseEmailEvent {
  type: "task_pending_approval";
  taskTitle: string;
  workspaceName: string;
  submittedByName: string;
  approvalsUrl: string;
}

export interface RoleChangedEmailEvent extends BaseEmailEvent {
  type: "role_changed";
  workspaceName: string;
  actorName: string;
  newRole: WorkspaceRole;
  workspaceUrl: string;
}

export interface MemberRemovedEmailEvent extends BaseEmailEvent {
  type: "member_removed";
  workspaceName: string;
  actorName: string;
}

export interface PasswordChangedEmailEvent extends BaseEmailEvent {
  type: "password_changed";
  recipientName: string;
  loginUrl: string;
}

export interface PasswordResetEmailEvent extends BaseEmailEvent {
  type: "password_reset";
  recipientName: string;
  resetUrl: string;
  expiresInMinutes?: number;
}

export type CadenceEmailEvent =
  | WorkspaceInvitationEmailEvent
  | TaskAssignedEmailEvent
  | TaskApprovedEmailEvent
  | TaskRejectedEmailEvent
  | TaskPendingApprovalEmailEvent
  | RoleChangedEmailEvent
  | MemberRemovedEmailEvent
  | PasswordChangedEmailEvent
  | PasswordResetEmailEvent;
