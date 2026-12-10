# Cadence Security Threat Model & Mitigations

| Threat (OWASP) | Mitigation Implemented in Cadence |
|---|---|
| **IDOR / BOLA (Cross-Tenant Leak)** | Every API handler calls `requireWorkspaceAccess()` and constrains all MongoDB filters with `{ workspaceId: access.workspaceId, deletedAt: null }`. Assignees and target projects are verified against the active workspace. |
| **Token Theft (XSS → localStorage)** | Access (15m) and Refresh (7d) tokens are stored strictly in `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookies. Raw tokens are never exposed to `localStorage` or client JavaScript. |
| **Stolen Refresh Token Replay** | Refresh tokens rotate on every use; only SHA-256 hashes are stored in `RefreshSession`. Reusing a previously rotated token immediately revokes the entire `familyId` and forces re-authentication. |
| **Broken Function Authorization** | Centralized `assertPermission()` & `assertCanTransitionTaskStatus()` enforced on every Route Handler. Guests are blocked from all task mutations; Members cannot bypass the Manager Approval Gate. |
| **Mass Assignment** | All request bodies are parsed through strict `Zod` schemas; only explicitly allowlisted fields are written to MongoDB. |
| **NoSQL Injection** | All IDs validated via `ObjectId.isValid` / regex; search strings escape regex metacharacters before `$regex` queries; no raw user objects passed as query operators. |
| **Concurrent Kanban Overwrites** | Tasks carry an optimistic concurrency `version` counter checked via `expectedVersion` (`409 VERSION_CONFLICT`). |
| **Brute Force & Enumeration** | Sliding-window rate limiting on registration, forgot-password, and token refresh (`429 RATE_LIMIT_EXCEEDED`); uniform `200` responses on forgot-password. |
| **CSV Formula Injection** | Analytics CSV exports escape quotes and prefix formula-leading cells (`=`, `+`, `-`, `@`) safely. |
| **Clickjacking & MIME Sniffing** | Global security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false`). |
