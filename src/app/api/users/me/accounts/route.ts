import { z } from "zod";
import { NextResponse } from "next/server";
import { handleApiError, ok } from "@/lib/api/response";
import { OAUTH_LINK_COOKIE } from "@/lib/auth/config";
import { getOAuthProviderStatus } from "@/lib/auth/oauth-helpers";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { shouldUseSecureCookies, signAccessToken } from "@/lib/auth/tokens";
import { connectToDatabase } from "@/lib/db/connect";
import { disconnectOAuthProvider } from "@/features/auth/services/auth.service";
import { UserModel } from "@/models";

const providerBodySchema = z.object({
  provider: z.enum(["google", "github"]),
});

/**
 * GET /api/users/me/accounts
 * Returns the authenticated user's connected OAuth accounts, whether they have a password,
 * and whether Google/GitHub providers are configured on the server.
 */
export async function GET(request: Request) {
  try {
    const authUser = await requireAuthenticatedUser(request);
    await connectToDatabase();

    const user = await UserModel.findById(authUser.id)
      .select("+passwordHash connectedAccounts emailVerified lastLoginAt lastActivityAt createdAt")
      .lean();

    return ok({
      hasPassword: Boolean(user?.passwordHash),
      emailVerified: Boolean(user?.emailVerified),
      createdAt: user?.createdAt?.toISOString() ?? null,
      lastLoginAt: user?.lastLoginAt?.toISOString() ?? null,
      lastActivityAt: user?.lastActivityAt?.toISOString() ?? null,
      connectedAccounts: (user?.connectedAccounts ?? []).map((a) => ({
        provider: a.provider,
        email: a.email,
        connectedAt: a.connectedAt?.toISOString() ?? null,
      })),
      availableProviders: getOAuthProviderStatus(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * POST /api/users/me/accounts
 * Issues a short-lived (5 min) signed HttpOnly cookie authorizing Auth.js to link
 * the next OAuth callback explicitly to the currently authenticated user.
 */
export async function POST(request: Request) {
  try {
    const authUser = await requireAuthenticatedUser(request);
    const { provider } = providerBodySchema.parse(await request.json());

    const status = getOAuthProviderStatus();
    if (!status[provider]) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "OAUTH_NOT_CONFIGURED",
            message: `${provider} OAuth is not configured on the server.`,
          },
        },
        { status: 503 }
      );
    }

    const { token } = await signAccessToken(
      {
        userId: authUser.id,
        email: authUser.email,
        name: authUser.name,
        sessionId: authUser.sessionId ?? "oauth-link",
      },
      300 // 5 minutes
    );

    const response = ok({ ready: true, provider });
    response.cookies.set(OAUTH_LINK_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: shouldUseSecureCookies(),
      path: "/",
      maxAge: 300,
    });
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * DELETE /api/users/me/accounts
 * Safely disconnects Google or GitHub from the user's account if another valid auth method exists.
 */
export async function DELETE(request: Request) {
  try {
    const authUser = await requireAuthenticatedUser(request);
    const { provider } = providerBodySchema.parse(await request.json());

    await disconnectOAuthProvider(authUser.id, provider);
    return ok({ disconnected: true, provider });
  } catch (error) {
    return handleApiError(error);
  }
}
