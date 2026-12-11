import { logger } from "@/lib/logger";

export interface ProviderSendInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}

export interface ProviderSendOutput {
  sent: boolean;
  provider: "resend" | "none";
  providerMessageId?: string;
  attempts: number;
  reason?: string;
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_RETRIES = 2;

function isPlaceholderKey(key: string): boolean {
  const lower = key.toLowerCase();
  return (
    key.length < 10 ||
    lower.startsWith("re_your") ||
    lower.startsWith("re_replace") ||
    lower.includes("placeholder")
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Server-only Resend HTTPS email transport adapter.
 * - Reads `RESEND_API_KEY` and `EMAIL_FROM` strictly from server `process.env`.
 * - Never exposes or logs credentials.
 * - Validates recipient email address and retries transient 429/5xx failures with backoff.
 */
export async function sendViaResendProvider(input: ProviderSendInput): Promise<ProviderSendOutput> {
  const recipient = input.to.trim().toLowerCase();
  if (!SIMPLE_EMAIL_REGEX.test(recipient)) {
    return {
      sent: false,
      provider: "none",
      attempts: 0,
      reason: "Invalid recipient email address.",
    };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const from = process.env.EMAIL_FROM?.trim() || "Cadence <onboarding@resend.dev>";

  if (!apiKey || isPlaceholderKey(apiKey)) {
    logger.info({ to: recipient }, "Email skipped: server email provider is not configured");
    return {
      sent: false,
      provider: "none",
      attempts: 0,
      reason: "Email provider is not configured.",
    };
  }

  let attempts = 0;
  let lastError = "Unknown provider error";

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    attempts = attempt + 1;
    try {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      };
      if (input.idempotencyKey) {
        headers["Idempotency-Key"] = input.idempotencyKey.slice(0, 250);
      }

      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers,
        body: JSON.stringify({
          from,
          to: [recipient],
          subject: input.subject,
          html: input.html,
          text: input.text,
        }),
      });

      if (response.ok) {
        const data = (await response.json().catch(() => ({}))) as { id?: string };
        return {
          sent: true,
          provider: "resend",
          providerMessageId: data.id,
          attempts,
        };
      }

      const responseText = await response.text().catch(() => "");
      lastError = responseText
        ? `Provider HTTP ${response.status}: ${responseText.slice(0, 200)}`
        : `Provider HTTP ${response.status}`;

      // Retry only transient rate-limit (429) or server errors (5xx)
      if ((response.status === 429 || response.status >= 500) && attempt < MAX_RETRIES) {
        await sleep(250 * (attempt + 1));
        continue;
      }

      logger.warn({ status: response.status, to: recipient, attempts }, "Resend delivery rejected");
      return {
        sent: false,
        provider: "resend",
        attempts,
        reason: lastError,
      };
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Network error";
      if (attempt < MAX_RETRIES) {
        await sleep(300 * (attempt + 1));
        continue;
      }
      logger.error({ err: error, to: recipient, attempts }, "Resend transport network failure");
    }
  }

  return {
    sent: false,
    provider: "resend",
    attempts,
    reason: lastError,
  };
}
