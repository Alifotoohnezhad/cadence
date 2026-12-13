# Cadence — System Architecture & Engineering Decisions

## 1. Architectural Style: Feature-Sliced Modular Monolith

Cadence is engineered as a **Modular Monolith** on **Next.js 15 (App Router)**, **React 19**, **TypeScript (Strict Mode)**, **Tailwind CSS 3.4**, **Redux Toolkit + RTK Query**, and **MongoDB (Mongoose 8)**.

Strict layer separation keeps business rules testable and independent of presentation:

- `src/app/` — **Routing, SSR Data Fetching & Delivery Layer** (`(auth)` and `(dashboard)` route groups, SSG `/architecture`, SEO metadata, and thin `/api/*` Route Handlers).
- `src/features/<domain>/` — **Domain Feature Slices** (`analytics`, `auth`, `calendar`, `dashboard`, `kanban`, `marketing`, `members`, `notifications`, `projects`, `settings`, `tasks`, `workspaces`).
- `src/models/` — **Persistence Layer** (12 typed Mongoose schemas with compound indexes, TTL indexes for tokens/sessions, and soft-delete fields).
- `src/lib/` — **Cross-Cutting Infrastructure** (`db/connect.ts` cached singleton, `permissions/rbac.ts` authorization engine, `auth/` Auth.js v5 + dual-token BFF, `export/` ExcelJS/CSV generator, `email/` Resend dispatcher, `env.ts` secret-free runtime diagnostics, `logger.ts` Pino logger).
- `src/components/ui/` — **Reusable Portal-Based Design System** implementing 4 swappable color palettes (default: **Royal Amethyst Frosted Glassmorphism**) in Dark & Light modes with iOS Safari `100dvh` & safe-area support.

---

## 2. Multi-Tenancy & Strict Tenant Isolation

Every workspace-scoped collection (`Project`, `Task`, `Comment`, `Notification`, `ActivityLog`, `Invitation`, `Membership`) stores an indexed `workspaceId`.

1. Users belong to workspaces through `Memberships` (`{ workspaceId, userId, role, customPermissions }` with a unique compound index on `(workspaceId, userId)`).
2. Every Server Component page and API Route Handler resolves membership via request-memoized `requireWorkspaceAccess(workspaceIdOrSlug, userId)` **on the server** before any read or write.
3. Cross-tenant ID manipulation is rejected server-side with `403 TENANT_ACCESS_DENIED` / `404 WORKSPACE_NOT_FOUND`.

---

## 3. Centralized 18-Permission RBAC & Manager Approval State Machine

### Single Source of Truth (`src/lib/permissions/rbac.ts`)
Cadence enforces a 5-tier role hierarchy (`owner` → `admin` → `manager` → `member` → `guest`) across **18 explicit permission actions**, resolved once on the server and shared with UI navigation (`getEffectivePermissions()`):

- **Owner:** Full control including `workspace:delete` and `audit:view_full` (Owner-only Audit Logs console & export).
- **Admin:** Workspace settings (`workspace:update`), member & non-admin role management (`member:manage`, `member:view_emails`), projects, tasks, approval queue, analytics, and reports export.
- **Manager (Supervisor):** Task creation/assignment (`task:create_and_assign`), **Manager Approval Queue** (`approvals:view_queue`, `task:approve_or_reject`), analytics (`analytics:view`), and report exports (`reports:export`, without private member emails).
- **Member (Employee):** Working on tasks (`task:work`), submitting tasks for approval (`task:submit_for_approval`), commenting, and viewing safe team directory (other teammates' emails redacted). Denied access to Manager Approval Queue, analytics, exports, workspace settings, and audit logs unless explicitly delegated via `customPermissions` (`canCreateAndAssignTasks`, `canApproveTasks`, `canCreateProjects`).
- **Guest:** Strictly read/comment-only (`comment:create`). Cannot receive elevated custom overrides and is blocked from `/members`, `/approvals`, `/analytics`, `/export`, and all task/project mutations.

### Field-Level Confidentiality
- **Approval Queue Privacy:** Non-approvers cannot query `?status=pending_approval` across the workspace (`403 APPROVAL_QUEUE_FORBIDDEN`) and only see their own submitted tasks on boards.
- **DTO Sanitization:** `sanitizeUserRefForActor()` redacts other teammates' email addresses when the caller lacks `member:view_emails`.

### Manager Approval Workflow
When `project.requireManagerApproval` is enabled:
1. **Work phase:** `backlog` / `todo` → `in_progress` → `pending_approval`.
2. **Server-locked `done` column:** `assertCanTransitionTaskStatus()` blocks regular members from moving tasks directly to `done` (`403 MANAGER_APPROVAL_REQUIRED`).
3. **Manager review:** Authorized approvers review in `/approvals` or the Task Detail Drawer:
   - **Approve:** Moves task to `done`, stamps `approvedById` & `approvedAt`, logs an immutable `ActivityLog`, and dispatches a recipient-localized email + notification.
   - **Request Changes:** Stores `changeRequestReason`, returns task to `in_progress`, logs audit history, and notifies the assignee.

---

## 4. Dual-Token HttpOnly Authentication & OAuth Security

- **Auth.js v5 (`next-auth@5.0.0-beta.32`)** handles Google OAuth (`checks: ["pkce", "state"]`), GitHub OAuth (`scope: "read:user user:email"` with private verified email resolution via `/user/emails`), Email/Password (`bcryptjs` 12 rounds), and Demo Workspace login.
- **Account Linking & Takeover Defense:** OAuth linking from Settings requires an authenticated short-lived `HttpOnly` cookie (`cadence_oauth_link_token`), enforces `emailVerified === true`, prevents duplicate provider-account linking, and blocks disconnecting the user's sole working sign-in method (`400 LAST_AUTH_METHOD`).
- **Dual-Token BFF:** Short-lived 15m Access Token + 7-day rotating SHA-256 Refresh Token (`RefreshSession` collection) stored solely in `HttpOnly` cookies; `src/middleware.ts` forwards the access token into `Authorization: Bearer` headers server-side and revokes the entire session family upon replay detection.

---

## 5. State Management & Instant Bilingual i18n

- **Server Components (SSR/SSG):** Own initial database reads, RBAC enforcement, SEO metadata, and zero-leak authorization boundaries.
- **Redux Toolkit + RTK Query (`src/store/`):** Own global interactive client state (`user` profile/avatar sync, `workspace` active context & live badge counters, `ui` sidebar/drawer/command-menu/palette) and client API mutations with optimistic updates and cache invalidation.
- **Instant Reactive Localization (`src/providers/locale-provider.tsx`):** Pre-warms the alternate locale dictionary (`messages/en.json` or `messages/fa.json`) in memory so switching EN LTR ↔ FA RTL updates 100% of visible UI text, `html[dir]`, typography (`IRANSans`), `document.title`, and `CADENCE_LOCALE` cookie atomically in **< 16ms**, while persisting `preferredLocale` to MongoDB asynchronously in the background.
