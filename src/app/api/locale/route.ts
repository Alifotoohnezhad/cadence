import { NextRequest } from "next/server";
import { z } from "zod";
import { LOCALE_COOKIE_NAME } from "@/i18n/request";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { SUPPORTED_LOCALES } from "@/types/domain";

const localeSchema = z.object({
  locale: z.enum(SUPPORTED_LOCALES),
});

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const { locale } = localeSchema.parse(body);

    const response = apiSuccess({ locale });
    response.cookies.set(LOCALE_COOKIE_NAME, locale, {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
    });

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
