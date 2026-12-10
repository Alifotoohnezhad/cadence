# ADR-001: Modular Monolith, Multi-Tenant Isolation & BFF HttpOnly Token Architecture

## Status
Accepted

## Context
Cadence is a multi-tenant Project Management SaaS serving multiple isolated organizations (`Workspace`) with strict role-based access control, Kanban workflows, and real-time analytics. Premature microservices would add operational latency and distributed transaction complexity without clear scaling benefits for v1.

## Decisions
1. **Feature-Oriented Modular Monolith (Next.js App Router):**
   - `src/app/` handles routing, metadata, and layout composition.
   - `src/features/*` encapsulates domain UI, Zod validation schemas, and feature services.
   - `src/lib/` houses cross-cutting auth, RBAC policies, rate limiting, logging, and HTTP client primitives.
   - `src/models/` defines Mongoose schemas with compound multi-tenant indexes.

2. **Strict Multi-Tenant Scoping (`workspaceId`):**
   - Every workspace resource (`Project`, `Task`, `Comment`, `Notification`, `ActivityLog`, `Invitation`) carries a required indexed `workspaceId`.
   - Every API route resolves membership via `requireWorkspaceAccess(workspaceId, user.id)` and filters all MongoDB queries by `{ workspaceId: access.workspaceId, deletedAt: null }`, preventing IDOR/BOLA across tenants.

3. **BFF HttpOnly Dual-Token Engine + Per-Request `Authorization: Bearer` Header:**
   - Short-lived **Access Token** (`15m`, HS256 JWT) stored in an `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookie.
   - Long-lived **Refresh Token** (`7d`, 256-bit opaque random token, SHA-256 hashed in MongoDB `RefreshSession`) stored in an `HttpOnly` cookie strictly scoped to `/api/auth`.
   - `src/middleware.ts` lifts the `HttpOnly` access cookie into the `Authorization: Bearer <token>` header server-side on every `/api/*` request, rejects expired tokens immediately with `401 TOKEN_EXPIRED`, and triggers automatic single-flight rotation via `POST /api/auth/token/refresh`.
   - Replaying a previously rotated refresh token triggers **token family revocation** and forces immediate re-login.

## Consequences
- Zero tokens ever touch `localStorage` or JavaScript-readable cookies (XSS-resilient).
- All protected APIs validate `Authorization: Bearer` headers, session revocation in MongoDB, and tenant membership on every call.
- Clean migration path to Redis rate limiting or dedicated workers when horizontal scaling requires it.
