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
 * Portal-rendered, strictly viewport-clamped Dropdown Menu (z-[85]).
 * - Automatically flips up/down and clamps left/width within `[12px, viewportWidth - 12px]`
 *   so it NEVER overflows on mobile iOS Safari or RTL screens.
 * - Uses `pointerdown` for reliable touch outside-click dismissal.
 */
export function DropdownMenu({ trigger, items, align = "end", minWidth = 220 }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    openUp: boolean;
  } | null>(null);
  const triggerWrapRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const updatePosition = useCallback(() => {
    const el = triggerWrapRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const isRtl = document.documentElement.dir === "rtl";

    const maxAllowedWidth = Math.max(160, vw - margin * 2);
    const width = Math.min(Math.max(minWidth, rect.width), maxAllowedWidth);

    const estimatedHeight = Math.min(320, items.length * 56 + 16);
    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(340, (openUp ? spaceAbove : spaceBelow) - 8));

    const alignRight = (align === "end" && !isRtl) || (align === "start" && isRtl);
    const rawLeft = alignRight ? rect.right - width : rect.left;
    const left = Math.min(Math.max(margin, rawLeft), Math.max(margin, vw - width - margin));

    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left,
      width,
      maxHeight,
      openUp,
    });
  }, [align, items.length, minWidth]);

  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (triggerWrapRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  return (
    <>
      <div
        ref={triggerWrapRef}
        className="inline-flex max-w-full"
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
                width: coords.width,
                maxWidth: "calc(100vw - 24px)",
                maxHeight: coords.maxHeight,
                transform: coords.openUp ? "translateY(-100%)" : undefined,
              }}
              className="z-[85] box-border overflow-y-auto overflow-x-hidden rounded-xl border border-amethyst-300/40 bg-white/95 p-1.5 shadow-2xl backdrop-blur-xl dark:border-amethyst-400/30 dark:bg-[#140B31]/95"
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
                    "flex min-h-[42px] w-full items-start gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-45",
                    item.danger
                      ? "text-red-400 hover:bg-red-500/15"
                      : "text-foreground/90 hover:bg-amethyst-600/15 hover:text-foreground"
                  )}
                >
                  {item.icon ? <span className="mt-0.5 shrink-0">{item.icon}</span> : null}
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-semibold leading-snug">{item.label}</p>
                    {item.description ? (
                      <p className="mt-0.5 break-words text-[11px] leading-snug text-muted-foreground">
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
