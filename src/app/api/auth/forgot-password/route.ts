import { NextRequest } from "next/server";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { logger } from "@/lib/logger";
import { assertRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { forgotPasswordSchema } from "@/features/auth/validations/auth.schema";

/**
 * Always responds with an identical 200 payload regardless of whether the email exists,
 * preventing user-enumeration attacks.
 */
export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    assertRateLimit({ key: `forgot:${ip}`, limit: 5, windowMs: 15 * 60 * 1000 });

    const body: unknown = await request.json();
    const { email } = forgotPasswordSchema.parse(body);

    logger.info({ emailDomain: email.split("@")[1] }, "Password reset requested");

    return apiSuccess({
      message: "If an account exists for this email, a reset link has been sent.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
