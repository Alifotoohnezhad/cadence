import bcrypt from "bcryptjs";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { revokeAllUserSessions } from "@/lib/auth/token-session.service";
import { dispatchLocalizedEmailEvent, getAppBaseUrl } from "@/lib/email/email.service";
import { connectToDatabase } from "@/lib/db/connect";
import { UserModel } from "@/models";
import { changePasswordSchema, updateProfileSchema } from "@/features/tasks/validations/task.schema";

export async function GET(request: Request) {
  try {
    const authUser = await requireAuthenticatedUser(request);
    await connectToDatabase();

    const user = await UserModel.findById(authUser.id).lean();
    if (!user) {
      throw new AppError("USER_NOT_FOUND", "User account not found.", 404);
    }

    return ok({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        image: user.image ?? null,
        emailVerified: Boolean(user.emailVerified),
        preferredLocale: user.preferredLocale,
        preferredTheme: user.preferredTheme,
        emailNotificationsEnabled: user.emailNotificationsEnabled ?? true,
        createdAt: user.createdAt?.toISOString() ?? null,
        lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
        lastActivityAt: user.lastActivityAt?.toISOString() ?? null,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const authUser = await requireAuthenticatedUser(request);
    const parsed = updateProfileSchema.parse(await request.json());
    await connectToDatabase();

    const updateSet: Record<string, unknown> = { lastActivityAt: new Date() };
    if (parsed.name !== undefined) updateSet.name = parsed.name;
    if (parsed.image !== undefined) updateSet.image = parsed.image;
    if (parsed.preferredLocale !== undefined) updateSet.preferredLocale = parsed.preferredLocale;
    if (parsed.preferredTheme !== undefined) updateSet.preferredTheme = parsed.preferredTheme;
    if (parsed.emailNotificationsEnabled !== undefined) {
      updateSet.emailNotificationsEnabled = parsed.emailNotificationsEnabled;
    }

    const updated = await UserModel.findByIdAndUpdate(
      authUser.id,
      { $set: updateSet },
      { new: true }
    ).lean();

    if (!updated) {
      throw new AppError("USER_NOT_FOUND", "User account not found.", 404);
    }

    return ok({
      user: {
        id: updated._id.toString(),
        name: updated.name,
        email: updated.email,
        image: updated.image ?? null,
        preferredLocale: updated.preferredLocale,
        preferredTheme: updated.preferredTheme,
        emailNotificationsEnabled: updated.emailNotificationsEnabled ?? true,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * Password Change Endpoint:
 * Verifies current bcrypt password, hashes the new password (12 rounds),
 * and immediately revokes all OTHER RefreshSessions for security!
 */
export async function PUT(request: Request) {
  try {
    const authUser = await requireAuthenticatedUser(request);
    const parsed = changePasswordSchema.parse(await request.json());
    await connectToDatabase();

    const user = await UserModel.findById(authUser.id).select("+passwordHash");
    if (!user) {
      throw new AppError("USER_NOT_FOUND", "User account not found.", 404);
    }

    if (user.passwordHash) {
      const valid = await bcrypt.compare(parsed.currentPassword, user.passwordHash);
      if (!valid) {
        throw new AppError("INVALID_PASSWORD", "Current password is incorrect.", 400);
      }
    }

    user.passwordHash = await bcrypt.hash(parsed.newPassword, 12);
    await user.save();

    const revokedOtherSessions = await revokeAllUserSessions(
      authUser.id,
      authUser.sessionId,
      "password_changed"
    );

    dispatchLocalizedEmailEvent({
      type: "password_changed",
      idempotencyKey: `password-changed:${user._id.toString()}:${Date.now()}`,
      recipientEmail: user.email,
      recipientUserId: user._id.toString(),
      recipientName: user.name,
      loginUrl: `${getAppBaseUrl()}/login`,
    });

    return ok({ passwordUpdated: true, revokedOtherSessions });
  } catch (error) {
    return handleApiError(error);
  }
}
