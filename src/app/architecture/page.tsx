import type { Metadata } from "next";
import { JsonLd } from "@/components/shared/json-ld";
import { ArchitectureContent } from "@/features/marketing/components/architecture-content";
import { clientEnv } from "@/lib/env";

/**
 * Pure Static Site Generation (SSG):
 * Pre-rendered at build time into static HTML for instant edge/CDN delivery.
 */
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "System Architecture & Rendering Strategy",
  description:
    "Explore Cadence's Modular Monolith architecture, Multi-Tenant MongoDB isolation, HttpOnly Dual-Token BFF security, 5-Role RBAC matrix, and SSR/SSG/CSR strategy.",
  alternates: { canonical: "/architecture" },
};

export default function ArchitecturePage() {
  const baseUrl = clientEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: "Cadence SaaS Architecture & Security Overview",
    url: `${baseUrl}/architecture`,
    author: { "@type": "Person", name: "Ali Fotoohnezhad" },
  };

  return (
    <div className="min-h-screen px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd data={jsonLd} />
      <ArchitectureContent />
    </div>
  );
}
