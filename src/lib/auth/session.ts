import { cache } from "react";
import mongoose from "mongoose";
import { cookies } from "next/headers";
import { AppError } from "@/lib/api/response";
import { auth } from "@/lib/auth/config";
import {
  ACCESS_TOKEN_COOKIE,
  extractBearerToken,
  verifyAccessToken,
} from "@/lib/auth/tokens";
import { isRefreshSessionActive } from "@/lib/auth/token-session.service";
import { connectToDatabase } from "@/lib/db/connect";
import { MembershipModel } from "@/models/Membership.model";
import { WorkspaceModel } from "@/models/Workspace.model";
import type { CustomRolePermissions, WorkspaceRole } from "@/types/domain";

/**
 * Request-memoized Auth.js session reader so nested layouts and child pages
 * share a single JWE decryption pass per request.
 */
export const getCachedSession = cache(async () => auth());

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  image?: string | null;
  sessionId?: string;
}

export interface WorkspaceAccessContext {
  workspaceId: string;
  workspaceSlug: string;
  workspaceName: string;
  role: WorkspaceRole;
  customPermissions: CustomRolePermissions;
}

/**
 * Verifies the authenticated user on the server:
 * 1. Checks `Authorization: Bearer <accessToken>` header (forwarded by `middleware.ts`
 *    from HttpOnly cookie or passed by API clients) and enforces JWT signature, `exp`,
 *    and active non-revoked RefreshSession in MongoDB.
 * 2. Checks HttpOnly `cadence_access_token` cookie when `request` is omitted (Server Components).
 * 3. Falls back to Auth.js v5 session (e.g., immediately after OAuth callback).
 */
export async function requireAuthenticatedUser(request?: Request): Promise<AuthenticatedUser> {
  let rawBearer: string | null = null;

  if (request) {
    rawBearer = extractBearerToken(request.headers.get("authorization"));
  }

  if (!rawBearer) {
    try {
      const cookieStore = await cookies();
      rawBearer = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ?? null;
    } catch {
      rawBearer = null;
    }
  }

  if (rawBearer) {
    const verification = await verifyAccessToken(rawBearer);
    if (!verification.ok) {
      if (verification.reason === "EXPIRED") {
        throw new AppError(
          "TOKEN_EXPIRED",
          "Access token has expired. Refresh required.",
          401
        );
      }
      throw new AppError("TOKEN_INVALID", "Invalid access token.", 401);
    }

    const sessionStillActive = await isRefreshSessionActive(verification.payload.sid);
    if (!sessionStillActive) {
      throw new AppError(
        "SESSION_REVOKED",
        "Your session was revoked or expired. Please sign in again.",
        401
      );
    }

    return {
      id: verification.payload.sub,
      email: verification.payload.email,
      name: verification.payload.name,
      sessionId: verification.payload.sid,
    };
  }

  const session = await auth();
  if (!session?.user?.id || !session.user.email) {
    throw new AppError("UNAUTHORIZED", "Authentication is required to access this resource.", 401);
  }
  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name ?? "Cadence User",
    image: session.user.image,
  };
}

/**
 * Enforces strict Multi-Tenant Isolation by verifying that `userId` holds an active
 * Membership in the target workspace (lookup by ObjectId or slug).
 * Memoized per-request with React `cache()` so nested layouts and pages share a single DB lookup.
 */
export const requireWorkspaceAccess = cache(async function requireWorkspaceAccess(
  workspaceIdOrSlug: string,
  userId: string
): Promise<WorkspaceAccessContext> {
  await connectToDatabase();

  const isObjectId = mongoose.Types.ObjectId.isValid(workspaceIdOrSlug);
  const workspace = await WorkspaceModel.findOne({
    ...(isObjectId ? { _id: workspaceIdOrSlug } : { slug: workspaceIdOrSlug.toLowerCase() }),
    deletedAt: null,
  })
    .select("_id name slug")
    .lean();

  if (!workspace) {
    throw new AppError("WORKSPACE_NOT_FOUND", "Workspace does not exist.", 404);
  }

  const membership = await MembershipModel.findOne({
    workspaceId: workspace._id,
    userId,
  })
    .select("role customPermissions")
    .lean();

  if (!membership) {
    throw new AppError(
      "TENANT_ACCESS_DENIED",
      "You do not have access to this workspace.",
      403
    );
  }

  return {
    workspaceId: workspace._id.toString(),
    workspaceSlug: workspace.slug,
    workspaceName: workspace.name,
    role: membership.role,
    customPermissions: membership.customPermissions ?? {},
  };
});
