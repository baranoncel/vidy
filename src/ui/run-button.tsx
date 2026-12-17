import { Play, type LucideIcon } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Spinner } from "./feedback";

/**
 * The one call to action for anything that spends computational credits:
 * generate, animate, draw, make. Lime fill, a dark round badge holding the
 * verb's glyph, a bold label and the price in its own chip, so every run in
 * the app reads the same and the cost is never a faint afterthought.
 */
type RunSize = "sm" | "md" | "lg";

const SIZE: Record<RunSize, { button: string; badge: string; glyph: string; chip: string }> = {
  sm: { button: "h-10 gap-2 rounded-[12px] pl-1.5 pr-1.5 text-[14px]", badge: "size-7", glyph: "size-3.5", chip: "h-7 px-2 text-[12px]" },
  md: { button: "h-12 gap-2.5 rounded-[14px] pl-2 pr-2 text-[15px]", badge: "size-8", glyph: "size-4", chip: "h-8 px-2.5 text-[13px]" },
  lg: { button: "h-14 gap-3 rounded-[16px] pl-2.5 pr-2.5 text-[16.5px]", badge: "size-9", glyph: "size-[18px]", chip: "h-9 px-3 text-[14px]" },
};

export interface RunButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  label: ReactNode;
  /** Computational credits this run spends; null hides the chip. */
  coins?: number | null;
  icon?: LucideIcon;
  busy?: boolean;
  busyLabel?: string;
  size?: RunSize;
  /** Fill the row, label left and price right. */
  block?: boolean;
}

export const RunButton = forwardRef<HTMLButtonElement, RunButtonProps>(function RunButton(
  { label, coins = null, icon: Icon = Play, busy = false, busyLabel, size = "md", block = false, className, type, disabled, ...props },
  ref,
) {
  const s = SIZE[size];
  const solid = Icon === Play;
  return (
    <button
      ref={ref}
      type={type ?? "button"}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cn(
        "group/run relative inline-flex shrink-0 select-none items-center whitespace-nowrap font-bold tracking-[-0.015em]",
        "bg-signal text-signal-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.45),inset_0_-2px_0_rgb(0_0_0/0.10),0_10px_28px_-12px_color-mix(in_oklab,var(--signal)_85%,transparent)]",
        "transition-[background-color,box-shadow,transform] duration-150 ease-out hover:bg-signal-hover hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.45),inset_0_-2px_0_rgb(0_0_0/0.10),0_14px_34px_-12px_color-mix(in_oklab,var(--signal)_100%,transparent)]",
        "active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal",
        "disabled:pointer-events-none disabled:bg-surface-3 disabled:text-ink-3 disabled:shadow-none",
        s.button,
        block && "w-full",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid shrink-0 place-items-center rounded-full bg-signal-ink text-signal transition-transform duration-200 ease-out group-hover/run:scale-105 group-disabled/run:bg-ink-3/20 group-disabled/run:text-ink-3",
          s.badge,
        )}
      >
        {busy ? <Spinner className={cn(s.glyph, "text-signal")} label="" /> : <Icon className={cn(s.glyph, solid && "translate-x-[1px] fill-current")} strokeWidth={2.4} />}
      </span>
      <span className={cn("truncate", block ? "flex-1 text-left" : "pr-1")}>{busy && busyLabel ? busyLabel : label}</span>
      {coins !== null && !busy ? (
        <span
          className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-[10px] bg-signal-ink/[0.11] group-disabled/run:bg-ink-3/10 font-mono font-semibold tabular-nums tracking-normal", s.chip)}
          title={`${coins.toLocaleString("en-US")} computational credits`}
        >
          <CreditGlyph className="size-[0.95em]" />
          {coins.toLocaleString("en-US")}
          <span className="sr-only"> computational credits</span>
        </span>
      ) : null}
    </button>
  );
});

/** A coin seen edge on: the mark for computational credits. */
export function CreditGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={cn("shrink-0", className)}>
      <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="8" cy="8" r="2.4" fill="currentColor" />
    </svg>
  );
}
