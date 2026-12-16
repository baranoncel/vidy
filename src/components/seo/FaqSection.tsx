import { ChevronDown } from "lucide-react";
import type { FaqItem } from "@/lib/seo";

/**
 * Visible FAQ that matches the page's FAQPage JSON-LD. Uses native
 * <details>, so every answer is in the server HTML (crawlers and LLMs read
 * it) while staying collapsible without client JavaScript.
 */
export function FaqSection({ items, heading = "Frequently asked questions" }: { items: FaqItem[]; heading?: string }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="faq-heading" className="mx-auto mt-16 max-w-3xl px-4 pb-16">
      <h2 id="faq-heading" className="mb-6 text-2xl font-semibold tracking-tight">
        {heading}
      </h2>
      <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
        {items.map((it) => (
          <details key={it.q} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
              {it.q}
              <ChevronDown aria-hidden className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <p className="pt-3 text-sm text-neutral-600 dark:text-neutral-400">{it.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
