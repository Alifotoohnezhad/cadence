"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface AccordionItemProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}

export function AccordionItem({
  title,
  subtitle,
  icon,
  defaultOpen = false,
  children,
  className,
}: AccordionItemProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border/35 bg-white/55 transition-colors dark:bg-amethyst-900/45",
        className
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition-colors hover:bg-amethyst-600/10"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {icon ? <span className="shrink-0 text-amethyst-400">{icon}</span> : null}
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-foreground">{title}</p>
            {subtitle ? <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p> : null}
          </div>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180 text-amethyst-400"
          )}
        />
      </button>

      {open ? <div className="border-t border-border/25 px-4 py-4">{children}</div> : null}
    </div>
  );
}
