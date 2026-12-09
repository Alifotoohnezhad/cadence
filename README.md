# Cadence — Multi-Tenant Team Workspace & Project Management SaaS

[![Cadence CI](https://github.com/Alifotoohnezhad/cadence/actions/workflows/ci.yml/badge.svg)](https://github.com/Alifotoohnezhad/cadence/actions/workflows/ci.yml)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5_Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_8-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Vitest](https://img.shields.io/badge/Tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![Figma Design](https://img.shields.io/badge/Figma-Design_System-6A2FC8?logo=figma&logoColor=white)](https://www.figma.com/design/vMX16b880Wbk3nxJoHh1gf)
[![License: MIT](https://img.shields.io/badge/License-MIT-9D71E8.svg)](./LICENSE)

A production-minded, bilingual (**English LTR & Persian RTL**) multi-tenant project management and team collaboration platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **MongoDB**.

> **Design System:** Full bilingual (EN/FA · Dark/Light · Desktop/Tablet/Mobile) Royal Amethyst Glassmorphism UI Kit available in [Figma](https://www.figma.com/design/vMX16b880Wbk3nxJoHh1gf).
> **Architecture Docs:** See [ARCHITECTURE.md](./ARCHITECTURE.md) for Multi-Tenancy, RBAC + Custom Member Overrides, and Manager Approval state machine details.

---

## Key Engineering Highlights

- **Multi-Tenant Workspace Architecture:** Isolated team workspaces with instant workspace switching, expiring single-use email invitations, and compound MongoDB indexes.
- **Granular 5-Role RBAC + Custom Overrides:** Server-enforced `Owner`, `Admin`, `Manager / Lead`, `Member`, and `Guest` roles plus per-member capability overrides (e.g., task-creation-only delegation).
- **Manager Task Approval Workflow:** Employees submit completed tasks to `Pending Approval`; the `Done` column is server-locked until a Manager approves or requests changes with feedback.
- **Interactive Kanban Board:** Fluid Drag & Drop powered by `@dnd-kit` with optimistic updates and automatic rollback on failure.
- **Analytics & Team Workload:** Sprint completion curves (`Recharts`), status/priority breakdowns, and per-member active capacity tracking.
- **Bilingual & Dual-Calendar Ready:** Instant English (`LTR` · Gregorian) and Persian (`RTL` · Jalali/Shamsi via `date-fns-jalali`) localization with **Royal Amethyst Frosted Glassmorphism** in Dark & Light modes.
- **Global Command Menu (`⌘K`):** Fast keyboard navigation powered by `cmdk`.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & Language** | Next.js 15 (App Router), React 19, TypeScript 5 (Strict Mode) |
| **Styling & UI** | Tailwind CSS, Radix UI Primitives, CVA, Lucide Icons, `next-themes`, `sonner`, `cmdk` |
| **State, Data & Forms** | TanStack Query v5, Zustand v5, React Hook Form, Zod, `@dnd-kit`, Recharts |
| **Localization & Dates** | `next-intl`, `date-fns`, `date-fns-jalali` |
| **Backend & Database** | Next.js Route Handlers, MongoDB + Mongoose 8, Auth.js v5 (Google, GitHub & Credentials), Socket.IO, Pino |
| **Testing & Quality** | Vitest, React Testing Library, Playwright, ESLint, Prettier, Husky, GitHub Actions CI |

---

## Project Structure

```text
src/
├── app/                  # Next.js App Router (thin routing & API handlers)
│   ├── api/              # Standardized REST endpoints (/api/health, /api/auth, ...)
│   ├── globals.css       # Royal Amethyst Light/Dark tokens & Glassmorphism utilities
│   ├── layout.tsx        # Root layout with i18n, dir="ltr|rtl", and providers
│   └── page.tsx          # Architectural entry view
├── components/
│   ├── ui/               # Design system primitives (Button, GlassCard, Badge, ...)
│   ├── layout/           # App shell (Sidebar, Header, CommandMenu, LanguageSwitcher)
│   └── shared/           # EmptyState, SkeletonCard, ConfirmDialog
├── features/             # Domain-driven feature modules
│   ├── auth/
│   ├── workspaces/
│   ├── rbac/             # Roles, permissions & custom member overrides
│   ├── projects/
│   ├── tasks/            # Task CRUD, Kanban & Manager Approval workflow
│   └── comments/         # Comments, @mentions, notifications, analytics & audit logs
├── i18n/                 # next-intl request config & LTR/RTL helpers
├── lib/                  # MongoDB singleton, RBAC engine, API envelopes, Zod env, Pino logger
├── models/               # Typed Mongoose schemas (User, Workspace, Membership, Project, Task, ...)
├── providers/            # Theme, React Query & Toast providers
├── stores/               # Zustand client UI state
└── types/                # Shared TypeScript domain contracts
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed architectural decisions, security rules, and data modeling.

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
3. **Run development server:**
   ```bash
   npm run dev
   ```
4. **Verify types, linting, and unit tests:**
   ```bash
   npm run typecheck
   npm run lint
   npm run test
   ```
