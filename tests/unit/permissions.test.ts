import { describe, expect, it } from "vitest";
import {
  assertCanTransitionTaskStatus,
  assertPermission,
  hasPermission,
} from "@/lib/permissions/rbac";

describe("Cadence RBAC & Manager Task Approval Engine", () => {
  it("grants Owner full workspace deletion and approval permissions", () => {
    const owner = { role: "owner" as const };
    expect(hasPermission(owner, "workspace:delete")).toBe(true);
    expect(hasPermission(owner, "task:approve_or_reject")).toBe(true);
  });

  it("prevents Admin from deleting the workspace while allowing member management", () => {
    const admin = { role: "admin" as const };
    expect(hasPermission(admin, "workspace:delete")).toBe(false);
    expect(hasPermission(admin, "member:manage")).toBe(true);
  });

  it("allows Manager/Lead to create, assign, and approve tasks without workspace admin powers", () => {
    const manager = { role: "manager" as const };
    expect(hasPermission(manager, "task:create_and_assign")).toBe(true);
    expect(hasPermission(manager, "task:approve_or_reject")).toBe(true);
    expect(hasPermission(manager, "member:manage")).toBe(false);
  });

  it("supports Custom Member Overrides so an employee can create/assign tasks only", () => {
    const regularMember = { role: "member" as const };
    const elevatedMember = {
      role: "member" as const,
      customPermissions: { canCreateAndAssignTasks: true },
    };

    expect(hasPermission(regularMember, "task:create_and_assign")).toBe(false);
    expect(hasPermission(elevatedMember, "task:create_and_assign")).toBe(true);
    expect(hasPermission(elevatedMember, "workspace:update")).toBe(false);
  });

  it("blocks Members from moving tasks directly to 'done' when Manager Approval is active", () => {
    const member = { role: "member" as const };

    // Submitting to pending_approval is allowed
    expect(() =>
      assertCanTransitionTaskStatus({
        actor: member,
        nextStatus: "pending_approval",
        requireManagerApproval: true,
      })
    ).not.toThrow();

    // Moving directly to done is rejected with 403 MANAGER_APPROVAL_REQUIRED
    expect(() =>
      assertCanTransitionTaskStatus({
        actor: member,
        nextStatus: "done",
        requireManagerApproval: true,
      })
    ).toThrow(/manager approval/i);
  });

  it("allows Managers and Admins to approve tasks into final 'done' status", () => {
    expect(() =>
      assertCanTransitionTaskStatus({
        actor: { role: "manager" },
        nextStatus: "done",
        requireManagerApproval: true,
      })
    ).not.toThrow();

    expect(() => assertPermission({ role: "guest" }, "task:work")).toThrow();
  });
});
