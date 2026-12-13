import { getSafeRuntimeConfigStatus, type OAuthConfigState } from "@/lib/env";
import { logger } from "@/lib/logger";

export interface OAuthProviderStatus {
  google: boolean;
  github: boolean;
}

export interface DetailedOAuthProviderStatus {
  providers: OAuthProviderStatus;
  details: {
    google: { configured: boolean; status: OAuthConfigState; callbackPath: string };
    github: { configured: boolean; status: OAuthConfigState; callbackPath: string };
  };
}

export function getOAuthProviderStatus(
  env: Record<string, string | undefined> = process.env
): OAuthProviderStatus {
  const safe = getSafeRuntimeConfigStatus(env);
  return {
    google: safe.oauth.google.configured,
    github: safe.oauth.github.configured,
  };
}

export function getDetailedOAuthProviderStatus(
  env: Record<string, string | undefined> = process.env
): DetailedOAuthProviderStatus {
  const safe = getSafeRuntimeConfigStatus(env);
  return {
    providers: {
      google: safe.oauth.google.configured,
      github: safe.oauth.github.configured,
    },
    details: {
      google: safe.oauth.google,
      github: safe.oauth.github,
    },
  };
}

export function getExpectedOAuthCallbackUrls(origin: string): {
  google: string;
  github: string;
} {
  const normalized = origin.replace(/\/+$/, "");
  return {
    google: `${normalized}/api/auth/callback/google`,
    github: `${normalized}/api/auth/callback/github`,
  };
}

export interface ResolvedGitHubEmail {
  email: string;
  verified: boolean;
}

/**
 * Fetches the authenticated GitHub user's emails when their primary email is set to private.
 * Requires `user:email` OAuth scope. Prioritizes primary+verified, then any verified email.
 */
export async function fetchGitHubPrimaryVerifiedEmail(
  accessToken: string
): Promise<ResolvedGitHubEmail | null> {
  try {
    const res = await fetch("https://api.github.com/user/emails", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Cadence-SaaS",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      logger.warn({ status: res.status }, "GitHub /user/emails request failed");
      return null;
    }

    const emails = (await res.json()) as Array<{
      email?: string;
      primary?: boolean;
      verified?: boolean;
    }>;

    if (!Array.isArray(emails) || emails.length === 0) return null;

    const primaryVerified = emails.find((e) => e.primary && e.verified && e.email);
    if (primaryVerified?.email) {
      return { email: primaryVerified.email.toLowerCase().trim(), verified: true };
    }

    const anyVerified = emails.find((e) => e.verified && e.email);
    if (anyVerified?.email) {
      return { email: anyVerified.email.toLowerCase().trim(), verified: true };
    }

    return null;
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch GitHub user emails");
    return null;
  }
}
