import { z } from "zod";

const DEV_FALLBACK_SECRET = "dev-only-secret-change-in-production-32ch";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z
    .string()
    .min(1, "MONGODB_URI is required")
    .default("mongodb://127.0.0.1:27017/cadence"),
  AUTH_SECRET: z.string().min(16).default(DEV_FALLBACK_SECRET),
  AUTH_URL: z.string().url().optional(),
  AUTH_TRUST_HOST: z.enum(["true", "false"]).optional(),
  AUTH_GOOGLE_ID: z.string().optional(),
  AUTH_GOOGLE_SECRET: z.string().optional(),
  AUTH_GITHUB_ID: z.string().optional(),
  AUTH_GITHUB_SECRET: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().min(3).default("Cadence <onboarding@resend.dev>"),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
});

const clientEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_DEFAULT_LOCALE: z.enum(["en", "fa"]).default("en"),
});

export type OAuthConfigState = "configured" | "partial" | "unconfigured";

export interface SafeProviderConfigStatus {
  configured: boolean;
  status: OAuthConfigState;
  callbackPath: string;
}

export interface SafeRuntimeConfigStatus {
  environment: "development" | "test" | "production";
  databaseConfigured: boolean;
  authSecretConfigured: boolean;
  emailConfigured: boolean;
  oauth: {
    google: SafeProviderConfigStatus;
    github: SafeProviderConfigStatus;
  };
  warnings: string[];
}

export function isRealSecretValue(val: string | undefined): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (trimmed.length < 6) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("your_") ||
    lower.startsWith("replace") ||
    lower.includes("placeholder") ||
    trimmed === DEV_FALLBACK_SECRET
  ) {
    return false;
  }
  return true;
}

function resolvePairState(id: string | undefined, secret: string | undefined): OAuthConfigState {
  const hasId = isRealSecretValue(id);
  const hasSecret = isRealSecretValue(secret);
  if (hasId && hasSecret) return "configured";
  if (hasId || hasSecret) return "partial";
  return "unconfigured";
}

export function getServerEnv() {
  return serverEnvSchema.parse(process.env);
}

/**
 * Returns non-secret configuration diagnostics for startup logging and health checks.
 * NEVER includes secret values, API keys, or database credentials.
 */
export function getSafeRuntimeConfigStatus(
  env: Record<string, string | undefined> = process.env
): SafeRuntimeConfigStatus {
  const nodeEnv =
    env.NODE_ENV === "production" || env.NODE_ENV === "test" ? env.NODE_ENV : "development";
  const databaseConfigured = Boolean(env.MONGODB_URI && env.MONGODB_URI.trim().length > 0);
  const authSecretConfigured =
    isRealSecretValue(env.AUTH_SECRET) && (env.AUTH_SECRET?.trim().length ?? 0) >= 32;
  const emailConfigured = isRealSecretValue(env.RESEND_API_KEY);

  const googleState = resolvePairState(env.AUTH_GOOGLE_ID, env.AUTH_GOOGLE_SECRET);
  const githubState = resolvePairState(env.AUTH_GITHUB_ID, env.AUTH_GITHUB_SECRET);

  const warnings: string[] = [];

  if (nodeEnv === "production") {
    if (!authSecretConfigured) {
      warnings.push("AUTH_SECRET must be a strong 32+ character secret in production.");
    }
    if (!databaseConfigured) {
      warnings.push("MONGODB_URI is not explicitly set for production.");
    }
    if (
      env.AUTH_URL &&
      (env.AUTH_URL.startsWith("http://localhost") || env.AUTH_URL.startsWith("http://127.0.0.1")) &&
      env.AUTH_TRUST_HOST !== "true"
    ) {
      warnings.push("AUTH_URL points to localhost in production without AUTH_TRUST_HOST=true.");
    }
  }

  if (googleState === "partial") {
    warnings.push("Google OAuth is partially configured (both AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET are required).");
  }
  if (githubState === "partial") {
    warnings.push("GitHub OAuth is partially configured (both AUTH_GITHUB_ID and AUTH_GITHUB_SECRET are required).");
  }

  return {
    environment: nodeEnv,
    databaseConfigured,
    authSecretConfigured,
    emailConfigured,
    oauth: {
      google: {
        configured: googleState === "configured",
        status: googleState,
        callbackPath: "/api/auth/callback/google",
      },
      github: {
        configured: githubState === "configured",
        status: githubState,
        callbackPath: "/api/auth/callback/github",
      },
    },
    warnings,
  };
}

export const clientEnv = clientEnvSchema.parse({
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_DEFAULT_LOCALE: process.env.NEXT_PUBLIC_DEFAULT_LOCALE,
});
