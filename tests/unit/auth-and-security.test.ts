import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "@/lib/api/response";
import {
  assertRateLimit,
  checkRateLimit,
  clearRateLimitBuckets,
} from "@/lib/security/rate-limit";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
} from "@/features/auth/validations/auth.schema";
import {
  createProjectSchema,
  createWorkspaceSchema,
  inviteMemberSchema,
  slugifyWorkspaceName,
} from "@/features/workspaces/validations/workspace.schema";

describe("Cadence Auth Validation Schemas", () => {
  it("accepts a strong password and normalizes email to lowercase on registration", () => {
    const parsed = registerSchema.parse({
      name: "  Alex Morgan  ",
      email: "ALEX@Cadence.App",
      password: "StrongPassword1",
      confirmPassword: "StrongPassword1",
    });

    expect(parsed.name).toBe("Alex Morgan");
    expect(parsed.email).toBe("alex@cadence.app");
  });

  it("rejects weak passwords missing uppercase or digits", () => {
    const result = registerSchema.safeParse({
      name: "Alex Morgan",
      email: "alex@cadence.app",
      password: "weakpassword",
      confirmPassword: "weakpassword",
    });

    expect(result.success).toBe(false);
  });

  it("rejects mismatched confirmPassword", () => {
    const result = registerSchema.safeParse({
      name: "Alex Morgan",
      email: "alex@cadence.app",
      password: "StrongPassword1",
      confirmPassword: "StrongPassword2",
    });

    expect(result.success).toBe(false);
  });

  it("validates login and forgot-password emails", () => {
    expect(loginSchema.safeParse({ email: "invalid-email", password: "x" }).success).toBe(false);
    expect(forgotPasswordSchema.parse({ email: "User@Example.COM" }).email).toBe(
      "user@example.com"
    );
  });
});

describe("Cadence Workspace & Onboarding Schemas", () => {
  it("slugifies English workspace names cleanly", () => {
    expect(slugifyWorkspaceName("Design Team 2.0!!")).toBe("design-team-20");
    expect(slugifyWorkspaceName("  Core   API  ")).toBe("core-api");
  });

  it("generates a valid fallback slug for non-ASCII (Persian) workspace names", () => {
    const slug = slugifyWorkspaceName("تیم طراحی کیدنس");
    expect(slug).toMatch(/^workspace-[a-z0-9]+$/);
  });

  it("rejects invalid workspace slugs and defaults project manager approval to true", () => {
    expect(createWorkspaceSchema.safeParse({ name: "Ok", slug: "Bad Slug!" }).success).toBe(false);

    const proj = createProjectSchema.parse({ name: "Web Redesign" });
    expect(proj.requireManagerApproval).toBe(true);
    expect(proj.priority).toBe("medium");

    const invite = inviteMemberSchema.parse({ email: "Sara@Team.IO" });
    expect(invite.email).toBe("sara@team.io");
    expect(invite.role).toBe("member");
  });
});

describe("Cadence Sliding-Window Rate Limiter", () => {
  beforeEach(() => {
    clearRateLimitBuckets();
  });

  it("tracks remaining requests and throws 429 AppError once limit is exceeded", () => {
    const opts = { key: "auth:test-ip", limit: 2, windowMs: 60_000 };
    const first = checkRateLimit(opts);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    const second = checkRateLimit(opts);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    expect(() => assertRateLimit(opts)).toThrow(AppError);

    try {
      assertRateLimit(opts);
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(429);
      expect((err as AppError).code).toBe("RATE_LIMIT_EXCEEDED");
    }
  });
});
