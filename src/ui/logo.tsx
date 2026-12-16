import { cn } from "@/lib/utils";

/** The Vidy mark: an ink play-frame on the brand chartreuse tile. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7", className)}>
      <rect width="32" height="32" rx="9" fill="var(--signal)" />
      <path d="M8.5 9.5h3.2l4.3 9.6 4.3-9.6h3.2L17.6 23h-3.2z" fill="var(--signal-ink)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-[17px] font-semibold tracking-[-0.03em]", className)}>
      <LogoMark />
      <span>vidy</span>
    </span>
  );
}
