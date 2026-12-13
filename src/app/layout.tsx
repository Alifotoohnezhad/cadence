import type { Metadata, Viewport } from "next";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { AppProviders } from "@/providers/app-providers";
import { ReactiveLocaleProvider } from "@/providers/locale-provider";
import { getLocaleDirection, isValidLocale } from "@/i18n/request";
import { clientEnv } from "@/lib/env";
import type { LocaleCode } from "@/types/domain";
import "./globals.css";

const appUrl = clientEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0B0720" },
    { media: "(prefers-color-scheme: light)", color: "#F8F5FF" },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const [rawLocale, tMeta] = await Promise.all([getLocale(), getTranslations("meta")]);
  const locale: LocaleCode = isValidLocale(rawLocale) ? rawLocale : "en";
  const defaultTitle = tMeta("defaultTitle");
  const defaultDescription = tMeta("defaultDescription");

  return {
    metadataBase: new URL(appUrl),
    title: {
      default: defaultTitle,
      template: "%s | Cadence",
    },
    description: defaultDescription,
    keywords: [
      "Project Management SaaS",
      "Multi-Tenant Workspace",
      "Kanban Board",
      "RBAC",
      "Manager Approval Workflow",
      "Next.js 15",
      "MongoDB",
      "Persian RTL",
      "Jalali Calendar",
    ],
    authors: [{ name: "Ali Fotoohnezhad", url: "https://github.com/Alifotoohnezhad" }],
    creator: "Ali Fotoohnezhad",
    alternates: {
      canonical: "/",
    },
    openGraph: {
      type: "website",
      locale: locale === "fa" ? "fa_IR" : "en_US",
      url: appUrl,
      siteName: "Cadence",
      title: defaultTitle,
      description: defaultDescription,
    },
    twitter: {
      card: "summary_large_image",
      title: defaultTitle,
      description: defaultDescription,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const rawLocale = await getLocale();
  const locale: LocaleCode = isValidLocale(rawLocale) ? rawLocale : "en";
  const direction = getLocaleDirection(locale);
  const messages = await getMessages();

  return (
    <html lang={locale} dir={direction} data-palette="royal-amethyst" suppressHydrationWarning>
      <body className={locale === "fa" ? "font-fa" : "font-sans"} suppressHydrationWarning>
        <ReactiveLocaleProvider initialLocale={locale} initialMessages={messages}>
          <AppProviders>{children}</AppProviders>
        </ReactiveLocaleProvider>
      </body>
    </html>
  );
}
