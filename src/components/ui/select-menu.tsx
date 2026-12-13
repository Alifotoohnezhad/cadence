"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

interface SelectMenuProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Portal-rendered, keyboard-accessible, RTL/LTR-aware Select Menu.
 * Never clips inside parent overflow containers and always stacks cleanly above modals (z-[85]).
 */
export function SelectMenu({
  value,
  onChange,
  options,
  placeholder = "Select...",
  ariaLabel,
  disabled = false,
  searchable = false,
  searchPlaceholder = "Search...",
  size = "md",
  className,
}: SelectMenuProps) {
  const listboxId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; openUp: boolean } | null>(
    null
  );
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const selected = options.find((o) => o.value === value);
  const filtered =
    searchable && query.trim()
      ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
      : options;

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const estimatedHeight = Math.min(280, Math.max(88, options.length * 40 + (searchable ? 46 : 12)));
    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const width = Math.min(Math.max(rect.width, 180), Math.max(160, vw - margin * 2));
    const maxLeft = Math.max(margin, vw - width - margin);
    const left = Math.min(Math.max(margin, rect.left), maxLeft);
    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left,
      width,
      openUp,
    });
  }, [options.length, searchable]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const idx = Math.max(
      0,
      filtered.findIndex((o) => o.value === value && !o.disabled)
    );
    setHighlightedIdx(idx);
    if (searchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open, updatePosition, value, searchable, filtered.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    function onDocPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onWindowChange() {
      updatePosition();
    }
    document.addEventListener("pointerdown", onDocPointerDown);
    window.addEventListener("resize", onWindowChange);
    window.addEventListener("scroll", onWindowChange, true);
    return () => {
      document.removeEventListener("pointerdown", onDocPointerDown);
      window.removeEventListener("resize", onWindowChange);
      window.removeEventListener("scroll", onWindowChange, true);
    };
  }, [open, updatePosition]);

  function selectOption(opt: SelectOption) {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    setQuery("");
    triggerRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (disabled) return;
    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % Math.max(1, filtered.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filtered[highlightedIdx];
      if (target) selectOption(target);
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-controls={listboxId}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className={cn(
          "inline-flex w-full items-center justify-between gap-2 rounded-[10px] border border-amethyst-200/80 bg-white/90 text-start font-medium text-foreground shadow-sm transition-all duration-150 hover:border-amethyst-400/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amethyst-400/50 disabled:cursor-not-allowed disabled:opacity-55 dark:border-amethyst-400/25 dark:bg-amethyst-900/75 dark:hover:border-amethyst-400/55",
          size === "sm" ? "h-9 px-3 text-xs" : "h-10 px-3.5 text-xs",
          open && "border-amethyst-400 ring-2 ring-amethyst-400/30",
          className
        )}
      >
        <span className={cn("truncate", !selected && "text-muted-foreground")}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
            open && "rotate-180 text-amethyst-400"
          )}
        />
      </button>

      {open && coords && typeof document !== "undefined"
        ? createPortal(
            <div
              id={listboxId}
              ref={menuRef}
              role="listbox"
              onKeyDown={handleKeyDown}
              style={{
                position: "fixed",
                top: coords.top,
                left: coords.left,
                width: coords.width,
                maxWidth: "calc(100vw - 24px)",
                transform: coords.openUp ? "translateY(-100%)" : undefined,
              }}
              className="z-[85] box-border overflow-hidden rounded-xl border border-amethyst-300/40 bg-white/95 shadow-2xl backdrop-blur-xl dark:border-amethyst-400/30 dark:bg-[#140B31]/95"
            >
              {searchable ? (
                <div className="flex items-center gap-2 border-b border-border/30 px-2.5 py-2">
                  <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setHighlightedIdx(0);
                    }}
                    placeholder={searchPlaceholder}
                    className="w-full bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/70"
                  />
                </div>
              ) : null}

              <div className="max-h-60 overflow-y-auto p-1.5">
                {filtered.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-muted-foreground">—</p>
                ) : (
                  filtered.map((opt, idx) => {
                    const isSelected = opt.value === value;
                    const isHighlighted = idx === highlightedIdx;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={opt.disabled}
                        onMouseEnter={() => setHighlightedIdx(idx)}
                        onClick={() => selectOption(opt)}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-start text-xs transition-colors",
                          isSelected
                            ? "bg-amethyst-600/20 font-semibold text-foreground"
                            : isHighlighted
                              ? "bg-amethyst-600/10 text-foreground"
                              : "text-foreground/85 hover:bg-amethyst-600/10",
                          opt.disabled && "cursor-not-allowed opacity-40"
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate">{opt.label}</p>
                          {opt.description ? (
                            <p className="truncate text-[10px] text-muted-foreground">
                              {opt.description}
                            </p>
                          ) : null}
                        </div>
                        {isSelected ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-amethyst-400" />
                        ) : null}
                      </button>
                    );
                  })
                )}
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
