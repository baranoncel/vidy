import Link from "next/link";
import type { TemplateCategory } from "@/content/template-categories";

/** A loud, slow band of category names; each one opens its template page. */
export function CategoryTicker({ categories }: { categories: (TemplateCategory & { count: number })[] }) {
  const row = (hidden: boolean) =>
    categories.map((c) => (
      <li key={`${c.id}-${hidden ? "b" : "a"}`} aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
        <Link
          href={`/templates/category/${c.id}`}
          tabIndex={hidden ? -1 : undefined}
          className="group flex items-baseline gap-2 px-6 font-display text-[clamp(2.4rem,1.6rem+3.4vw,5.2rem)] font-extrabold uppercase leading-none tracking-[-0.04em] [font-stretch:125%] text-white/90 transition-colors hover:text-signal"
        >
          {c.name}
          <sup className="tabular text-[0.28em] font-medium tracking-normal text-white/45 group-hover:text-signal">{c.count}</sup>
        </Link>
        <span aria-hidden="true" className="size-3 rotate-45 bg-signal" />
      </li>
    ));
  return (
    <nav aria-label="Template categories" className="stage marquee-pause overflow-hidden border-y border-white/10 py-7">
      <ul className="marquee-x flex w-max" style={{ ["--marquee-duration" as string]: `${Math.max(40, categories.length * 4)}s` }}>
        {row(false)}
        {row(true)}
      </ul>
    </nav>
  );
}
