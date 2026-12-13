import { describe, expect, it } from "vitest";
import { getSafeRuntimeConfigStatus, isRealSecretValue } from "@/lib/env";
import {
  getDetailedOAuthProviderStatus,
  getExpectedOAuthCallbackUrls,
} from "@/lib/auth/oauth-helpers";
import {
  assertCanTransitionTaskStatus,
  assertPermission,
  canViewApprovalReason,
  canViewTaskItem,
  getEffectivePermissions,
  hasPermission,
  sanitizeUserRefForActor,
} from "@/lib/permissions/rbac";

describe("Cadence Complete 5-Role RBAC Authorization Matrix", () => {
  const owner = { role: "owner" as const };
  const admin = { role: "admin" as const };
  const manager = { role: "manager" as const };
  const employee = { role: "member" as const };
  const guest = { role: "guest" as const };

  it("enforces Manager Approval Queue visibility strictly for Owner, Admin, Manager (and canApproveTasks)", () => {
    expect(hasPermission(owner, "approvals:view_queue")).toBe(true);
    expect(hasPermission(admin, "approvals:view_queue")).toBe(true);
    expect(hasPermission(manager, "approvals:view_queue")).toBe(true);
    expect(hasPermission(employee, "approvals:view_queue")).toBe(false);
    expect(hasPermission(guest, "approvals:view_queue")).toBe(false);

    // Custom override grants approval queue ONLY to non-guest members
    expect(
      hasPermission({ role: "member", customPermissions: { canApproveTasks: true } }, "approvals:view_queue")
    ).toBe(true);
    expect(
      hasPermission({ role: "guest", customPermissions: { canApproveTasks: true } }, "approvals:view_queue")
    ).toBe(false);
  });

  it("restricts Analytics, Export, Workspace Settings, Member Management, and Full Audit Logs", () => {
    // Analytics & Reports Export
    expect(hasPermission(owner, "analytics:view")).toBe(true);
    expect(hasPermission(admin, "analytics:view")).toBe(true);
    expect(hasPermission(manager, "analytics:view")).toBe(true);
    expect(hasPermission(employee, "analytics:view")).toBe(false);
    expect(hasPermission(guest, "analytics:view")).toBe(false);

    expect(hasPermission(manager, "reports:export")).toBe(true);
    expect(hasPermission(employee, "reports:export")).toBe(false);
    expect(hasPermission(guest, "reports:export")).toBe(false);

    // Workspace settings & member management
    expect(hasPermission(admin, "workspace:settings_view")).toBe(true);
    expect(hasPermission(manager, "workspace:settings_view")).toBe(false);
    expect(hasPermission(employee, "workspace:settings_view")).toBe(false);
    expect(hasPermission(guest, "member:view")).toBe(false);
    expect(hasPermission(employee, "member:view")).toBe(true);
    expect(hasPermission(employee, "member:view_emails")).toBe(false);
    expect(hasPermission(admin, "member:view_emails")).toBe(true);

    // Full Audit Logs strictly Owner-only
    expect(hasPermission(owner, "audit:view_full")).toBe(true);
    expect(hasPermission(admin, "audit:view_full")).toBe(false);
    expect(hasPermission(manager, "audit:view")).toBe(false);
    expect(hasPermission(employee, "audit:view")).toBe(false);
  });

  it("enforces task-level privacy so Employees never see other employees' pending approval requests", () => {
    const otherEmployeePendingTask = {
      status: "pending_approval" as const,
      assigneeIds: ["emp-2"],
      reporterId: "mgr-1",
      submittedById: "emp-2",
    };

    const ownPendingTask = {
      status: "pending_approval" as const,
      assigneeIds: ["emp-1"],
      reporterId: "mgr-1",
      submittedById: "emp-1",
    };

    // Employee CANNOT see another employee's pending approval task or its rejection reason
    expect(canViewTaskItem(employee, otherEmployeePendingTask, "emp-1")).toBe(false);
    expect(canViewApprovalReason(employee, otherEmployeePendingTask, "emp-1")).toBe(false);

    // Employee CAN see their own pending submission and its rejection feedback
    expect(canViewTaskItem(employee, ownPendingTask, "emp-1")).toBe(true);
    expect(canViewApprovalReason(employee, ownPendingTask, "emp-1")).toBe(true);

    // Guest CANNOT see ANY pending approval task
    expect(canViewTaskItem(guest, ownPendingTask, "guest-1")).toBe(false);
    expect(canViewTaskItem(guest, otherEmployeePendingTask, "guest-1")).toBe(false);

    // Manager & Admin CAN see all workspace pending approval tasks
    expect(canViewTaskItem(manager, otherEmployeePendingTask, "mgr-1")).toBe(true);
    expect(canViewTaskItem(admin, otherEmployeePendingTask, "adm-1")).toBe(true);
  });

  it("redacts teammate private emails for roles without member:view_emails while preserving self email", () => {
    const teammate = { id: "u-2", name: "Sara", email: "sara@company.com", image: null };
    const selfUser = { id: "u-1", name: "Ali", email: "ali@company.com", image: null };

    expect(sanitizeUserRefForActor(teammate, employee, "u-1").email).toBe("");
    expect(sanitizeUserRefForActor(selfUser, employee, "u-1").email).toBe("ali@company.com");
    expect(sanitizeUserRefForActor(teammate, guest, "u-1").email).toBe("");
    expect(sanitizeUserRefForActor(teammate, admin, "u-1").email).toBe("sara@company.com");
  });

  it("blocks Guest from any task mutation and blocks Employee from direct Done under Approval Gate", () => {
    expect(() => assertPermission(guest, "task:work")).toThrow();
    expect(() => assertPermission(employee, "approvals:view_queue", "APPROVAL_QUEUE_FORBIDDEN")).toThrow();
    expect(() =>
      assertCanTransitionTaskStatus({
        actor: guest,
        nextStatus: "in_progress",
        requireManagerApproval: false,
      })
    ).toThrow();
    expect(getEffectivePermissions(guest)).toEqual(["comment:create"]);
  });
});

