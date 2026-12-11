import { afterEach, describe, expect, it } from "vitest";
import { sendViaResendProvider } from "@/lib/email/email.provider";
import { renderLocalizedEmail } from "@/lib/email/email.templates";
import type { CadenceEmailEvent } from "@/lib/email/email.types";

describe("Recipient-Localized Transactional Email System", () => {
  const originalKey = process.env.RESEND_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.RESEND_API_KEY;
    } else {
      process.env.RESEND_API_KEY = originalKey;
    }
  });

  it("renders native Persian RTL and English LTR emails independently of actor language", () => {
    const event: CadenceEmailEvent = {
      type: "task_assigned",
      idempotencyKey: "test:task-assigned:1",
      recipientEmail: "employee@cadence.app",
      taskTitle: "Design Auth Flow",
      taskSummary: "Prepare final UI screens",
      workspaceName: "Design Team",
      assignedByName: "Manager Ali",
      priority: "high",
      dueDate: "2026-12-20",
      taskUrl: "https://cadence.app/app/design-team/projects/123",
    };

    const en = renderLocalizedEmail(event, "en");
    const fa = renderLocalizedEmail(event, "fa");

    expect(en.html).toContain('lang="en" dir="ltr"');
    expect(en.subject).toContain("New task assigned");
    expect(en.html).toContain("Open Task");

    expect(fa.html).toContain('lang="fa" dir="rtl"');
    expect(fa.subject).toContain("تسک جدید به شما محول شد");
    expect(fa.html).toContain("مشاهده تسک");
  });

  it("safely HTML-escapes user-controlled task titles and rejection reasons against XSS", () => {
    const event: CadenceEmailEvent = {
      type: "task_rejected",
      idempotencyKey: "test:xss:1",
      recipientEmail: "dev@cadence.app",
      taskTitle: '<script>alert("xss")</script>',
      workspaceName: "Core",
      reviewerName: "Lead",
      reason: '<img src=x onerror=alert(1)>',
      taskUrl: "https://cadence.app/app/core/projects/1",
    };

    const rendered = renderLocalizedEmail(event, "en");
    expect(rendered.html).not.toContain("<script>");
    expect(rendered.html).not.toContain("<img src=x");
    expect(rendered.html).toContain("&lt;script&gt;");
    expect(rendered.html).toContain("&lt;img src=x");
  });

  it("renders all supported Cadence email events in both EN and FA", () => {
    const events: CadenceEmailEvent[] = [
      {
        type: "workspace_invitation",
        idempotencyKey: "k1",
        recipientEmail: "a@example.com",
        inviterName: "Alex",
        workspaceName: "Studio",
        role: "manager",
        inviteUrl: "https://cadence.app/invite/abc",
      },
      {
        type: "task_reassigned",
        idempotencyKey: "k2",
        recipientEmail: "a@example.com",
        taskTitle: "API Audit",
        workspaceName: "Studio",
        assignedByName: "Alex",
        taskUrl: "https://cadence.app/app/studio/projects/1",
      },
      {
        type: "task_approved",
        idempotencyKey: "k3",
        recipientEmail: "a@example.com",
        taskTitle: "API Audit",
        workspaceName: "Studio",
        approvedByName: "Alex",
        taskUrl: "https://cadence.app/app/studio/projects/1",
      },
      {
        type: "task_pending_approval",
        idempotencyKey: "k4",
        recipientEmail: "a@example.com",
        taskTitle: "API Audit",
        workspaceName: "Studio",
        submittedByName: "Sara",
        approvalsUrl: "https://cadence.app/app/studio/approvals",
      },
      {
        type: "role_changed",
        idempotencyKey: "k5",
        recipientEmail: "a@example.com",
        workspaceName: "Studio",
        actorName: "Alex",
        newRole: "admin",
        workspaceUrl: "https://cadence.app/app/studio",
      },
      {
        type: "member_removed",
        idempotencyKey: "k6",
        recipientEmail: "a@example.com",
        workspaceName: "Studio",
        actorName: "Alex",
      },
      {
        type: "password_changed",
        idempotencyKey: "k7",
        recipientEmail: "a@example.com",
        recipientName: "Sara",
        loginUrl: "https://cadence.app/login",
      },
    ];

    for (const ev of events) {
      const en = renderLocalizedEmail(ev, "en");
      const fa = renderLocalizedEmail(ev, "fa");
      expect(en.subject.length).toBeGreaterThan(5);
      expect(fa.subject.length).toBeGreaterThan(5);
      expect(en.html).toContain('dir="ltr"');
      expect(fa.html).toContain('dir="rtl"');
    }
  });

  it("rejects malformed recipient email addresses without throwing", async () => {
    const result = await sendViaResendProvider({
      to: "not-an-email",
      subject: "Test",
      html: "<p>Hi</p>",
      text: "Hi",
    });
    expect(result.sent).toBe(false);
    expect(result.provider).toBe("none");
    expect(result.attempts).toBe(0);
  });

  it("skips gracefully when RESEND_API_KEY is missing or a placeholder", async () => {
    process.env.RESEND_API_KEY = "re_replace_with_your_resend_api_key";
    const result = await sendViaResendProvider({
      to: "user@example.com",
      subject: "Test",
      html: "<p>Hi</p>",
      text: "Hi",
    });
    expect(result.sent).toBe(false);
    expect(result.provider).toBe("none");
    expect(result.attempts).toBe(0);
  });
});
