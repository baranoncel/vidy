import { cn } from "@/lib/utils";

/** The play-V: a play triangle turned to point down, notched so it reads as a V. */
const MARK_PATH = "M6.5 8.5h8.3L16 12.2 17.2 8.5h8.3L16 24.8z";

/** The Vidy mark: the ink play-V on the brand chartreuse tile. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7", className)}>
      <rect width="32" height="32" rx="9" fill="var(--signal)" />
      <path d={MARK_PATH} fill="var(--signal-ink)" />
    </svg>
  );
}

/**
 * The wordmark: "vidy" set heavy and wide, the dot of the i replaced by the
 * chartreuse play triangle. The text stays real text, so it reads as "vidy".
 */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn("inline-flex items-baseline font-display text-[23px] leading-none font-[850] tracking-[-0.06em] [font-stretch:125%]", className)}
      aria-label="vidy"
      role="img"
    >
      <span aria-hidden="true">v</span>
      <span aria-hidden="true" className="relative">
        ı
        <svg viewBox="0 0 10 10" className="absolute left-1/2 top-[0.05em] size-[0.3em] -translate-x-[46%]">
          <path d="M0 0h10L5 9z" fill="var(--signal)" />
        </svg>
      </span>
      <span aria-hidden="true">dy</span>
    </span>
  );
}
