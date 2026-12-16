import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Spinner({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <span role="status" aria-label={label} className={cn("inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)} />
  );
}

interface ProgressProps {
  value: number | null;
  label: string;
  className?: string;
}

/** value is 0..1, or null for indeterminate. */
export function Progress({ value, label, className }: ProgressProps) {
  const pct = value === null ? null : Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct ?? undefined}
      className={cn("relative h-1.5 w-full overflow-hidden rounded-full bg-surface-3", className)}
    >
      {pct === null ? (
        <div className="absolute inset-y-0 w-1/3 animate-[progress-slide_1.4s_var(--ease-in-out)_infinite] rounded-full bg-ink" />
      ) : (
        <div className="h-full rounded-full bg-ink transition-[width] duration-300" style={{ width: `${pct}%` }} />
      )}
    </div>
  );
}

interface NoticeProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  tone?: "info" | "success" | "warning" | "danger";
  title?: ReactNode;
  icon?: ReactNode;
}

const NOTICE_TONES = {
  info: "border-line bg-surface-2 text-ink-2",
  success: "border-transparent bg-success-soft text-success",
  warning: "border-transparent bg-warning-soft text-ink-2",
  danger: "border-transparent bg-danger-soft text-danger",
} as const;

export function Notice({ tone = "info", title, icon, className, children, ...props }: NoticeProps) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-panel border px-4 py-3 text-sm [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0", NOTICE_TONES[tone], className)}
      {...props}
    >
      {icon}
      <div className="grid gap-0.5">
        {title ? <p className="font-medium text-ink">{title}</p> : null}
        <div>{children}</div>
      </div>
    </div>
  );
}

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, children, action, className }: EmptyStateProps) {
  return (
    <div className={cn("grid place-items-center gap-3 rounded-feature border border-dashed border-line-strong px-6 py-14 text-center", className)}>
      {icon ? <div className="grid size-11 place-items-center rounded-[12px] bg-surface-2 text-ink-3 [&_svg]:size-5">{icon}</div> : null}
      <div className="grid max-w-sm gap-1">
        <p className="font-medium">{title}</p>
        {children ? <div className="text-sm text-ink-3">{children}</div> : null}
      </div>
      {action}
    </div>
  );
}
