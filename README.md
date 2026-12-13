# Cadence — Multi-Tenant Project Management & Team Collaboration SaaS

[![Cadence CI](https://github.com/Alifotoohnezhad/cadence/actions/workflows/ci.yml/badge.svg)](https://github.com/Alifotoohnezhad/cadence/actions/workflows/ci.yml)
[![Next.js 15](https://img.shields.io/badge/Next.js-15_App_Router-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5_Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_8-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Redux Toolkit](https://img.shields.io/badge/Redux_Toolkit-RTK_Query-764ABC?logo=redux&logoColor=white)](https://redux-toolkit.js.org/)
[![Vitest](https://img.shields.io/badge/Tests-47_Unit_%2B_31_RBAC_E2E-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![Figma Design](https://img.shields.io/badge/Figma-Bilingual_UI_Kit-6A2FC8?logo=figma&logoColor=white)](https://www.figma.com/design/vMX16b880Wbk3nxJoHh1gf)
[![License: MIT](https://img.shields.io/badge/License-MIT-9D71E8.svg)](./LICENSE)

**Cadence** is a production-grade, bilingual (**English LTR & Persian RTL**) multi-tenant Project Management & Team Collaboration SaaS engineered with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, **Redux Toolkit + RTK Query**, **Auth.js v5**, and **MongoDB / Mongoose**.

> **Design System:** Complete bilingual (EN LTR / FA RTL · Dark & Light · Desktop/Tablet/Mobile) Royal Amethyst Glassmorphism UI Kit in [Figma](https://www.figma.com/design/vMX16b880Wbk3nxJoHh1gf).  
> **Architecture Reference:** Deep-dive architectural decisions, threat model, and RBAC matrix in [ARCHITECTURE.md](./ARCHITECTURE.md) and [OAUTH_AND_RBAC_PRODUCTION_FA.md](./OAUTH_AND_RBAC_PRODUCTION_FA.md).

---

## Key Engineering Highlights

### 1. Multi-Tenant Workspace Isolation & Granular 5-Role RBAC
- **Strict Tenant Boundaries:** Every domain entity (`Project`, `Task`, `Comment`, `Notification`, `ActivityLog`, `Invitation`, `Membership`) is scoped by an indexed `workspaceId` verified server-side via `requireWorkspaceAccess()`. Cross-tenant probing returns `403` / `404`.
- **18-Permission Centralized RBAC Matrix (`src/lib/permissions/rbac.ts`):** Single source of truth enforced across Server Components, API Route Handlers, MongoDB queries, Sidebar navigation, and `⌘K` Command Menu for `Owner`, `Admin`, `Manager`, `Member`, and `Guest` roles — plus per-member custom overrides (`canCreateAndAssignTasks`, `canApproveTasks`, `canCreateProjects`).
- **Field-Level Privacy Sanitization:** Teammate private emails, workspace admin settings, pending invitations, and other employees' approval notes are redacted server-side (`sanitizeUserRefForActor`, `canViewTaskItem`) before data ever leaves the API.
- **Owner-Only Audit Logs Console:** Immutable workspace activity history with filtering by actor role & entity type and Owner-only XLSX/CSV export.

### 2. Manager Task Approval Workflow & Commercial-Grade Kanban
- **Approval Gate State Machine:** When `requireManagerApproval` is enabled on a project, employees cannot move tasks directly to `Done` (`403 MANAGER_APPROVAL_REQUIRED`). They submit work to `Pending Approval`; Managers/Admins/Owners review items in the restricted **Manager Approval Queue** (`/approvals` + `/api/workspaces/[workspaceId]/approvals`) to approve or request revisions with mandatory feedback.
- **Desktop Drag & Drop (`@dnd-kit/sortable`):** Precision `MouseSensor` + `KeyboardSensor`, pointer-first collision detection, elevated `DragOverlay`, deterministic sequential position persistence via MongoDB `bulkWrite`, optimistic UI updates, and automatic rollback on failure.
- **Dedicated Mobile Kanban Controls:** Touch-friendly per-card status switcher (`SelectMenu`) on mobile viewports so users change task statuses seamlessly without touch drag hijacking vertical page scroll.
- **Flicker-Free Task Detail Drawer:** `AbortController` + monotonic request sequencing, `isDirty` unsaved-edit preservation, in-place updates, and `100dvh` iOS Safari safe-area support.

### 3. Enterprise Authentication & Session Security
- **HttpOnly Dual-Token BFF Architecture:** 15-minute HS256 Access Tokens + 7-day rotating SHA-256 Refresh Tokens stored exclusively in `HttpOnly` cookies (zero `localStorage` token exposure) with token-family reuse detection and per-device session revocation in Settings.
- **Auth.js v5 (`next-auth@5.0.0-beta.32`):** Email/Password credentials (`bcryptjs`), One-Click Demo Workspace seeder, **Google OAuth** and **GitHub OAuth** with `checks: ["pkce", "state"]`, private GitHub email resolution via `/user/emails`, verified-email account-linking guard (anti-account-takeover), and last-auth-method disconnect protection.
- **Real Single-Use Password Reset:** SHA-256 hashed 30-minute expiring tokens (`PasswordResetToken`), anti-enumeration responses, and automatic revocation of all active sessions on password change.

### 4. Instant Bilingual UX (EN LTR / FA RTL) & Responsive Mobile Engineering
- **Zero-Reload Reactive Localization (`ReactiveLocaleProvider`):** Pre-warmed client message cache updates every visible string, `html[dir]`, `html[lang]`, typography, and `document.title` atomically in **< 16ms** without blocking on server round-trips, while persisting the preference to cookie + MongoDB in the background.
- **Dual Calendar System:** Gregorian (`date-fns`) in English and Jalali/Shamsi (`date-fns-jalali`) in Persian.
- **Mobile & iOS Safari Polish:** GPU-composited slide-over mobile drawer, `100dvh` + `env(safe-area-inset-*)` portal Modals/ConfirmDialogs, strictly viewport-clamped portal `DropdownMenu` and `SelectMenu` (zero native `<select>` elements anywhere in `src/`), responsive Settings navigation, and mobile Activity Cards.

### 5. Bilingual Multi-Sheet Excel (XLSX) & CSV Exports + Localized Emails
- **Styled ExcelJS Workbooks:** Multi-sheet exports (`Tasks Overview`, `Tasks by Status`, `Team Members`, `Project Summary`, and Owner-only `Audit Logs`) with Royal Amethyst headers, zebra striping, auto-filters, frozen header rows, **RTL sheet views + Jalali dates in Persian**, and LTR + Gregorian dates in English.
- **Excel-Safe CSV:** UTF-8 with BOM (`\uFEFF`), RFC-4180 escaping, and formula-injection sanitization (`=`, `+`, `-`, `@`).
- **Recipient-Localized Transactional Emails (Resend):** Invitations, task assignments, approvals/rejections, role changes, and password resets rendered in the **recipient's** preferred language (`en` / `fa`) with delivery logging and idempotency keys.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & Language** | Next.js 15 (App Router, Turbopack), React 19, TypeScript 5 (Strict Mode) |
| **Styling & Design System** | Tailwind CSS 3.4, CSS Custom Property Theme Tokens (4 Palettes · Dark/Light), Radix Slot, CVA, Lucide Icons, `next-themes`, `sonner`, `cmdk` |
| **State & Data Sync** | Redux Toolkit (`@reduxjs/toolkit`), React Redux, RTK Query (optimistic updates + cache invalidation) |
| **Forms & Validation** | React Hook Form, Zod (shared client & server schemas) |
| **Kanban, Charts & Exports** | `@dnd-kit/core`, `@dnd-kit/sortable`, Recharts, ExcelJS |
| **i18n & Calendars** | `next-intl`, custom `ReactiveLocaleProvider`, `date-fns`, `date-fns-jalali` |
| **Backend, Auth & Database** | Next.js Route Handlers & Edge Middleware, MongoDB + Mongoose 8, Auth.js v5 (`next-auth@5.0.0-beta.32`), `bcryptjs`, Resend HTTP API, Pino |
| **Testing & CI/CD** | Vitest, React Testing Library, Playwright, ESLint, Prettier, Husky + lint-staged, GitHub Actions CI |

---

## Project Structure

```text
cadence/
├── .github/workflows/ci.yml        # CI Quality Gates (typecheck, lint, tests, build, audit)
├── messages/
│   ├── en.json                     # English (LTR) translation catalog (100% key parity)
│   └── fa.json                     # Persian (RTL) translation catalog (100% key parity)
├── scripts/
│   ├── clean-next.mjs              # Safe prebuild .next cleaner (Windows-safe)
│   ├── verify-prod-build.mjs       # Prestart routes-manifest integrity verifier
│   └── seed.mjs                    # Standalone MongoDB demo seeder
├── src/
│   ├── app/
│   │   ├── (auth)/                 # login, register, forgot-password, reset-password, onboarding, invite
│   │   ├── (dashboard)/app/        # Multi-tenant [workspaceSlug] layout + overview, projects, kanban, tasks,
│   │   │                           # approvals, inbox, calendar, analytics, members, audit-logs, settings
│   │   ├── api/                    # 26+ REST Route Handlers (auth, users, workspaces, tasks, approvals, export, health)
│   │   ├── architecture/           # Pure SSG engineering architecture showcase
│   │   ├── globals.css             # Base styles, glassmorphism surfaces & safe-area rules
│   │   ├── layout.tsx              # Root layout, viewport metadata, ReactiveLocaleProvider & AppProviders
│   │   ├── page.tsx                # SEO-optimized landing page + JSON-LD structured data
│   │   ├── robots.ts & sitemap.ts  # Dynamic SEO indexing (private /app routes strictly noindex)
│   ├── components/
│   │   ├── layout/                 # AppShell, Breadcrumbs, CommandMenu (⌘K), LanguageSwitcher, ThemeToggle
│   │   ├── shared/                 # AccessDeniedCard, WorkspaceAccessFallback, JsonLd
│   │   └── ui/                     # Portal Modal, ConfirmDialog, DropdownMenu, SelectMenu, AvatarUpload,
│   │                               # Accordion, Button, Input, Badge, GlassCard, CadenceLogo
│   ├── features/                   # Domain-driven feature modules
│   │   ├── analytics/              # Recharts velocity/distribution charts & workload dashboard
│   │   ├── auth/                   # AuthShell, Login/Register/Reset forms, OAuth buttons, auth.service.ts
│   │   ├── calendar/               # Bilingual Gregorian & Jalali calendar view
│   │   ├── dashboard/              # WorkspaceOverviewClient & reactive LiveGreeting
│   │   ├── kanban/                 # Desktop @dnd-kit/sortable Kanban + Mobile Quick Status controls
│   │   ├── marketing/              # LandingNavbar, LandingContent (4-column footer), ArchitectureContent
│   │   ├── members/                # MembersRbacPanel, AcceptInviteCard, OwnerAuditLogsView
│   │   ├── notifications/          # InboxCenter
│   │   ├── projects/               # ProjectsManager & Create Project modal
│   │   ├── settings/               # 6-section SettingsSuite (Profile, OAuth Accounts, Security/Sessions, ...)
│   │   ├── tasks/                  # Flicker-free TaskDetailDrawer, ApprovalsQueue, TasksListView, Zod schemas
│   │   └── workspaces/             # 3-step OnboardingWizard & workspace Zod schemas
│   ├── i18n/                       # next-intl cookie locale resolution & LTR/RTL helpers
│   ├── lib/
│   │   ├── api/                    # Standardized JSON response envelopes & MongoDB error mapping
│   │   ├── auth/                   # Auth.js v5 config, OAuth helpers, dual-token JWT & session services
│   │   ├── db/                     # Cached MongoDB/Mongoose singleton connection
│   │   ├── email/                  # Resend adapter, EN/FA templates, idempotent delivery dispatcher
│   │   ├── export/                 # Bilingual ExcelJS XLSX & UTF-8 BOM CSV builder
│   │   ├── http/                   # Client apiFetch wrapper with automatic silent token refresh
│   │   ├── notifications/          # Memoized centralized useNotify() toast hook
│   │   ├── permissions/            # Centralized 18-permission 5-role RBAC & DTO sanitizer (rbac.ts)
│   │   ├── security/               # Sliding-window rate limiter
│   │   ├── seo/                    # Private noindex & public localized metadata helpers
│   │   └── env.ts                  # Zod env validation & secret-free runtime diagnostics
│   ├── models/                     # 11 Mongoose models (User, Workspace, Membership, Project, Task, Comment,
│   │                               # Notification, ActivityLog, Invitation, RefreshSession, PasswordResetToken, EmailLog)
│   ├── providers/                  # ReactiveLocaleProvider & AppProviders (Redux, Theme, Sonner)
│   ├── store/                      # Redux Toolkit store, typed hooks, domain slices & RTK Query API
│   ├── styles/theme.css            # Centralized 4-palette CSS variable token sheet
│   ├── types/domain.ts             # Shared strict TypeScript domain contracts
│   └── middleware.ts               # Edge Middleware (HttpOnly cookie -> Bearer header, CSP & security headers)
└── tests/unit/                     # 8 Vitest suites (47 tests: RBAC matrix, OAuth/env, tokens, i18n, Redux, email, export)
```

---

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in `MONGODB_URI` (Local MongoDB or MongoDB Atlas), `AUTH_SECRET` (generate with `npx auth secret`), and optionally `AUTH_GOOGLE_ID/SECRET`, `AUTH_GITHUB_ID/SECRET`, and `RESEND_API_KEY`.
3. **Run local development server:**
   ```bash
   npm run dev
   ```
4. **Run production build & start:**
   ```bash
   npm run build
   npm run start
   ```
5. **Run quality checks & automated tests:**
   ```bash
   npm run typecheck
   npm run lint
   npm run test
   ```

---

## Quality Assurance & Verification Summary

- **Static Analysis:** `tsc --noEmit` (0 errors) and `next lint` (0 errors, 0 warnings).
- **Unit & Security Tests (Vitest):** 47/47 passing across 8 suites (RBAC 5-role matrix & field redaction, OAuth env diagnostics, JWT & rate-limiting security, Redux store & optimistic sync, EN/FA i18n parity, localized email templates, and real ExcelJS XLSX/CSV buffer parsing).
- **Live Production Verification:** Clean `next build` + live `next start` verified against MongoDB Atlas across 31 multi-role RBAC & negative security scenarios (Owner, Admin, Manager, Employee, Guest, Unauthenticated) plus headless browser responsive checks at `375×812` mobile & `1280×800` desktop with zero console errors.
