"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronRight, Home } from "lucide-react";

interface BreadcrumbsProps {
  workspaceSlug: string;
  workspaceName: string;
}

const SEGMENT_KEYS: Record<string, string> = {
  projects: "projects",
  tasks: "myTasks",
  approvals: "approvals",
  inbox: "inbox",
  calendar: "calendar",
  analytics: "analytics",
  members: "members",
  "audit-logs": "auditLogs",
  settings: "settings",
};

export function Breadcrumbs({ workspaceSlug, workspaceName }: BreadcrumbsProps) {
  const pathname = usePathname();
  const tNav = useTranslations("nav");

  const basePath = `/app/${workspaceSlug}`;
  const relative = pathname.startsWith(basePath) ? pathname.slice(basePath.length) : "";
  const segments = relative.split("/").filter(Boolean);

  const crumbs = [
    { label: workspaceName, href: basePath },
    ...segments.map((segment, index) => {
      const href = `${basePath}/${segments.slice(0, index + 1).join("/")}`;
      const translationKey = SEGMENT_KEYS[segment];
      const label = translationKey
        ? tNav(translationKey)
        : segment.length === 24 && /^[a-f\d]+$/i.test(segment)
          ? tNav("board")
          : segment.replace(/-/g, " ");
      return { label, href };
    }),
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: crumb.label,
      item: crumb.href,
    })),
  };

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <ol className="flex items-center gap-1.5 overflow-hidden text-xs font-medium text-muted-foreground sm:text-sm">
        <li className="shrink-0">
          <Link
            href={basePath}
            aria-label={workspaceName}
            className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 transition-colors hover:bg-amethyst-600/15 hover:text-foreground"
          >
            <Home className="h-3.5 w-3.5 text-amethyst-400" />
            <span className="max-w-[140px] truncate">{workspaceName}</span>
          </Link>
        </li>
        {crumbs.slice(1).map((crumb, idx) => {
          const isLast = idx === crumbs.length - 2;
          return (
            <li key={crumb.href} className="flex min-w-0 items-center gap-1.5">
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60 rtl:rotate-180" />
              {isLast ? (
                <span aria-current="page" className="truncate font-semibold text-foreground">
                  {crumb.label}
                </span>
              ) : (
                <Link
                  href={crumb.href}
                  className="truncate rounded-md px-1.5 py-1 transition-colors hover:bg-amethyst-600/15 hover:text-foreground"
                >
                  {crumb.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
