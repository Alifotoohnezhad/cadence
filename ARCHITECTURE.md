# Cadence — System Architecture & Engineering Decisions

## 1. Architectural Style: Feature-Sliced Modular Monolith

Cadence is structured as a **Modular Monolith** built on **Next.js App Router**, **TypeScript (Strict Mode)**, **Tailwind CSS**, and **MongoDB (Mongoose)**.

Rather than scattering business rules inside React components or mixing database queries into UI files, the codebase enforces strict separation of concerns:

- `src/app/` — **Routing & Delivery Layer only** (App Router page layouts, route groups `(auth)`, `(dashboard)`, and thin `/api/*` Route Handlers).
- `src/features/<domain>/` — **Domain Feature Slices** (`auth`, `workspaces`, `rbac`, `projects`, `tasks`, `comments`, `notifications`, `analytics`, `audit-logs`). Each slice encapsulates its own `components/`, `hooks/`, `services/`, `validations/`, and `types/`.
- `src/models/` — **Persistence Layer** (Typed Mongoose schemas, compound indexes, and soft-delete fields).
- `src/lib/` — **Cross-Cutting Infrastructure** (`db/connect.ts` cached connection singleton, `permissions/rbac.ts` pure authorization engine, `api/response.ts` standardized JSON envelopes, `env.ts` Zod runtime env validation, `logger.ts` redacted Pino logger).
- `src/components/ui/` — **Design System Primitives** implementing the **Royal Amethyst + Frosted Glassmorphism** design tokens in both **Dark Mode** and **Light Mode**.

---

## 2. Multi-Tenancy & Strict Tenant Isolation

Every domain collection (`Project`, `Task`, `Comment`, `Notification`, `ActivityLog`, `Invitation`, `Membership`) carries an indexed `workspaceId`.

1. Users join workspaces through the `Memberships` collection (`{ workspaceId, userId, role, customPermissions }` with a unique compound index).
2. Every API request resolves the authenticated user's `Membership` for the target `workspaceId` **on the server** before reading or mutating any document.
3. Cross-tenant ID probing returns `403 FORBIDDEN` / `404 NOT_FOUND` — frontend UI visibility is never trusted as a security boundary.

---

## 3. Granular RBAC & Manager Task Approval Workflow

### Roles & Custom Member Overrides
Cadence implements a 5-tier role hierarchy (`owner` → `admin` → `manager` → `member` → `guest`) augmented by **per-member Custom Permission Overrides**:
- `canCreateAndAssignTasks`: Allows an employee (`member`) to define and assign tasks to teammates without granting workspace-level administrative access.
- `canApproveTasks`: Grants final task sign-off privileges.
- `canCreateProjects`: Grants project creation rights inside the workspace.

### Task Approval State Machine
When `project.requireManagerApproval` is enabled:
1. **Member work phase:** `todo` → `in_progress` → `pending_approval`.
2. **Locked `done` transition:** `assertCanTransitionTaskStatus()` blocks regular `member` accounts from transitioning a task directly to `done` (`403 MANAGER_APPROVAL_REQUIRED`).
3. **Manager review phase:** An `owner`, `admin`, or `manager` inspects subtasks and attachments in the **Approval Queue**:
   - **Approve:** Moves task to `done`, records `approvedById` & `approvedAt`, writes an immutable `ActivityLog`, and notifies the assignee.
   - **Request Changes:** Requires a mandatory review reason (`min 5 chars`), returns the task to `in_progress` with `changeRequestReason`, and notifies the assignee.

---

## 4. Bilingual Internationalization (EN LTR & FA RTL + Jalali Calendar)

- **Localization:** Powered by `next-intl` (`messages/en.json` and `messages/fa.json`) with dynamic `<html lang="..." dir="ltr|rtl">`.
- **Typography:** `Inter` for English LTR and `Vazirmatn` for Persian RTL.
- **Dual Calendar System:** `date-fns` renders Gregorian dates in English while `date-fns-jalali` renders Shamsi/Jalali dates (`آذر ۱۴۰۵`, Saturday week start) with Persian numerals (`۱۲، ۴۸، ۷۸٪`) in Persian mode.

---

## 5. State Management Rules

- **Server State:** Managed exclusively by **TanStack Query** (caching, background revalidation, and optimistic Kanban Drag & Drop rollback).
- **Client UI State:** Managed by **Zustand** (`src/stores/ui.store.ts` — sidebar collapse, mobile drawer, `⌘K` Command Menu). Server data is never duplicated into Zustand.
