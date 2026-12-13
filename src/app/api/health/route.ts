import mongoose from "mongoose";
import { apiSuccess } from "@/lib/api/response";
import { getSafeRuntimeConfigStatus } from "@/lib/env";

/**
 * Safe health-check endpoint reporting service health and non-secret readiness flags.
 * Never returns API keys, credentials, or internal stack traces.
 */
export async function GET() {
  const config = getSafeRuntimeConfigStatus();
  const dbReadyState = mongoose.connection.readyState;
  const dbStatus =
    dbReadyState === 1
      ? "connected"
      : dbReadyState === 2
        ? "connecting"
        : "idle";

  return apiSuccess({
    service: "cadence-api",
    status: "healthy",
    environment: config.environment,
    database: {
      configured: config.databaseConfigured,
      state: dbStatus,
    },
    auth: {
      secretConfigured: config.authSecretConfigured,
      oauth: {
        google: config.oauth.google.status,
        github: config.oauth.github.status,
      },
    },
    email: {
      configured: config.emailConfigured,
    },
    timestamp: new Date().toISOString(),
  });
}
