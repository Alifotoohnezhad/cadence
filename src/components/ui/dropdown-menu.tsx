"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export interface DropdownMenuItem {
  id: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

interface DropdownMenuProps {
  trigger: ReactNode;
  items: DropdownMenuItem[];
  align?: "start" | "end";
  minWidth?: number;
}

/**
 * Portal-rendered, viewport-aware Dropdown Menu (z-[85]) with Escape & outside-click support.
 */
export function DropdownMenu({ trigger, items, align = "end", minWidth = 210 }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; openUp: boolean } | null>(null);
  const triggerWrapRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const updatePosition = useCallback(() => {
    const el = triggerWrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const isRtl = document.documentElement.dir === "rtl";
    const estimatedHeight = Math.min(300, items.length * 44 + 16);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    const alignRight = (align === "end" && !isRtl) || (align === "start" && isRtl);
    const rawLeft = alignRight ? rect.right - minWidth : rect.left;
    const left = Math.min(Math.max(8, rawLeft), Math.max(8, window.innerWidth - minWidth - 8));

    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left,
      openUp,
    });
  }, [align, items.length, minWidth]);

  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (triggerWrapRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  return (
    <>
      <div
        ref={triggerWrapRef}
        className="inline-flex"
        onClick={() => setOpen((v) => !v)}
      >
        {trigger}
      </div>

      {open && coords && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              role="menu"
              style={{
                position: "fixed",
                top: coords.top,
                left: coords.left,
                minWidth,
                transform: coords.openUp ? "translateY(-100%)" : undefined,
              }}
              className="z-[85] overflow-hidden rounded-xl border border-amethyst-300/40 bg-white/95 p-1.5 shadow-2xl backdrop-blur-xl dark:border-amethyst-400/30 dark:bg-[#140B31]/95"
            >
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={() => {
                    setOpen(false);
                    item.onSelect();
                  }}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-45",
                    item.danger
                      ? "text-red-400 hover:bg-red-500/15"
                      : "text-foreground/90 hover:bg-amethyst-600/15 hover:text-foreground"
                  )}
                >
                  {item.icon ? <span className="shrink-0">{item.icon}</span> : null}
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{item.label}</p>
                    {item.description ? (
                      <p className="truncate text-[10px] text-muted-foreground">
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                </button>
              ))}
            </div>,
            document.body
          )
        : null}
    </>
  );
}
