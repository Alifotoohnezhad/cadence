import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex min-h-[26px] items-center justify-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        amethyst:
          "border-amethyst-400/40 bg-amethyst-600/15 text-amethyst-700 dark:bg-amethyst-600/25 dark:text-amethyst-100",
        success: "border-status-success/40 bg-status-success/20 text-green-600 dark:text-green-300",
        warning: "border-status-warning/40 bg-status-warning/20 text-amber-600 dark:text-amber-300",
        danger: "border-status-error/40 bg-status-error/20 text-red-600 dark:text-red-300",
        info: "border-status-info/40 bg-status-info/20 text-blue-600 dark:text-blue-300",
      },
    },
    defaultVariants: {
      variant: "amethyst",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
