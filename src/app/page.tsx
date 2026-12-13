import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE } from "@/lib/auth/tokens";
import { clientEnv } from "@/lib/env";
import { JsonLd } from "@/components/shared/json-ld";
import { LandingContent } from "@/features/marketing/components/landing-content";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  return buildPublicMetadata({
    titleKey: "landingTitle",
    descriptionKey: "landingDescription",
    pathname: "/",
    absoluteTitle: true,
  });
}

export default async function HomePage() {
  const cookieStore = await cookies();
  const hasSessionCookie = Boolean(
    cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ||
      cookieStore.get("authjs.session-token")?.value ||
      cookieStore.get("__Secure-authjs.session-token")?.value
  );

  const appUrl = clientEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "Cadence",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: appUrl,
        description:
          "Multi-tenant project management SaaS with Drag & Drop Kanban, 5-role RBAC, Manager Task Approval workflow, and bilingual EN/FA RTL support.",
        author: {
          "@type": "Person",
          name: "Ali Fotoohnezhad",
          url: "https://github.com/Alifotoohnezhad",
        },
      },
      {
        "@type": "WebSite",
        name: "Cadence",
        url: appUrl,
        inLanguage: ["en", "fa"],
      },
    ],
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden pb-16 pt-4">
      <JsonLd data={structuredData} />
      {/* Ambient Royal Amethyst Glow Orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="animate-float-slow absolute -top-32 left-1/2 h-[540px] w-[540px] -translate-x-1/2 rounded-full bg-amethyst-600/25 blur-[160px]" />
        <div className="absolute bottom-0 left-0 h-[380px] w-[380px] rounded-full bg-amethyst-500/15 blur-[150px]" />
        <div className="absolute right-0 top-1/3 h-[360px] w-[360px] rounded-full bg-amethyst-400/15 blur-[150px]" />
      </div>

      <LandingContent
        isAuthenticated={hasSessionCookie}
        currentYear={new Date().getFullYear()}
      />
    </div>
  );
}
