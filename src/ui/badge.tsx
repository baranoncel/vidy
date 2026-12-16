import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-chip px-1.5 py-0.5 text-[11px] font-medium leading-none tracking-wide [&_svg]:size-3",
  {
    variants: {
      tone: {
        neutral: "bg-surface-3 text-ink-2",
        outline: "border border-line-strong text-ink-2",
        signal: "bg-signal text-signal-ink",
        success: "bg-success-soft text-success",
        warning: "bg-warning-soft text-warning",
        danger: "bg-danger-soft text-danger",
        ink: "bg-ink text-ink-inverse",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export function Kbd({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] border border-line-strong bg-surface px-1 font-mono text-[11px] text-ink-3 shadow-[inset_0_-1px_0_var(--line-strong)]",
        className,
      )}
      {...props}
    />
  );
}
