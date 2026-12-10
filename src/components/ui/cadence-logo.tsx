import { cn } from "@/lib/utils";

interface CadenceLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export function CadenceLogo({ size = 32, showWordmark = true, className }: CadenceLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 shadow-amethyst-glow rounded-[10px] transition-transform duration-300 group-hover:scale-105"
        aria-hidden="true"
      >
        <rect width="48" height="48" rx="14" fill="rgb(var(--palette-600))" />
        <path
          d="M31 17.5A9.5 9.5 0 1 0 31 30.5"
          stroke="rgb(var(--palette-50))"
          strokeWidth="3.8"
          strokeLinecap="round"
        />
        <circle cx="31" cy="24" r="2.8" fill="rgb(var(--palette-200))" />
      </svg>
      {showWordmark && (
        <span className="font-sans text-[17px] font-bold tracking-[0.07em] text-foreground">
          CADENCE
        </span>
      )}
    </span>
  );
}
