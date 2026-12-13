import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/connect";
import { dispatchLocalizedEmailEvent, getAppBaseUrl } from "@/lib/email/email.service";
import { logger } from "@/lib/logger";
import { assertRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { PasswordResetTokenModel, UserModel } from "@/models";
import { forgotPasswordSchema } from "@/features/auth/validations/auth.schema";

const RESET_TTL_MINUTES = 30;

/**
 * Generates a single-use, 30-minute SHA-256 hashed password reset token and
 * dispatches a recipient-localized email when a matching account exists.
 * Always responds with an identical 200 payload to prevent account enumeration.
 */
export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    assertRateLimit({ key: `forgot:${ip}`, limit: 5, windowMs: 15 * 60 * 1000 });

    const body: unknown = await request.json();
    const { email } = forgotPasswordSchema.parse(body);

    await connectToDatabase();
    const user = await UserModel.findOne({ email }).select("_id name email").lean();

    if (user) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
      const expiresAt = new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000);

      // Invalidate any prior unused reset tokens for this user
      await PasswordResetTokenModel.updateMany(
        { userId: user._id, usedAt: null },
        { $set: { usedAt: new Date() } }
      );

      await PasswordResetTokenModel.create({
        userId: user._id,
        tokenHash,
        expiresAt,
      });

      const resetUrl = `${getAppBaseUrl()}/reset-password/${rawToken}`;
      dispatchLocalizedEmailEvent({
        type: "password_reset",
        idempotencyKey: `password-reset:${tokenHash.slice(0, 24)}`,
        recipientEmail: user.email,
        recipientUserId: user._id.toString(),
        recipientName: user.name,
        resetUrl,
        expiresInMinutes: RESET_TTL_MINUTES,
      });
    }

    logger.info({ emailDomain: email.split("@")[1] }, "Password reset requested");

    return apiSuccess({
      message: "If an account exists for this email, a reset link has been sent.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
