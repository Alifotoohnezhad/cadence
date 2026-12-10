import { logger } from "@/lib/logger";

export interface EmailSendResult {
  sent: boolean;
  provider: "resend" | "manual";
  reason?: string;
}

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

/**
 * Production Email Delivery Service.
 * - Uses Resend HTTPS API when `RESEND_API_KEY` is configured in `.env.local`.
 * - Falls back gracefully to manual link copy in local/offline environments
 *   without throwing unhandled errors or leaking credentials into logs.
 */
export async function sendTransactionalEmail(input: SendEmailInput): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "Cadence <onboarding@resend.dev>";

  if (!apiKey || apiKey.startsWith("re_your") || apiKey.length < 10) {
    logger.info({ to: input.to, subject: input.subject }, "Email skipped (RESEND_API_KEY not configured)");
    return {
      sent: false,
      provider: "manual",
      reason: "RESEND_API_KEY is not configured in .env.local — share the generated link manually.",
    };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
      }),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      logger.warn({ status: response.status, to: input.to }, "Resend email delivery failed");
      return {
        sent: false,
        provider: "resend",
        reason: text || `Email provider returned HTTP ${response.status}`,
      };
    }

    return { sent: true, provider: "resend" };
  } catch (error) {
    logger.error({ err: error, to: input.to }, "Email transport network error");
    return {
      sent: false,
      provider: "resend",
      reason: "Could not reach email service. Share the generated invite link manually.",
    };
  }
}

export async function sendWorkspaceInvitationEmail(params: {
  to: string;
  inviterName: string;
  workspaceName: string;
  role: string;
  inviteUrl: string;
}): Promise<EmailSendResult> {
  const html = `
    <div style="font-family: Inter, Tahoma, sans-serif; background:#0B0720; color:#F2E9FF; padding:32px; border-radius:16px;">
      <div style="max-width:520px; margin:0 auto; background:#140C33; border:1px solid rgba(157,113,232,0.35); border-radius:16px; padding:28px;">
        <h2 style="margin:0 0 12px; color:#F2E9FF;">You're invited to ${params.workspaceName} on Cadence</h2>
        <p style="margin:0 0 18px; color:#D1B8FF; font-size:14px; line-height:1.6;">
          <strong>${params.inviterName}</strong> invited you to join <strong>${params.workspaceName}</strong> as <strong style="text-transform:uppercase;">${params.role}</strong>.
        </p>
        <a href="${params.inviteUrl}" style="display:inline-block; background:#6A2FC8; color:#FFFFFF; text-decoration:none; padding:12px 22px; border-radius:10px; font-weight:600; font-size:14px;">
          Accept Invitation
        </a>
        <p style="margin:20px 0 0; color:#9D71E8; font-size:12px;">
          This secure link expires in 48 hours. If the button does not work, copy this URL:<br/>
          <span style="word-break:break-all; color:#D1B8FF;">${params.inviteUrl}</span>
        </p>
      </div>
    </div>
  `;

  return sendTransactionalEmail({
    to: params.to,
    subject: `${params.inviterName} invited you to ${params.workspaceName} — Cadence`,
    html,
  });
}
