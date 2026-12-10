import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  extractBearerToken,
  verifyAccessToken,
} from "@/lib/auth/tokens";

const PROTECTED_API_PREFIXES = ["/api/workspaces", "/api/users", "/api/invitations"];

function applySecurityHeaders(response: NextResponse, requestId: string): NextResponse {
  response.headers.set("X-Request-Id", requestId);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return response;
}

/**
 * Edge BFF (Backend-For-Frontend) Security Middleware:
 * 1. Reads the HttpOnly `cadence_access_token` cookie on the server edge and injects
 *    `Authorization: Bearer <token>` into every forwarded API request header so
 *    browser JavaScript never touches or stores raw JWTs in `localStorage`.
 * 2. Verifies token expiration (`exp`) before protected API routes execute and
 *    returns `401 TOKEN_EXPIRED` immediately so clients trigger HttpOnly Refresh rotation.
 * 3. Attaches OWASP security headers and a unique `X-Request-Id` trace header.
 */
export async function middleware(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") || crypto.randomUUID();
  const pathname = request.nextUrl.pathname;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);

  if (pathname.startsWith("/api/")) {
    let bearerToken = extractBearerToken(request.headers.get("authorization"));

    // BFF Header Injection: lift HttpOnly access cookie into Authorization header server-side
    if (!bearerToken) {
      const cookieToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
      if (cookieToken) {
        bearerToken = cookieToken;
        requestHeaders.set("authorization", `Bearer ${cookieToken}`);
      }
    }

    const isProtectedApi = PROTECTED_API_PREFIXES.some((prefix) => pathname.startsWith(prefix));

    if (isProtectedApi && bearerToken) {
      const verified = await verifyAccessToken(bearerToken);
      if (!verified.ok) {
        const errorCode = verified.reason === "EXPIRED" ? "TOKEN_EXPIRED" : "TOKEN_INVALID";
        const message =
          verified.reason === "EXPIRED"
            ? "Access token expired. Refresh required."
            : "Invalid access token.";

        const denied = NextResponse.json(
          {
            success: false,
            error: {
              code: errorCode,
              message,
              requestId,
            },
          },
          { status: 401 }
        );
        denied.headers.set("X-Token-Status", verified.reason.toLowerCase());
        return applySecurityHeaders(denied, requestId);
      }
    }
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  return applySecurityHeaders(response, requestId);
}

export const config = {
  matcher: ["/api/:path*", "/app/:path*", "/onboarding", "/invite/:path*"],
};