describe("Cadence Environment Validation & OAuth Configuration Diagnostics", () => {
  it("rejects placeholders and dev fallback secrets", () => {
    expect(isRealSecretValue("")).toBe(false);
    expect(isRealSecretValue("your_google_client_id")).toBe(false);
    expect(isRealSecretValue("replace-with-a-secure-32-char-random-secret")).toBe(false);
    expect(isRealSecretValue("dev-only-secret-change-in-production-32ch")).toBe(false);
    expect(isRealSecretValue("GOCSPX-realSecretValue123456")).toBe(true);
  });

  it("detects unconfigured, partial, and fully configured OAuth providers without exposing secrets", () => {
    const partialEnv = {
      NODE_ENV: "production",
      AUTH_SECRET: "a_very_strong_production_secret_key_over_32_chars",
      MONGODB_URI: "mongodb+srv://cluster.example/cadence",
      AUTH_GOOGLE_ID: "1234567890-abc.apps.googleusercontent.com",
      AUTH_GOOGLE_SECRET: "",
      AUTH_GITHUB_ID: "Ov23liRealGithubClientId",
      AUTH_GITHUB_SECRET: "ghs_RealGithubClientSecretValue",
    };

    const status = getSafeRuntimeConfigStatus(partialEnv);
    expect(status.oauth.google.configured).toBe(false);
    expect(status.oauth.google.status).toBe("partial");
    expect(status.oauth.github.configured).toBe(true);
    expect(status.oauth.github.status).toBe("configured");
    expect(status.warnings.some((w) => w.includes("Google OAuth is partially configured"))).toBe(true);

    // Ensure no secret value is ever leaked in diagnostics or warnings
    const serialized = JSON.stringify(status);
    expect(serialized).not.toContain("ghs_RealGithubClientSecretValue");
    expect(serialized).not.toContain("a_very_strong_production_secret_key_over_32_chars");

    const detailed = getDetailedOAuthProviderStatus(partialEnv);
    expect(detailed.providers).toEqual({ google: false, github: true });
  });

  it("generates exact local and production OAuth callback URLs", () => {
    expect(getExpectedOAuthCallbackUrls("http://localhost:3000/")).toEqual({
      google: "http://localhost:3000/api/auth/callback/google",
      github: "http://localhost:3000/api/auth/callback/github",
    });
    expect(getExpectedOAuthCallbackUrls("https://cadence.example.com")).toEqual({
      google: "https://cadence.example.com/api/auth/callback/google",
      github: "https://cadence.example.com/api/auth/callback/github",
    });
  });
});
