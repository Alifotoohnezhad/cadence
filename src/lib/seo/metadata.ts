import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { clientEnv } from "@/lib/env";

const APP_URL = clientEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

export type PrivateMetaKey =
  | "dashboard"
  | "projects"
  | "tasks"
  | "approvals"
  | "calendar"
  | "analytics"
  | "inbox"
  | "members"
  | "auditLogs"
  | "settings"
  | "onboarding"
  | "invite"
  | "forgotPassword";

/**
 * Generates localized metadata for private/authenticated routes with strict `noindex, nofollow`.
 * Never leaks private workspace names or task content to search engines.
 */
export async function buildPrivateMetadata(titleKey: PrivateMetaKey): Promise<Metadata> {
  const tMeta = await getTranslations("meta");
  return {
    title: tMeta(titleKey),
    robots: { index: false, follow: false },
  };
}

/**
 * Generates localized SEO metadata for public indexable routes.
 */
export async function buildPublicMetadata(params: {
  titleKey: "landingTitle" | "login" | "register" | "architectureTitle";
  descriptionKey?: "landingDescription" | "architectureDescription" | "defaultDescription";
  pathname: string;
  absoluteTitle?: boolean;
}): Promise<Metadata> {
  const [tMeta, locale] = await Promise.all([getTranslations("meta"), getLocale()]);
  const titleText = tMeta(params.titleKey);
  const descriptionText = tMeta(params.descriptionKey ?? "defaultDescription");
  const ogLocale = locale === "fa" ? "fa_IR" : "en_US";

  return {
    title: params.absoluteTitle ? { absolute: titleText } : titleText,
    description: descriptionText,
    alternates: {
      canonical: params.pathname,
    },
    openGraph: {
      type: "website",
      locale: ogLocale,
      url: `${APP_URL}${params.pathname === "/" ? "" : params.pathname}`,
      siteName: "Cadence",
      title: titleText,
      description: descriptionText,
    },
    twitter: {
      card: "summary_large_image",
      title: titleText,
      description: descriptionText,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}
