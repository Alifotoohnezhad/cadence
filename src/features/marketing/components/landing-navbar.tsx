"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CadenceLogo } from "@/components/ui/cadence-logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";

interface LandingNavbarProps {
  isAuthenticated?: boolean;
}

export function LandingNavbar({ isAuthenticated = false }: LandingNavbarProps) {
  const tNav = useTranslations("nav");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: "#features", label: tNav("features") },
    { href: "#kanban", label: tNav("kanban") },
    { href: "#analytics", label: tNav("analytics") },
    { href: "#security", label: tNav("security") },
  ];

  return (
    <header className="sticky top-4 z-40 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
      <nav
        aria-label="Primary Navigation"
        className="glass-elevated flex h-16 w-full items-center justify-between gap-6 px-5 sm:px-6"
      >
        {/* Start: Brand Logo */}
        <Link href="/" className="group shrink-0 transition-opacity hover:opacity-90">
          <CadenceLogo size={34} />
        </Link>

        {/* Center: Navigation Links — Equal symmetric breathing room on both sides */}
        <div className="hidden items-center justify-center gap-7 lg:flex">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex h-9 items-center rounded-lg px-2 text-sm font-medium text-muted-foreground transition-colors duration-200 hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
        </div>

        {/* End: Utility Controls + Vertical Divider + Auth Actions */}
        <div className="flex items-center justify-end gap-2.5">
          <LanguageSwitcher />
          <ThemeToggle />

          <span
            aria-hidden="true"
            className="mx-0.5 hidden h-5 w-px bg-amethyst-400/25 sm:block"
          />

          <div className="hidden items-center gap-2.5 sm:flex">
            {isAuthenticated ? (
              <Button size="sm" className="px-4" asChild>
                <Link href="/app">{tNav("overview")}</Link>
              </Button>
            ) : (
              <>
                <Button variant="glass" size="sm" className="px-4" asChild>
                  <Link href="/login">{tNav("signIn")}</Link>
                </Button>
                <Button size="sm" className="px-4" asChild>
                  <Link href="/register">{tNav("getStarted")}</Link>
                </Button>
              </>
            )}
          </div>

          <Button
            type="button"
            variant="glass"
            size="icon"
            aria-label="Toggle Menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>
        </div>
      </nav>

      {/* Mobile & Tablet Dropdown Drawer */}
      {mobileMenuOpen ? (
        <div className="glass-elevated mt-2 animate-fade-up space-y-4 p-4 lg:hidden">
          <div className="flex flex-col gap-1.5">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-amethyst-600/15 hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
          </div>
          <div className="flex flex-col gap-2 border-t border-border/30 pt-3 sm:hidden">
            {isAuthenticated ? (
              <Button asChild onClick={() => setMobileMenuOpen(false)}>
                <Link href="/app">{tNav("overview")}</Link>
              </Button>
            ) : (
              <>
                <Button variant="glass" asChild onClick={() => setMobileMenuOpen(false)}>
                  <Link href="/login">{tNav("signIn")}</Link>
                </Button>
                <Button asChild onClick={() => setMobileMenuOpen(false)}>
                  <Link href="/register">{tNav("getStarted")}</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
