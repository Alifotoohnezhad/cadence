import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Cpu, Database, Layers, Lock, ShieldCheck, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CadenceLogo } from "@/components/ui/cadence-logo";
import { GlassCard } from "@/components/ui/glass-card";
import { JsonLd } from "@/components/shared/json-ld";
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

  const pillars = [
    {
      icon: Zap,
      title: "Hybrid Rendering (SSG + SSR + CSR)",
      body: "Static pages (/architecture, /robots.txt, /sitemap.xml, /llms.txt) compile via SSG at build time. Authenticated multi-tenant dashboards execute via SSR with React per-request cache() deduplication. Interactive Drag & Drop Kanban boards run optimized CSR with Optimistic UI & automatic rollback.",
    },
    {
      icon: Lock,
      title: "HttpOnly Dual-Token BFF Security",
      body: "15-minute HS256 Access Tokens and 7-day rotating SHA-256 Refresh Tokens live strictly in HttpOnly cookies (zero localStorage). Next.js Edge Middleware lifts the access cookie into Authorization: Bearer headers server-side and enforces expiration + token-family reuse revocation.",
    },
    {
      icon: ShieldCheck,
      title: "5-Role RBAC + Custom Overrides + Manager Gate",
      body: "Server-enforced Owner, Admin, Manager, Member, and Guest policies with per-member overrides (canCreateAndAssignTasks, canApproveTasks, canCreateProjects) plus an Owner-only immutable Audit Logs console.",
    },
    {
      icon: Database,
      title: "Multi-Tenant MongoDB Isolation",
      body: "Every workspace entity carries an indexed workspaceId. All queries execute through requireWorkspaceAccess() with compound indexes, optimistic concurrency versions on tasks, and allowlisted Zod validation.",
    },
  ];

  return (
    <div className="min-h-screen px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd data={jsonLd} />
      <div className="mx-auto max-w-5xl space-y-10">
        <header className="flex items-center justify-between">
          <Link href="/">
            <CadenceLogo size={34} />
          </Link>
          <Button variant="glass" size="sm" asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              <span>Back to Home</span>
            </Link>
          </Button>
        </header>

        <section className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge variant="amethyst">
              <Cpu className="h-3.5 w-3.5" />
              <span>Static Site Generation (SSG)</span>
            </Badge>
            <Badge variant="info">
              <Layers className="h-3.5 w-3.5" />
              <span>Modular Monolith · Next.js 15</span>
            </Badge>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Cadence Engineering Architecture
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Engineered as a production-grade Multi-Tenant Project Management SaaS combining strict
            server-side authorization, zero-leak tenant boundaries, and bilingual EN LTR / FA RTL UX.
          </p>
        </section>

        <section className="grid gap-5 sm:grid-cols-2">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <GlassCard key={item.title} elevated className="space-y-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amethyst-600/20 text-amethyst-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-bold text-foreground">{item.title}</h2>
                <p className="text-xs leading-relaxed text-muted-foreground">{item.body}</p>
              </GlassCard>
            );
          })}
        </section>
      </div>
    </div>
  );
}
