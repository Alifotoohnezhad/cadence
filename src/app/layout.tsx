import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { AppProviders } from "@/providers/app-providers";
import { getLocaleDirection, isValidLocale } from "@/i18n/request";
import type { LocaleCode } from "@/types/domain";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Cadence — Team Workspace & Project Management SaaS",
    template: "%s | Cadence",
  },
  description:
    "Multi-tenant project management platform with Drag & Drop Kanban, RBAC permissions, Manager Task Approval workflow, real-time notifications, and bilingual EN/FA RTL support.",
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
    <html lang={locale} dir={direction} suppressHydrationWarning>
      <body className={locale === "fa" ? "font-fa" : "font-sans"}>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <AppProviders>{children}</AppProviders>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
