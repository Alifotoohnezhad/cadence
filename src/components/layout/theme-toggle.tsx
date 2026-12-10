"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = !mounted || resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label="Toggle dark and light theme"
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-amethyst-200/80 bg-white/85 text-foreground backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-amethyst-400/70 hover:text-amethyst-600 dark:border-amethyst-400/35 dark:bg-amethyst-800/75 dark:hover:text-amethyst-300",
        className
      )}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
