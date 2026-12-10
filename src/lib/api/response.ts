import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { logger } from "@/lib/logger";
import type { ApiErrorResponse, ApiSuccessResponse, PaginationMeta } from "@/types/domain";

export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function apiSuccess<T>(
  data: T,
  status = 200,
  meta?: PaginationMeta
): NextResponse<ApiSuccessResponse<T>> {
  return NextResponse.json(
    meta ? { success: true, data, meta } : { success: true, data },
    { status }
  );
}

export const ok = apiSuccess;

export function apiError(
  code: string,
  message: string,
  status = 400,
  details?: Record<string, string[]>
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      success: false,
      error: details ? { code, message, details } : { code, message },
    },
    { status }
  );
}

/**
 * Wraps Next.js Route Handlers with consistent Zod validation & error formatting.
 */
export async function handleApiError(error: unknown): Promise<NextResponse<ApiErrorResponse>> {
  if (error instanceof ZodError) {
    return apiError(
      "VALIDATION_ERROR",
      "Invalid request data",
      400,
      error.flatten().fieldErrors as Record<string, string[]>
    );
  }

  if (error instanceof AppError) {
    return apiError(error.code, error.message, error.statusCode);
  }

  logger.error({ err: error }, "Unhandled API error");
  return apiError("INTERNAL_SERVER_ERROR", "An unexpected server error occurred", 500);
}
