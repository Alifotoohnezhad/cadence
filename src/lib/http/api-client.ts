"use client";

/**
 * Centralized Client HTTP Wrapper with Automatic HttpOnly Refresh Token Rotation.
 *
 * Flow:
 * 1. Sends request with `credentials: "include"` (HttpOnly access cookie is lifted
 *    into `Authorization: Bearer` header by `src/middleware.ts`).
 * 2. On `401 TOKEN_EXPIRED`, executes a single deduplicated `POST /api/auth/token/refresh`
 *    (mutex prevents thundering herd across concurrent requests).
 * 3. Retries the original request transparently once refreshed.
 * 4. If Refresh Token is expired or revoked, redirects immediately to `/login?reason=session_expired`.
 */

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
}

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

let inFlightRefreshPromise: Promise<boolean> | null = null;

async function refreshAccessTokenOnce(): Promise<boolean> {
  if (!inFlightRefreshPromise) {
    inFlightRefreshPromise = fetch("/api/auth/token/refresh", {
      method: "POST",
      credentials: "include",
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        inFlightRefreshPromise = null;
      });
  }
  return inFlightRefreshPromise;
}

export async function apiFetch<T>(
  input: string,
  init: RequestInit = {},
  allowRetry = true
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("X-Cadence-Client", "web");

  const response = await fetch(input, {
    ...init,
    headers,
    credentials: "include",
  });

  if (response.status === 204) {
    return undefined as T;
  }

  let payload: ApiSuccessEnvelope<T> | ApiErrorEnvelope | null = null;
  try {
    payload = (await response.json()) as ApiSuccessEnvelope<T> | ApiErrorEnvelope;
  } catch {
    payload = null;
  }

  if (response.status === 401) {
    const code = payload && !payload.success ? payload.error.code : "UNAUTHORIZED";

    if (allowRetry && code === "TOKEN_EXPIRED") {
      const refreshed = await refreshAccessTokenOnce();
      if (refreshed) {
        return apiFetch<T>(input, init, false);
      }
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
        window.location.assign("/login?reason=session_expired");
      }
      throw new ApiClientError("SESSION_EXPIRED", "Session expired. Please sign in again.", 401);
    }

    if (
      (code === "SESSION_REVOKED" || code === "REFRESH_TOKEN_EXPIRED") &&
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/login")
    ) {
      window.location.assign("/login?reason=session_expired");
    }

    throw new ApiClientError(
      code,
      payload && !payload.success ? payload.error.message : "Authentication required.",
      401
    );
  }

  if (!response.ok || !payload || !payload.success) {
    throw new ApiClientError(
      payload && !payload.success ? payload.error.code : "REQUEST_FAILED",
      payload && !payload.success ? payload.error.message : `Request failed (${response.status})`,
      response.status,
      payload && !payload.success ? payload.error.details : undefined
    );
  }

  return payload.data;
}
