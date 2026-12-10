import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/api/response";
import {
  extractBearerToken,
  generateOpaqueToken,
  sha256Hex,
  signAccessToken,
  verifyAccessToken,
} from "@/lib/auth/tokens";
import { assertCanTransitionTaskStatus, assertPermission } from "@/lib/permissions/rbac";
import {
  approvalDecisionSchema,
  changePasswordSchema,
  createTaskSchema,
} from "@/features/tasks/validations/task.schema";

describe("HttpOnly Access & Refresh Token Security Engine", () => {
  it("signs and verifies a valid HS256 access token carrying user and session claims", async () => {
    const { token, expiresAt } = await signAccessToken(
      {
        userId: "507f1f77bcf86cd799439011",
        email: "alex@cadence.app",
        name: "Alex Morgan",
        sessionId: "sess_abc123",
      },
      900
    );

    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());

    const verified = await verifyAccessToken(token);
    expect(verified.ok).toBe(true);
    if (verified.ok) {
      expect(verified.payload.sub).toBe("507f1f77bcf86cd799439011");
      expect(verified.payload.sid).toBe("sess_abc123");
      expect(verified.payload.type).toBe("access");
    }
  });

  it("rejects an expired access token with reason EXPIRED", async () => {
    const { token } = await signAccessToken(
      {
        userId: "507f1f77bcf86cd799439011",
        email: "alex@cadence.app",
        name: "Alex Morgan",
        sessionId: "sess_expired",
      },
      -5
    );

    const verified = await verifyAccessToken(token);
    expect(verified.ok).toBe(false);
    if (!verified.ok) {
      expect(verified.reason).toBe("EXPIRED");
    }
  });

  it("rejects a tampered JWT payload with reason INVALID", async () => {
    const { token } = await signAccessToken({
      userId: "507f1f77bcf86cd799439011",
      email: "member@cadence.app",
      name: "Member",
      sessionId: "sess_tamper",
    });

    const parts = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ sub: "attacker_id", email: "evil@x.com", sid: "sess_tamper", iss: "cadence", type: "access", exp: 9999999999 })
    ).toString("base64url");
    const tampered = `${parts[0]}.${tamperedPayload}.${parts[2]}`;

    const verified = await verifyAccessToken(tampered);
    expect(verified.ok).toBe(false);
    if (!verified.ok) {
      expect(verified.reason).toBe("INVALID");
    }
  });

  it("extracts Bearer tokens and hashes opaque refresh tokens deterministically", async () => {
    expect(extractBearerToken("Bearer my.jwt.token")).toBe("my.jwt.token");
    expect(extractBearerToken("Basic abc")).toBeNull();
    expect(extractBearerToken(null)).toBeNull();

    const raw = generateOpaqueToken(32);
    expect(raw.length).toBeGreaterThanOrEqual(40);
    const hash1 = await sha256Hex(raw);
    const hash2 = await sha256Hex(raw);
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64);
  });
});

describe("Negative Authorization & Domain Validation Tests", () => {
  it("blocks Guest role from creating tasks, moving Kanban cards, or deleting workspaces", () => {
    expect(() => assertPermission({ role: "guest" }, "task:work")).toThrow(AppError);
    expect(() => assertPermission({ role: "guest" }, "project:create")).toThrow(AppError);
    expect(() =>
      assertCanTransitionTaskStatus({
        actor: { role: "guest" },
        nextStatus: "in_progress",
        requireManagerApproval: true,
      })
    ).toThrow(AppError);
  });

  it("blocks Member from bypassing Manager Approval Gate directly to Done", () => {
    expect(() =>
      assertCanTransitionTaskStatus({
        actor: { role: "member" },
        nextStatus: "done",
        requireManagerApproval: true,
      })
    ).toThrow(/manager approval/i);
  });

  it("requires a clear reason when a manager selects request_changes", () => {
    expect(approvalDecisionSchema.safeParse({ decision: "approve" }).success).toBe(true);
    expect(approvalDecisionSchema.safeParse({ decision: "request_changes", reason: "" }).success).toBe(
      false
    );
    expect(
      approvalDecisionSchema.safeParse({
        decision: "request_changes",
        reason: "Add mobile unit tests",
      }).success
    ).toBe(true);
  });

  it("rejects malformed Mongo ObjectIds and weak passwords", () => {
    expect(
      createTaskSchema.safeParse({
        projectId: "not-an-object-id",
        title: "Valid task title",
      }).success
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPassword1",
        newPassword: "weak",
      }).success
    ).toBe(false);
  });
});
