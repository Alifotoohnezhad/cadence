import { apiSuccess } from "@/lib/api/response";

export async function GET() {
  return apiSuccess({
    service: "cadence-api",
    status: "healthy",
    timestamp: new Date().toISOString(),
  });
}
