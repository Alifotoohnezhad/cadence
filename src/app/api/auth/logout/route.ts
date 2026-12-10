import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/response";
import { REFRESH_TOKEN_COOKIE } from "@/lib/auth/tokens";
import {
  clearTokenCookies,
  revokeSessionByRefreshToken,
} from "@/lib/auth/token-session.service";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const rawRefreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;

    if (rawRefreshToken) {
      await revokeSessionByRefreshToken(rawRefreshToken, "user_logout");
    }

    const response = NextResponse.json(
      { success: true, data: { loggedOut: true } },
      { status: 200 }
    );
    clearTokenCookies(response);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
