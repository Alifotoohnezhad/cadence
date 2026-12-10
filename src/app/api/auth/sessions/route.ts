import { z } from "zod";
import { handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import {
  listActiveUserSessions,
  revokeAllUserSessions,
  revokeSessionById,
} from "@/lib/auth/token-session.service";

const revokeSchema = z.object({
  sessionId: z.string().min(6).max(120).optional(),
  revokeOthers: z.boolean().optional(),
});

export async function GET(request: Request) {
  try {
    const user = await requireAuthenticatedUser(request);
    const sessions = await listActiveUserSessions(user.id);
    return ok({
      currentSessionId: user.sessionId ?? null,
      sessions,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireAuthenticatedUser(request);
    const body = revokeSchema.parse(await request.json().catch(() => ({})));

    if (body.revokeOthers) {
      const revokedCount = await revokeAllUserSessions(user.id, user.sessionId, "user_revoked_others");
      return ok({ revokedCount });
    }

    if (body.sessionId) {
      const revoked = await revokeSessionById(user.id, body.sessionId, "user_revoked");
      return ok({ revoked });
    }

    const revokedCount = await revokeAllUserSessions(user.id, undefined, "user_revoked_all");
    return ok({ revokedCount });
  } catch (error) {
    return handleApiError(error);
  }
}
