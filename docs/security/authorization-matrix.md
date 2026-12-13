# Cadence Authorization Matrix (18-Permission 5-Role RBAC + Custom Overrides)

All permissions are defined in a single centralized registry (`src/lib/permissions/rbac.ts`) and enforced **strictly on the server** across Server Components, API Route Handlers, and MongoDB queries after verifying workspace membership via `requireWorkspaceAccess()`. Client-side navigation filtering is purely cosmetic.

| Permission Action | Owner | Admin | Manager | Member | Guest | Custom Member Override |
|---|:---:|:---:|:---:|:---:|:---:|---|
| `workspace:delete` | ✅ | ❌ | ❌ | ❌ | ❌ | — |
| `workspace:update` | ✅ | ✅ | ❌ | ❌ | ❌ | — |
| `workspace:settings_view` | ✅ | ✅ | ❌ | ❌ | ❌ | — |
| `member:view` | ✅ | ✅ | ✅ | ✅ | ❌ | — |
| `member:view_emails` | ✅ | ✅ | ❌ | ❌ | ❌ | — |
| `member:manage` (invite/role/remove) | ✅ | ✅\* | ❌ | ❌ | ❌ | — |
| `project:create` | ✅ | ✅ | ❌ | ❌ | ❌ | `canCreateProjects` |
| `project:delete` | ✅ | ✅ | ❌ | ❌ | ❌ | — |
| `task:create_and_assign` | ✅ | ✅ | ✅ | ❌ | ❌ | `canCreateAndAssignTasks` |
| `task:work` (edit / drag Kanban) | ✅ | ✅ | ✅ | ✅ | ❌ | — |
| `task:submit_for_approval` | ✅ | ✅ | ✅ | ✅ | ❌ | — |
| `task:approve_or_reject` (`→ done`) | ✅ | ✅ | ✅ | ❌ | ❌ | `canApproveTasks` |
| `approvals:view_queue` | ✅ | ✅ | ✅ | ❌ | ❌ | `canApproveTasks` |
| `analytics:view` | ✅ | ✅ | ✅ | ❌ | ❌ | — |
| `reports:export` | ✅ | ✅ | ✅\*\* | ❌ | ❌ | — |
| `comment:create` | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| `audit:view` | ✅ | ✅ | ❌ | ❌ | ❌ | — |
| `audit:view_full` (Owner Audit Console & Export) | ✅ | ❌ | ❌ | ❌ | ❌ | — |

*\*Admins cannot modify or remove the Workspace Owner or another Admin.*  
*\*\*Managers can export project/task analytics reports, but teammate private emails are redacted unless the caller holds `member:view_emails`.*  
*Defense-in-depth: `guest` users can **never** receive elevated permissions even if `customPermissions` flags are set in the database.*

## Field-Level Confidentiality & DTO Sanitization
- **Private Teammate Emails:** `sanitizeUserRefForActor()` omits other members' email addresses when the caller lacks `member:view_emails`.
- **Approval Queue Privacy:** Non-approvers (`member`, `guest`) receive `403 APPROVAL_QUEUE_FORBIDDEN` on `/api/workspaces/[workspaceId]/approvals` and `/tasks?status=pending_approval`, and only see their own submitted items on project boards.
- **Owner-Only Audit Console:** `/app/[workspaceSlug]/audit-logs` and `/api/workspaces/[workspaceId]/audit-logs` strictly enforce `audit:view_full` (`owner` only).

## Manager Task Approval Gate
When `project.requireManagerApproval === true`:
1. Regular `member` users **cannot** transition a task directly to `done` (server returns `403 MANAGER_APPROVAL_REQUIRED` and client rolls back Optimistic UI).
2. Members move completed work to `pending_approval`, notifying Managers/Admins/Owners via in-app notifications and localized Resend emails.
3. Authorized approvers review items in `/app/[workspaceSlug]/approvals` or the Task Detail Drawer and either **Approve (`→ done`)** or **Request Changes (`→ in_progress` with mandatory feedback reason)**.
