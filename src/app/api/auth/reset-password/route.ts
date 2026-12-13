import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { revokeAllUserSessions } from "@/lib/auth/token-session.service";
import { connectToDatabase } from "@/lib/db/connect";
import { dispatchLocalizedEmailEvent, getAppBaseUrl } from "@/lib/email/email.service";
import { assertRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { PasswordResetTokenModel, UserModel } from "@/models";

const resetPasswordBodySchema = z.object({
  token: z.string().min(32).max(128),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72)
    .regex(/[A-Z]/, "Must include an uppercase letter")
    .regex(/[a-z]/, "Must include a lowercase letter")
    .regex(/\d/, "Must include a number"),
});

/**
 * Atomically consumes a single-use hashed password reset token, updates the bcrypt
 * password hash (12 rounds), and revokes all active RefreshSessions across devices.
 */
export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    assertRateLimit({ key: `reset-password:${ip}`, limit: 10, windowMs: 15 * 60 * 1000 });

    const parsed = resetPasswordBodySchema.parse(await request.json());
    await connectToDatabase();

    const tokenHash = crypto.createHash("sha256").update(parsed.token).digest("hex");
    const now = new Date();

    const claimed = await PasswordResetTokenModel.findOneAndUpdate(
      {
        tokenHash,
        usedAt: null,
        expiresAt: { $gt: now },
      },
      { $set: { usedAt: now } },
      { new: true }
    );

    if (!claimed) {
      throw new AppError(
        "RESET_TOKEN_INVALID",
        "This password reset link is invalid or has expired.",
        400
      );
    }

    const user = await UserModel.findById(claimed.userId);
    if (!user) {
      throw new AppError("USER_NOT_FOUND", "User account not found.", 404);
    }

    user.passwordHash = await bcrypt.hash(parsed.newPassword, 12);
    user.lastActivityAt = now;
    await user.save();

    await revokeAllUserSessions(user._id.toString(), undefined, "password_reset");

    dispatchLocalizedEmailEvent({
      type: "password_changed",
      idempotencyKey: `password-reset-done:${user._id.toString()}:${now.getTime()}`,
      recipientEmail: user.email,
      recipientUserId: user._id.toString(),
      recipientName: user.name,
      loginUrl: `${getAppBaseUrl()}/login`,
    });

    return ok({ reset: true });
  } catch (error) {
    return handleApiError(error);
  }
}
