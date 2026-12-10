"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Sleek top-of-screen loading progress bar (Linear / Vercel style)
 * that activates immediately on internal route clicks and completes smoothly on render.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  // Complete bar whenever route finishes changing
  useEffect(() => {
    if (!visible) return;
    setProgress(100);
    const doneTimer = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 220);
    return () => clearTimeout(doneTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams]);

  // Listen for internal link clicks to trigger instant feedback
  useEffect(() => {
    let trickleTimer: ReturnType<typeof setInterval> | null = null;

    const handleClick = (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("http") ||
        href.startsWith("mailto:") ||
        anchor.target === "_blank"
      ) {
        return;
      }
      if (href === pathname) return;

      setVisible(true);
      setProgress(24);
      if (trickleTimer) clearInterval(trickleTimer);
      trickleTimer = setInterval(() => {
        setProgress((prev) => (prev >= 86 ? prev : prev + Math.max(2, (86 - prev) * 0.18)));
      }, 180);
    };

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      if (trickleTimer) clearInterval(trickleTimer);
    };
  }, [pathname]);

  if (!visible) return null;

  return (
    <div
      role="progressbar"
      aria-label="Loading page"
      aria-valuenow={Math.round(progress)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] bg-transparent"
    >
      <div
        className="h-full bg-gradient-to-r from-amethyst-600 via-amethyst-400 to-amethyst-200 shadow-amethyst-glow transition-all duration-200 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
