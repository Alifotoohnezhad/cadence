# Cadence Authorization Matrix (5-Role RBAC + Custom Member Overrides)

All permissions are enforced **strictly on the server** in `src/lib/permissions/rbac.ts` after verifying tenant membership via `requireWorkspaceAccess()`. Client UI hiding is strictly cosmetic.

| Permission Action | Owner | Admin | Manager | Member | Guest | Custom Member Override |
|---|:---:|:---:|:---:|:---:|:---:|---|
| `workspace:delete` | ✅ | ❌ | ❌ | ❌ | ❌ | — |
| `workspace:update` | ✅ | ✅ | ❌ | ❌ | ❌ | — |
| `member:manage` (invite/role/remove) | ✅ | ✅* | ❌ | ❌ | ❌ | — |
| `audit:view` | ✅ | ✅ | ❌ | ❌ | ❌ | — |
| `project:create` | ✅ | ✅ | ❌ | ❌ | ❌ | `canCreateProjects` |
| `project:delete` | ✅ | ✅ | ❌ | ❌ | ❌ | — |
| `task:create_and_assign` | ✅ | ✅ | ✅ | ❌ | ❌ | `canCreateAndAssignTasks` |
| `task:work` (edit / drag Kanban) | ✅ | ✅ | ✅ | ✅ | ❌ | — |
| `task:submit_for_approval` | ✅ | ✅ | ✅ | ✅ | ❌ | — |
| `task:approve_or_reject` (`→ done`) | ✅ | ✅ | ✅ | ❌ | ❌ | `canApproveTasks` |
| `comment:create` | ✅ | ✅ | ✅ | ✅ | ✅ | — |

*\*Admins cannot modify or remove the Workspace Owner or another Admin.*

## Manager Task Approval Gate
When `project.requireManagerApproval === true`:
1. Regular `member` users **cannot** transition a task directly to `done` (returns `403 MANAGER_APPROVAL_REQUIRED` and rolls back Optimistic UI).
2. Members move completed work to `pending_approval`, notifying Managers/Admins/Owners.
3. Approvers review in `/app/[workspaceSlug]/approvals` and either **Approve (`→ done`)** or **Request Changes (`→ in_progress` with mandatory reason)**.
