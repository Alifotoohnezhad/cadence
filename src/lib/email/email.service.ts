import { connectToDatabase } from "@/lib/db/connect";
import { clientEnv } from "@/lib/env";
import { sendViaResendProvider } from "@/lib/email/email.provider";
import { renderLocalizedEmail } from "@/lib/email/email.templates";
import type { CadenceEmailEvent, EmailSendResult } from "@/lib/email/email.types";
import { logger } from "@/lib/logger";
import { EmailLogModel } from "@/models/EmailLog.model";
import { UserModel } from "@/models/User.model";
import type { LocaleCode, WorkspaceRole } from "@/types/domain";

const MANDATORY_SECURITY_EVENTS = new Set([
  "workspace_invitation",
  "password_changed",
  "password_reset",
]);

export function getAppBaseUrl(): string {
  return (process.env.AUTH_URL ?? clientEnv.NEXT_PUBLIC_APP_URL).replace(/\/$/, "");
}

/**
 * Resolves the RECIPIENT's preferred language and email opt-in preference from MongoDB.
 * Never uses the actor's UI language.
 */
async function resolveRecipientPreferences(params: {
  recipientUserId?: string;
  recipientEmail: string;
  fallbackLocale?: LocaleCode;
}): Promise<{
  locale: LocaleCode;
  userId: string | null;
  emailNotificationsEnabled: boolean;
}> {
  try {
    await connectToDatabase();
    const user = params.recipientUserId
      ? await UserModel.findById(params.recipientUserId)
          .select("_id preferredLocale emailNotificationsEnabled")
          .lean()
      : await UserModel.findOne({ email: params.recipientEmail.trim().toLowerCase() })
          .select("_id preferredLocale emailNotificationsEnabled")
          .lean();

    if (user) {
      return {
        locale: user.preferredLocale === "fa" ? "fa" : "en",
        userId: user._id.toString(),
        emailNotificationsEnabled: user.emailNotificationsEnabled ?? true,
      };
    }
  } catch (error) {
    logger.warn({ err: error }, "Could not resolve recipient locale; using fallback");
  }

  return {
    locale: params.fallbackLocale ?? "en",
    userId: params.recipientUserId ?? null,
    emailNotificationsEnabled: true,
  };
}

/**
 * Sends a transactional email event strictly in the recipient's preferred language,
 * enforcing idempotency, user preferences, retries, and MongoDB delivery logging.
 */
export async function sendLocalizedEmailEvent(event: CadenceEmailEvent): Promise<EmailSendResult> {
  const recipientEmail = event.recipientEmail.trim().toLowerCase();

  const prefs = await resolveRecipientPreferences({
    recipientUserId: event.recipientUserId,
    recipientEmail,
    fallbackLocale: event.fallbackLocale,
  });

  // Deduplication / idempotency guard
  try {
    await connectToDatabase();
    const existing = await EmailLogModel.findOne({ idempotencyKey: event.idempotencyKey })
      .select("_id status provider providerMessageId locale attempts")
      .lean();
    if (existing) {
      return {
        sent: existing.status === "sent",
        status: "duplicate",
        provider: existing.provider,
        locale: existing.locale,
        providerMessageId: existing.providerMessageId ?? undefined,
        attempts: existing.attempts,
      };
    }
  } catch (error) {
    logger.warn({ err: error }, "Email idempotency check warning");
  }

  // Respect recipient's notification preference for non-security workflow emails
  if (!MANDATORY_SECURITY_EVENTS.has(event.type) && !prefs.emailNotificationsEnabled) {
    await EmailLogModel.create({
      idempotencyKey: event.idempotencyKey,
      recipientEmail,
      recipientUserId: prefs.userId,
      locale: prefs.locale,
      eventType: event.type,
      status: "skipped",
      provider: "none",
      attempts: 0,
      errorMessage: "Skipped by recipient email preference.",
    }).catch(() => null);

    return {
      sent: false,
      status: "skipped",
      provider: "none",
      locale: prefs.locale,
      attempts: 0,
      reason: "Skipped by recipient email preference.",
    };
  }

  const rendered = renderLocalizedEmail(event, prefs.locale);
  const delivery = await sendViaResendProvider({
    to: recipientEmail,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    idempotencyKey: event.idempotencyKey,
  });

  const logStatus = delivery.sent
    ? "sent"
    : delivery.provider === "none"
      ? "skipped"
      : "failed";

  await EmailLogModel.create({
    idempotencyKey: event.idempotencyKey,
    recipientEmail,
    recipientUserId: prefs.userId,
    locale: prefs.locale,
    eventType: event.type,
    status: logStatus,
    provider: delivery.provider,
    providerMessageId: delivery.providerMessageId ?? null,
    attempts: delivery.attempts,
    errorMessage: delivery.reason ? delivery.reason.slice(0, 480) : null,
    sentAt: delivery.sent ? new Date() : null,
  }).catch((err) => {
    logger.warn({ err, key: event.idempotencyKey }, "Failed to persist EmailLog entry");
  });

  return {
    sent: delivery.sent,
    status: logStatus,
    provider: delivery.provider,
    locale: prefs.locale,
    providerMessageId: delivery.providerMessageId,
    attempts: delivery.attempts,
    reason: delivery.reason,
  };
}

/**
 * Non-blocking background email dispatcher to call AFTER a DB write succeeds.
 * Guarantees UI mutations are not delayed by external email API latency while
 * still persisting every delivery outcome and failure in `EmailLogModel`.
 */
export function dispatchLocalizedEmailEvent(event: CadenceEmailEvent): void {
  void sendLocalizedEmailEvent(event).catch((error) => {
    logger.error({ err: error, type: event.type }, "Background email dispatch failed");
  });
}

/**
 * Backwards-compatible wrapper for workspace invitation emails.
 */
export async function sendWorkspaceInvitationEmail(params: {
  invitationId?: string;
  to: string;
  inviterName: string;
  workspaceName: string;
  role: WorkspaceRole;
  inviteUrl: string;
  fallbackLocale?: LocaleCode;
}): Promise<EmailSendResult> {
  return sendLocalizedEmailEvent({
    type: "workspace_invitation",
    idempotencyKey: params.invitationId
      ? `invite:${params.invitationId}`
      : `invite:${params.to.toLowerCase()}:${params.inviteUrl}`,
    recipientEmail: params.to,
    inviterName: params.inviterName,
    workspaceName: params.workspaceName,
    role: params.role,
    inviteUrl: params.inviteUrl,
    expiresInHours: 48,
    fallbackLocale: params.fallbackLocale,
  });
}
