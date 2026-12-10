import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/response";
import { auth } from "@/lib/auth/config";
import { attachTokenCookies, issueTokenPairForUser } from "@/lib/auth/token-session.service";
import { getClientIp } from "@/lib/security/rate-limit";

/**
 * Mints a fresh HttpOnly Access Token (15m) + HttpOnly Refresh Token (7d)
 * for an authenticated Auth.js session (Credentials, Demo, or OAuth).
 */
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id || !session.user.email) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "UNAUTHORIZED", message: "Active login session is required." },
        },
        { status: 401 }
      );
    }

    const pair = await issueTokenPairForUser({
      userId: session.user.id,
      email: session.user.email,
      name: session.user.name ?? "Cadence User",
      userAgent: request.headers.get("user-agent") ?? "Web Browser",
      ipAddress: getClientIp(request.headers),
    });

    const response = NextResponse.json(
      {
        success: true,
        data: {
          sessionId: pair.sessionId,
          accessExpiresAt: pair.accessExpiresAt.toISOString(),
          refreshExpiresAt: pair.refreshExpiresAt.toISOString(),
        },
      },
      { status: 200 }
    );

    attachTokenCookies(response, pair);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
