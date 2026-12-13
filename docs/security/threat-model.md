# Cadence Security Threat Model & Mitigations

| Threat (OWASP / SaaS) | Mitigation Implemented in Cadence |
|---|---|
| **IDOR / BOLA (Cross-Tenant Leak)** | Every API handler calls `requireWorkspaceAccess()` and constrains all MongoDB filters with `{ workspaceId: access.workspaceId, deletedAt: null }`. Assignees, target projects, and invitations are verified against the active workspace. |
| **Token Theft (XSS → localStorage)** | Access (15m HS256) and Refresh (7d opaque) tokens are stored strictly in `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookies. Zero raw tokens ever touch `localStorage` or client JavaScript. |
| **Stolen Refresh Token Replay** | Refresh tokens rotate on every use; only SHA-256 hashes are stored in `RefreshSession`. Reusing a previously rotated token immediately revokes the entire `familyId` and forces re-authentication. |
| **OAuth Account Takeover & CSRF** | Auth.js v5 (`next-auth@5.0.0-beta.32`) enforces `checks: ["pkce", "state"]` for Google & GitHub OAuth. Account linking requires an authenticated `HttpOnly` link token, verified provider email (`emailVerified === true`), duplicate-link checks, and prevents disconnecting the user's sole authentication method (`400 LAST_AUTH_METHOD`). |
| **Password Reset Abuse & Enumeration** | Single-use 30-minute `PasswordResetToken` values are stored as SHA-256 hashes with TTL expiry; forgot-password returns uniform `200` responses; password changes revoke all active `RefreshSession` records. |
| **Broken Function & Field Authorization** | Centralized 18-permission RBAC (`assertPermission()`, `assertCanTransitionTaskStatus()`, `sanitizeUserRefForActor()`) enforced server-side on every Route Handler and Server Component. Manager Approval Queue, private emails, analytics, exports, and Owner audit logs are strictly isolated. |
| **Mass Assignment** | All request bodies are parsed through strict `Zod` schemas; only explicitly allowlisted fields are written to MongoDB. |
| **NoSQL Injection** | All IDs validated via `ObjectId.isValid` / regex; search strings escape regex metacharacters before `$regex` queries; no raw user objects passed as query operators. |
| **Concurrent Kanban Overwrites** | Tasks carry an optimistic concurrency `version` counter checked via `expectedVersion` (`409 VERSION_CONFLICT`). |
| **Brute Force & DoS** | Sliding-window rate limiting on login, registration, forgot-password, and token refresh (`429 RATE_LIMIT_EXCEEDED`). |
| **CSV / Excel Formula Injection** | Analytics CSV & ExcelJS exports escape quotes, include UTF-8 BOM, and neutralize formula-leading cells (`=`, `+`, `-`, `@`). |
| **Clickjacking & MIME Sniffing** | Global security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false`). |
