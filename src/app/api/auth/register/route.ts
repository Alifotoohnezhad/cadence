import { NextRequest } from "next/server";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { assertRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { registerApiSchema } from "@/features/auth/validations/auth.schema";
import { registerUserWithEmail } from "@/features/auth/services/auth.service";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    assertRateLimit({ key: `register:${ip}`, limit: 10, windowMs: 15 * 60 * 1000 });

    const body: unknown = await request.json();
    const parsed = registerApiSchema.parse(body);
    const user = await registerUserWithEmail(parsed);

    return apiSuccess({ user }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
