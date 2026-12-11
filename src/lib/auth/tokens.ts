/**
 * Edge- & Node-compatible WebCrypto HS256 JWT + HttpOnly Cookie Token Engine.
 *
 * Security Model:
 * - Access Token: Short-lived (15 minutes) HS256 JWT stored in HttpOnly cookie
 *   AND forwarded as `Authorization: Bearer <token>` header by `src/middleware.ts`.
 * - Refresh Token: Long-lived (7 days) 256-bit opaque random token stored in an
 *   HttpOnly cookie scoped strictly to `/api/auth`, with only its SHA-256 hash
 *   persisted in MongoDB `RefreshSession`.
 * - Zero tokens ever touch `localStorage` or client-readable cookies.
 */

export const ACCESS_TOKEN_COOKIE = "cadence_access_token";
export const REFRESH_TOKEN_COOKIE = "cadence_refresh_token";

/** Access Token lifetime: 15 minutes (short-lived to limit blast radius) */
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

/** Refresh Token lifetime: 7 days (rotates on every use; revocable in DB) */
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface AccessTokenPayload {
  sub: string;
  email: string;
  name: string;
  sid: string;
  iss: "cadence";
  type: "access";
  iat: number;
  exp: number;
}

export type VerifyAccessTokenResult =
  | { ok: true; payload: AccessTokenPayload }
  | { ok: false; reason: "EXPIRED" | "INVALID" };

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function getSigningSecret(): string {
  return process.env.AUTH_SECRET || "dev-only-secret-change-in-production-32ch";
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    toArrayBuffer(textEncoder.encode(secret)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signAccessToken(
  claims: { userId: string; email: string; name: string; sessionId: string },
  ttlSeconds: number = ACCESS_TOKEN_TTL_SECONDS
): Promise<{ token: string; expiresAt: Date }> {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + ttlSeconds;

  const header = { alg: "HS256", typ: "JWT" } as const;
  const payload: AccessTokenPayload = {
    sub: claims.userId,
    email: claims.email,
    name: claims.name,
    sid: claims.sessionId,
    iss: "cadence",
    type: "access",
    iat: nowSec,
    exp: expSec,
  };

  const encodedHeader = bytesToBase64Url(textEncoder.encode(JSON.stringify(header)));
  const encodedPayload = bytesToBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const key = await importHmacKey(getSigningSecret());
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    toArrayBuffer(textEncoder.encode(signingInput))
  );
  const encodedSig = bytesToBase64Url(new Uint8Array(signatureBuffer));

  return {
    token: `${signingInput}.${encodedSig}`,
    expiresAt: new Date(expSec * 1000),
  };
}

export async function verifyAccessToken(token: string): Promise<VerifyAccessTokenResult> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return { ok: false, reason: "INVALID" };

    const [encodedHeader, encodedPayload, encodedSig] = parts;
    if (!encodedHeader || !encodedPayload || !encodedSig) {
      return { ok: false, reason: "INVALID" };
    }

    const header = JSON.parse(textDecoder.decode(base64UrlToBytes(encodedHeader))) as {
      alg?: string;
      typ?: string;
    };
    if (header.alg !== "HS256" || header.typ !== "JWT") {
      return { ok: false, reason: "INVALID" };
    }

    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const key = await importHmacKey(getSigningSecret());
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      toArrayBuffer(base64UrlToBytes(encodedSig)),
      toArrayBuffer(textEncoder.encode(signingInput))
    );

    if (!valid) {
      return { ok: false, reason: "INVALID" };
    }

    const payload = JSON.parse(
      textDecoder.decode(base64UrlToBytes(encodedPayload))
    ) as Partial<AccessTokenPayload>;

    if (
      payload.iss !== "cadence" ||
      payload.type !== "access" ||
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.sid !== "string" ||
      typeof payload.exp !== "number"
    ) {
      return { ok: false, reason: "INVALID" };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.exp <= nowSec) {
      return { ok: false, reason: "EXPIRED" };
    }

    return { ok: true, payload: payload as AccessTokenPayload };
  } catch {
    return { ok: false, reason: "INVALID" };
  }
}

export function generateOpaqueToken(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export async function sha256Hex(raw: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", toArrayBuffer(textEncoder.encode(raw)));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function extractBearerToken(authorizationHeader: string | null): string | null {
  if (!authorizationHeader) return null;
  const match = authorizationHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

export function shouldUseSecureCookies(): boolean {
  if (process.env.NODE_ENV !== "production") return false;
  const appUrl = (process.env.AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "").trim();
  if (appUrl.startsWith("http://localhost") || appUrl.startsWith("http://127.0.0.1")) {
    return false;
  }
  return true;
}

export function getAccessCookieOptions(maxAge = ACCESS_TOKEN_TTL_SECONDS) {
  return {
    httpOnly: true,
    secure: shouldUseSecureCookies(),
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export function getRefreshCookieOptions(maxAge = REFRESH_TOKEN_TTL_SECONDS) {
  return {
    httpOnly: true,
    secure: shouldUseSecureCookies(),
    sameSite: "lax" as const,
    path: "/api/auth",
    maxAge,
  };
}
