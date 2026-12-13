"use client";

import { useEffect, useState } from "react";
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

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileMenuOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const navLinks = [
    { href: "#features", label: tNav("features") },
    { href: "#kanban", label: tNav("kanban") },
    { href: "#analytics", label: tNav("analytics") },
    { href: "#security", label: tNav("security") },
  ];

  return (
    <header className="sticky top-2.5 z-40 mx-auto w-full max-w-7xl px-3 sm:top-4 sm:px-6 lg:px-8">
      <nav
        aria-label="Primary Navigation"
        className="glass-elevated flex h-14 w-full items-center justify-between gap-2 px-3.5 sm:h-16 sm:gap-5 sm:px-6"
      >
        {/* Start: Brand Logo */}
        <Link href="/" className="group min-w-0 shrink-0 transition-opacity hover:opacity-90">
          <CadenceLogo size={30} />
        </Link>

        {/* Center: Desktop Navigation Links */}
        <div className="hidden items-center justify-center gap-6 lg:flex">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex h-9 items-center rounded-lg px-2 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
        </div>

        {/* End: Compact Mobile Controls + Desktop Auth Actions */}
        <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2.5">
          <LanguageSwitcher compactOnMobile />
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
            aria-label={mobileMenuOpen ? tNav("closeMenu") : tNav("openMenu")}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="h-9 w-9 shrink-0 lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>
        </div>
      </nav>

      {/* Smooth Mobile & Tablet Dropdown Panel */}
      {mobileMenuOpen ? (
        <div className="glass-elevated mt-2 animate-fade-up space-y-3 p-4 lg:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-amethyst-600/15 hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
            <Link
              href="/architecture"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-[44px] items-center rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-amethyst-600/15 hover:text-foreground"
            >
              {tNav("architecture")}
            </Link>
          </div>
          <div className="flex flex-col gap-2 border-t border-border/30 pt-3 sm:hidden">
            {isAuthenticated ? (
              <Button className="w-full" asChild onClick={() => setMobileMenuOpen(false)}>
                <Link href="/app">{tNav("overview")}</Link>
              </Button>
            ) : (
              <>
                <Button variant="glass" className="w-full" asChild onClick={() => setMobileMenuOpen(false)}>
                  <Link href="/login">{tNav("signIn")}</Link>
                </Button>
                <Button className="w-full" asChild onClick={() => setMobileMenuOpen(false)}>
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
