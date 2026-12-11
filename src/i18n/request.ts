import { cookies } from "next/headers";
import type { AbstractIntlMessages } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { SUPPORTED_LOCALES, type LocaleCode } from "@/types/domain";

export const LOCALE_COOKIE_NAME = "CADENCE_LOCALE";

export function isValidLocale(value: string | undefined): value is LocaleCode {
  return Boolean(value && (SUPPORTED_LOCALES as readonly string[]).includes(value));
}

export function getLocaleDirection(locale: LocaleCode): "ltr" | "rtl" {
  return locale === "fa" ? "rtl" : "ltr";
}

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const rawLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  const locale: LocaleCode = isValidLocale(rawLocale) ? rawLocale : "en";

  const primaryMessages = (await import(`../../messages/${locale}.json`))
    .default as AbstractIntlMessages;

  // Fallback dictionary ensures missing keys never break UI rendering
  const fallbackMessages =
    locale === "en"
      ? primaryMessages
      : ((await import("../../messages/en.json")).default as AbstractIntlMessages);

  return {
    locale,
    messages: primaryMessages,
    getMessageFallback({ namespace, key }) {
      const ns = namespace ? (fallbackMessages[namespace] as Record<string, unknown> | undefined) : undefined;
      const val = ns && typeof ns[key] === "string" ? ns[key] : undefined;
      return val ?? `${namespace ? `${namespace}.` : ""}${key}`;
    },
  };
});
