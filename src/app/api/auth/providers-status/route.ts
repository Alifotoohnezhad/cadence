import { ok } from "@/lib/api/response";
import { getDetailedOAuthProviderStatus } from "@/lib/auth/oauth-helpers";

/**
 * Public, secret-free endpoint returning which OAuth providers are configured on the server
 * plus safe configuration status (`configured` | `partial` | `unconfigured`).
 */
export async function GET() {
  const detailed = getDetailedOAuthProviderStatus();
  return ok({
    providers: detailed.providers,
    details: detailed.details,
  });
}
