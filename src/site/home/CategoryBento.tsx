import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { showcaseMedia } from "@/content/showcase";
import type { TemplateCategory } from "@/content/template-categories";
import { templatePreview, type Template } from "@/content/templates";
import { LoopVideo } from "@/site/media/LoopVideo";

export interface BentoCategory extends TemplateCategory {
  count: number;
  cover: Template;
}

/**
 * Tile sizes in order, filling a 4 by 4 grid exactly (16 cells for 10 tiles):
 * a big square and a tall tile, then a wide one and a second tall one.
 */
const SPANS = ["lg:col-span-2 lg:row-span-2", "lg:row-span-2", "", "", "lg:col-span-2", "", "lg:row-span-2", "", "", ""];
const WIDE = new Set([0, 4]);

/** Categories as a bento of their own real results, biggest first. */
export function CategoryBento({ categories, total }: { categories: BentoCategory[]; total: number }) {
  return (
    <section aria-labelledby="bento-heading" className="page grid gap-10 py-[var(--space-section)]">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="grid max-w-3xl gap-4">
          <p className="eyebrow">{total} templates · every preview is a real run</p>
          <h2 id="bento-heading" className="display">
            Start from a <span className="text-signal-text">result</span>
          </h2>
          <p className="lead max-w-[56ch]">Pick something you like. The template opens with its exact prompt, model and settings, and you change only the subject.</p>
        </div>
        <Link href="/templates" className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 font-semibold text-surface transition-transform hover:-translate-y-0.5">
          All {total} templates <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <ul className="grid auto-rows-[15rem] grid-cols-2 gap-3 md:auto-rows-[17rem] lg:grid-flow-dense lg:grid-cols-4">
        {categories.map((c, i) => {
          const item = templatePreview(c.cover);
          const media = showcaseMedia(item);
          return (
            <li key={c.id} className={SPANS[i % SPANS.length]}>
              <Link href={`/templates/category/${c.id}`} className="group relative block size-full overflow-hidden rounded-[22px] bg-[#111]">
                <div className="absolute inset-0 transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-105 [&>*]:size-full! [&>*]:object-cover!">
                  {media.video ? (
                    <LoopVideo src={media.preview!} poster={media.poster!} width={item.width} height={item.height} label={`${c.name} templates`} />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element -- CDN media with known size
                    <img src={media.thumb} width={item.width} height={item.height} alt={`${c.name} templates`} loading="lazy" decoding="async" />
                  )}
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                <span className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-white text-black transition-transform group-hover:rotate-45">
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </span>
                <span className="absolute inset-x-0 bottom-0 grid gap-1 p-4 md:p-5">
                  <span
                    className={`font-display font-extrabold uppercase leading-[0.95] tracking-[-0.03em] [font-stretch:118%] text-balance text-white ${
                      WIDE.has(i) ? "text-[clamp(1.25rem,1rem+1vw,2rem)]" : "text-[clamp(1rem,0.8rem+0.6vw,1.35rem)]"
                    }`}
                  >
                    {c.name}
                  </span>
                  <span className="tabular text-[12px] text-white/65">{c.count} templates</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
