import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { AppProviders } from "@/providers/app-providers";
import { getLocaleDirection, isValidLocale } from "@/i18n/request";
import { clientEnv } from "@/lib/env";
import type { LocaleCode } from "@/types/domain";
import "./globals.css";

const appUrl = clientEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Cadence — Multi-Tenant Project Management & Team Collaboration SaaS",
    template: "%s | Cadence",
  },
  description:
    "Multi-tenant project management SaaS built with Next.js 15, TypeScript, Tailwind CSS & MongoDB featuring Drag & Drop Kanban, 5-Role RBAC, Manager Approvals, Jalali/Gregorian Calendar, and bilingual EN/FA RTL support.",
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
    url: appUrl,
    siteName: "Cadence",
    title: "Cadence — Multi-Tenant Project Management & Team Collaboration SaaS",
    description:
      "Ship team projects faster with isolated multi-tenant workspaces, Drag & Drop Kanban, Manager Task Approvals, and bilingual EN/FA RTL support.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Cadence — Team Workspace & Project Management SaaS",
    description:
      "Multi-tenant Kanban, RBAC, Manager Approvals & real-time team analytics built with Next.js 15 & MongoDB.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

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
        <NextIntlClientProvider locale={locale} messages={messages}>
          <AppProviders>{children}</AppProviders>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
