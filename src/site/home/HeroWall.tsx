import Link from "next/link";
import { ExpandButton } from "@/ui/lightbox";
import { showcaseLightbox } from "@/ui/lightbox-attrs";
import { showcaseMedia, type ShowcaseItem } from "@/content/showcase";
import { templatePreview, type Template } from "@/content/templates";
import { LoopVideo } from "@/site/media/LoopVideo";

interface HeroWallProps {
  /** Video templates, spread across categories; split into columns here. */
  templates: Template[];
  columns?: number;
}

const DURATIONS = ["70s", "85s", "64s", "92s"];

function Tile({ template, item }: { template: Template; item: ShowcaseItem }) {
  const media = showcaseMedia(item);
  return (
    <div className="group relative">
    <Link
      href={`/templates/${template.slug}`}
      tabIndex={-1}
      className="relative block overflow-hidden rounded-[18px] bg-[#151517] ring-1 ring-white/10"
    >
      <LoopVideo src={media.preview!} poster={media.poster!} width={item.width} height={item.height} label={template.name} className="aspect-[3/4] h-auto w-full object-cover" />
      <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-2.5 pt-8 text-[13px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
        {template.name}
      </span>
    </Link>
    <ExpandButton media={showcaseLightbox(item, template.name)} className="absolute right-2 top-2" />
    </div>
  );
}

/**
 * Columns of real template clips drifting up and down behind the hero copy.
 * Each column's list is rendered twice so the marquee loops without a seam;
 * the second copy is hidden from assistive tech.
 */
export function HeroWall({ templates, columns = 3 }: HeroWallProps) {
  const cols = Array.from({ length: columns }, (_, c) => templates.filter((_, i) => i % columns === c));
  return (
    <div className="marquee-pause relative h-full overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_12%,black_88%,transparent)]">
      <div className="grid h-full gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {cols.map((col, c) => (
          <div key={c} className={c % 2 ? "pt-24" : ""}>
            <ul
              className={`grid gap-3 ${c % 2 ? "marquee-down" : "marquee-up"}`}
              style={{ ["--marquee-duration" as string]: DURATIONS[c % DURATIONS.length] }}
            >
              {[...col, ...col].map((t, i) => (
                <li key={`${t.slug}-${i}`} aria-hidden={i >= col.length || undefined}>
                  <Tile template={t} item={templatePreview(t)} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
