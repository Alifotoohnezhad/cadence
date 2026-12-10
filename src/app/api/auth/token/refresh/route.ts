import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AppError, handleApiError } from "@/lib/api/response";
import { REFRESH_TOKEN_COOKIE } from "@/lib/auth/tokens";
import {
  attachTokenCookies,
  clearTokenCookies,
  rotateRefreshSession,
} from "@/lib/auth/token-session.service";
import { assertRateLimit, getClientIp } from "@/lib/security/rate-limit";

/**
 * Rotates the HttpOnly Refresh Token (7d) and mints a fresh HttpOnly Access Token (15m).
 * If expired, invalid, or replayed (reuse detected), clears both HttpOnly cookies
 * and returns 401 so the client forces re-authentication.
 */
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request.headers);
    assertRateLimit({ key: `token-refresh:${ip}`, limit: 30, windowMs: 15 * 60 * 1000 });

    const cookieStore = await cookies();
    const rawRefreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;

    if (!rawRefreshToken) {
      const response = NextResponse.json(
        {
          success: false,
          error: {
            code: "REFRESH_TOKEN_MISSING",
            message: "Refresh token missing. Please sign in again.",
          },
        },
        { status: 401 }
      );
      clearTokenCookies(response);
      return response;
    }

    const pair = await rotateRefreshSession({
      rawRefreshToken,
      userAgent: request.headers.get("user-agent") ?? "Web Browser",
      ipAddress: ip,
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
    if (error instanceof AppError && error.statusCode === 401) {
      const response = NextResponse.json(
        {
          success: false,
          error: { code: error.code, message: error.message },
        },
        { status: 401 }
      );
      clearTokenCookies(response);
      return response;
    }
    return handleApiError(error);
  }
}
