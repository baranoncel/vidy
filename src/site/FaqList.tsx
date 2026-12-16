import { Plus } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { faqLd, type FaqItem } from "@/lib/seo";

/**
 * Visible FAQ (answers are in the HTML, not loaded on click) plus matching
 * FAQPage JSON-LD. Structured data must only describe what users can see.
 */
export function FaqList({ items, id, heading = "Questions and answers" }: { items: FaqItem[]; id: string; heading?: string }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby={`${id}-heading`} className="page grid gap-10 py-[var(--space-section)] md:grid-cols-[1fr_2fr]">
      <JsonLd id={`${id}-faq`} data={faqLd(items)} />
      <h2 id={`${id}-heading`} className="h2 max-w-xs">
        {heading}
      </h2>
      <div className="divide-y divide-line border-y border-line">
        {items.map((f) => (
          <details key={f.q} className="group py-1 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-4 text-[17px] font-medium leading-snug">
              <span>{f.q}</span>
              <Plus className="mt-1 size-4 shrink-0 text-ink-3 transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
            </summary>
            <p className="max-w-2xl pb-5 pr-10 leading-relaxed text-ink-2">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
