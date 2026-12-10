import type { NextResponse } from "next/server";
import { AppError } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/connect";
import { RefreshSessionModel, UserModel } from "@/models";
import {
  ACCESS_TOKEN_COOKIE,
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_TTL_SECONDS,
  generateOpaqueToken,
  getAccessCookieOptions,
  getRefreshCookieOptions,
  sha256Hex,
  signAccessToken,
} from "@/lib/auth/tokens";

export interface IssuedTokenPair {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
  accessExpiresAt: Date;
  refreshExpiresAt: Date;
}

export function attachTokenCookies(response: NextResponse, pair: IssuedTokenPair): void {
  response.cookies.set(ACCESS_TOKEN_COOKIE, pair.accessToken, getAccessCookieOptions());
  response.cookies.set(REFRESH_TOKEN_COOKIE, pair.refreshToken, getRefreshCookieOptions());
}

export function clearTokenCookies(response: NextResponse): void {
  response.cookies.set(ACCESS_TOKEN_COOKIE, "", getAccessCookieOptions(0));
  response.cookies.set(REFRESH_TOKEN_COOKIE, "", getRefreshCookieOptions(0));
}

export async function issueTokenPairForUser(params: {
  userId: string;
  email: string;
  name: string;
  userAgent?: string;
  ipAddress?: string;
  familyId?: string;
}): Promise<IssuedTokenPair> {
  await connectToDatabase();

  const sessionId = generateOpaqueToken(18);
  const familyId = params.familyId ?? generateOpaqueToken(16);
  const refreshToken = generateOpaqueToken(32);
  const tokenHash = await sha256Hex(refreshToken);

  const refreshExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);

  await RefreshSessionModel.create({
    userId: params.userId,
    sessionId,
    familyId,
    tokenHash,
    userAgent: (params.userAgent || "Web Browser").slice(0, 300),
    ipAddress: (params.ipAddress || "unknown").slice(0, 64),
    expiresAt: refreshExpiresAt,
    lastUsedAt: new Date(),
  });

  const { token: accessToken, expiresAt: accessExpiresAt } = await signAccessToken(
    {
      userId: params.userId,
      email: params.email,
      name: params.name,
      sessionId,
    },
    ACCESS_TOKEN_TTL_SECONDS
  );

  return {
    accessToken,
    refreshToken,
    sessionId,
    accessExpiresAt,
    refreshExpiresAt,
  };
}

/**
 * Validates the HttpOnly Refresh Token, enforces rotation & reuse detection
 * (revoking the entire token family if a previously rotated token is replayed),
 * and mints a fresh Access + Refresh token pair.
 */
export async function rotateRefreshSession(params: {
  rawRefreshToken: string;
  userAgent?: string;
  ipAddress?: string;
}): Promise<IssuedTokenPair> {
  await connectToDatabase();

  const tokenHash = await sha256Hex(params.rawRefreshToken);
  const existing = await RefreshSessionModel.findOne({ tokenHash });

  if (!existing) {
    throw new AppError(
      "REFRESH_TOKEN_INVALID",
      "Your session is invalid. Please sign in again.",
      401
    );
  }

  // Reuse Detection: if a rotated/revoked refresh token is replayed, compromise is assumed -> revoke entire family!
  if (existing.revokedAt) {
    await RefreshSessionModel.updateMany(
      { familyId: existing.familyId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: "token_reuse_detected" } }
    );
    throw new AppError(
      "SESSION_REVOKED",
      "Security alert: session token reuse detected. Please sign in again.",
      401
    );
  }

  if (existing.expiresAt.getTime() <= Date.now()) {
    existing.revokedAt = new Date();
    existing.revokedReason = "expired";
    await existing.save();
    throw new AppError(
      "REFRESH_TOKEN_EXPIRED",
      "Your session has expired. Please sign in again.",
      401
    );
  }

  const user = await UserModel.findById(existing.userId).lean();
  if (!user) {
    throw new AppError("USER_NOT_FOUND", "Account no longer exists.", 401);
  }

  // Mark old token as rotated
  existing.revokedAt = new Date();
  existing.revokedReason = "rotated";
  existing.lastUsedAt = new Date();
  await existing.save();

  return issueTokenPairForUser({
    userId: user._id.toString(),
    email: user.email,
    name: user.name,
    userAgent: params.userAgent,
    ipAddress: params.ipAddress,
    familyId: existing.familyId,
  });
}

export async function isRefreshSessionActive(sessionId: string): Promise<boolean> {
  await connectToDatabase();
  const session = await RefreshSessionModel.findOne({
    sessionId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .select("_id")
    .lean();
  return Boolean(session);
}

export async function revokeSessionByRefreshToken(
  rawRefreshToken: string,
  reason = "user_logout"
): Promise<void> {
  await connectToDatabase();
  const tokenHash = await sha256Hex(rawRefreshToken);
  await RefreshSessionModel.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } }
  );
}

export async function revokeSessionById(
  userId: string,
  sessionId: string,
  reason = "user_revoked"
): Promise<boolean> {
  await connectToDatabase();
  const res = await RefreshSessionModel.updateOne(
    { userId, sessionId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } }
  );
  return res.modifiedCount > 0;
}

export async function revokeAllUserSessions(
  userId: string,
  exceptSessionId?: string,
  reason = "revoked_all"
): Promise<number> {
  await connectToDatabase();
  const res = await RefreshSessionModel.updateMany(
    {
      userId,
      revokedAt: null,
      ...(exceptSessionId ? { sessionId: { $ne: exceptSessionId } } : {}),
    },
    { $set: { revokedAt: new Date(), revokedReason: reason } }
  );
  return res.modifiedCount;
}

export async function listActiveUserSessions(userId: string) {
  await connectToDatabase();
  const sessions = await RefreshSessionModel.find({
    userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .sort({ lastUsedAt: -1 })
    .limit(20)
    .lean();

  return sessions.map((s) => ({
    sessionId: s.sessionId,
    userAgent: s.userAgent,
    ipAddress: s.ipAddress,
    createdAt: s.createdAt.toISOString(),
    lastUsedAt: s.lastUsedAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
  }));
}
