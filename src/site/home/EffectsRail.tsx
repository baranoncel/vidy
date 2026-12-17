import Link from "next/link";
import { SoundButton } from "@/site/media/SoundButton";
import { ExpandButton } from "@/ui/lightbox";
import { showcaseLightbox } from "@/ui/lightbox-attrs";
import { ArrowRight } from "lucide-react";
import { showcaseMedia, showcaseStill } from "@/content/showcase";
import { templateInputs, templatePreview, type Template } from "@/content/templates";
import { LoopVideo } from "@/site/media/LoopVideo";

/** Photo-in, effect-out templates: the result plays with the photo it started from pinned in the corner. */
export function EffectsRail({ templates, total }: { templates: Template[]; total: number }) {
  if (!templates.length) return null;
  return (
    <section aria-labelledby="effects-heading" className="stage overflow-hidden">
      <div className="page grid gap-10 py-[var(--space-section)]">
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-end">
          <h2 id="effects-heading" className="display text-white">
            One photo.
            <br />
            <span className="text-signal">{total} effects.</span>
          </h2>
          <div className="grid gap-5">
            <p className="lead">Upload a selfie, a pet or a product and pick an effect. Each clip below started from the photo in its corner and was made in Vidy.</p>
            <Link href="/templates/category/viral-effects" className="inline-flex h-12 w-fit items-center gap-2 rounded-full bg-signal px-6 font-semibold text-signal-ink transition-transform hover:-translate-y-0.5">
              Browse every effect <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <ul className="hide-scrollbar -mx-[var(--page-gutter)] flex snap-x snap-mandatory gap-4 overflow-x-auto px-[var(--page-gutter)] pb-2">
          {templates.map((t) => {
            const item = templatePreview(t);
            const media = showcaseMedia(item);
            const input = templateInputs(t)[0];
            return (
              <li key={t.slug} data-media className="group relative w-[15rem] shrink-0 snap-start sm:w-[17rem]">
                <Link href={`/templates/${t.slug}`} className="grid gap-3">
                  <div className="relative aspect-[9/16] overflow-hidden rounded-[22px] bg-[#151517] ring-1 ring-white/10 transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:-translate-y-1">
                    <LoopVideo src={media.preview!} poster={media.poster!} width={item.width} height={item.height} label={t.name} className="size-full" soundSrc={item.sound ? media.video : undefined} />
                    {input ? (
                      // eslint-disable-next-line @next/next/no-img-element -- CDN media with known size
                      <img
                        src={showcaseStill(input)}
                        width={input.width}
                        height={input.height}
                        alt={`Started from: ${input.title}`}
                        loading="lazy"
                        className="absolute left-3 top-3 w-16 rounded-xl object-cover shadow-3 ring-2 ring-white"
                      />
                    ) : null}
                  </div>
                  <span className="grid gap-0.5">
                    <span className="font-semibold text-white">{t.name}</span>
                    <span className="text-[13px] text-white/55">{t.summary}</span>
                  </span>
                </Link>
                <ExpandButton media={showcaseLightbox(item, t.name)} className="absolute right-3 top-3" />
                {item.sound ? <SoundButton label={t.name} className="absolute right-13 top-3" /> : null}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
