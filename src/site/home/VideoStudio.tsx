import Link from "next/link";
import { SoundButton } from "@/site/media/SoundButton";
import { ExpandButton } from "@/ui/lightbox";
import { showcaseLightbox } from "@/ui/lightbox-attrs";
import { ArrowUpRight } from "lucide-react";
import { ALL_MEDIA, showcaseMedia, type ShowcaseItem, showcaseStill } from "@/content/showcase";
import { getTemplate } from "@/content/templates";
import { LoopVideo } from "@/site/media/LoopVideo";

interface StudioEntry {
  template: string;
  tool: string;
  name: string;
  line: string;
}

/** Real results from the video-to-video tools, each with the clip it started from. */
const ENTRIES: StudioEntry[] = [
  { template: "winter-snow-video-edit", tool: "ai-video-edit", name: "Edit video with AI", line: "Same walk, same camera. Now it is winter." },
  { template: "swap-person-street-walk", tool: "swap-person-in-video", name: "Swap the person", line: "A new person takes the same walk." },
  { template: "dance-motion-transfer", tool: "motion-transfer", name: "Motion transfer", line: "One photo copies a dancer's routine." },
  { template: "extend-street-crane-reveal", tool: "extend-video", name: "Extend video", line: "Five more seconds, rising over the rooftops." },
  { template: "dub-video-into-spanish", tool: "ai-video-translator", name: "Translate video", line: "English greeting, now spoken in Spanish." },
];

const BY_ID = new Map(ALL_MEDIA.map((m) => [m.id, m]));

interface Resolved extends StudioEntry {
  result: ShowcaseItem;
  inputs: ShowcaseItem[];
}

function resolve(entry: StudioEntry): Resolved | null {
  const template = getTemplate(entry.template);
  const result = template ? BY_ID.get(template.preview) : undefined;
  if (!result || result.kind !== "video") return null;
  const ids = result.inputs ?? (result.from ? [result.from] : []);
  const inputs = ids.map((id) => BY_ID.get(id)).filter((m): m is ShowcaseItem => !!m);
  return { ...entry, result, inputs };
}

function Inset({ item }: { item: ShowcaseItem }) {
  const src = showcaseStill(item);
  // eslint-disable-next-line @next/next/no-img-element -- CDN media with known size
  return <img src={src} width={item.width} height={item.height} alt={`Before: ${item.title}`} loading="lazy" decoding="async" className="aspect-[9/16] w-full rounded-[10px] object-cover ring-2 ring-[#0a0a0b]" />;
}

function Tile({ entry, wide }: { entry: Resolved; wide: boolean }) {
  const media = showcaseMedia(entry.result);
  return (
    <li data-media className={`group relative ${wide ? "sm:col-span-2 sm:row-span-2" : ""}`}>
      <Link href={`/tools/${entry.tool}`} className="relative block h-full overflow-hidden rounded-[22px] bg-[#151517] ring-1 ring-white/10 transition-transform duration-500 hover:-translate-y-1">
        <LoopVideo src={media.preview!} poster={media.poster!} width={entry.result.width} height={entry.result.height} label={entry.result.title} className="aspect-[9/16] h-full w-full object-cover" soundSrc={entry.result.sound ? media.video : undefined} />
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
        {entry.inputs.length ? (
          <span className={`absolute left-3 top-3 grid gap-1.5 ${wide ? "w-[22%]" : "w-[30%]"}`}>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/80">Before</span>
            <span className={`grid gap-1.5 ${entry.inputs.length > 1 ? "grid-cols-2" : ""}`}>
              {entry.inputs.slice(0, 2).map((input) => (
                <Inset key={input.id} item={input} />
              ))}
            </span>
          </span>
        ) : null}
        <span className="absolute inset-x-0 bottom-0 grid gap-1 p-4">
          <span className="flex items-center gap-1.5 font-display text-[clamp(1.05rem,0.9rem+0.6vw,1.5rem)] font-extrabold uppercase leading-none tracking-tight text-white">
            {entry.name}
            <ArrowUpRight className="size-4 text-signal transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
          <span className="text-[13px] text-white/70">{entry.line}</span>
        </span>
      </Link>
      <ExpandButton media={showcaseLightbox(entry.result, entry.name)} className="absolute right-3 top-3" />
      {entry.result.sound ? <SoundButton label={entry.name} className="absolute right-13 top-3" /> : null}
    </li>
  );
}

/** "Already shot it?": the video-to-video tools shown through real before and after results. */
export function VideoStudio() {
  const entries = ENTRIES.map(resolve).filter((e): e is Resolved => !!e);
  if (entries.length < 3) return null;
  return (
    <section aria-labelledby="studio-heading" className="stage grain relative isolate overflow-hidden">
      <div aria-hidden="true" className="absolute -right-40 top-10 -z-10 size-[36rem] rounded-full bg-signal/10 blur-3xl" />
      <div className="page grid gap-10 py-[var(--space-section)]">
        <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr] lg:items-end">
          <h2 id="studio-heading" className="display text-[clamp(2.4rem,1rem+5vw,5.2rem)] text-white">
            Already shot it?
            <br />
            <span className="text-signal">Transform it.</span>
          </h2>
          <p className="lead max-w-[46ch] text-white/70">
            Upload a clip and change the season, swap the person, copy a dance onto a photo, add seconds to the end, translate the speech or generate its sound effects. The motion you filmed stays.
          </p>
        </div>
        <ul className="grid auto-rows-auto grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {entries.map((e, i) => (
            <Tile key={e.template} entry={e} wide={i === 0} />
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          {[
            ["ai-video-edit", "Edit video with AI"],
            ["swap-person-in-video", "Swap a person"],
            ["motion-transfer", "Motion transfer"],
            ["extend-video", "Extend video"],
            ["ai-video-translator", "AI video translator"],
            ["video-to-sound-effects", "Sound effects for video"],
          ].map(([slug, label]) => (
            <Link key={slug} href={`/tools/${slug}`} className="inline-flex h-10 items-center rounded-full border border-white/15 px-4 text-[13px] font-medium text-white/80 transition-colors hover:border-signal hover:text-white">
              {label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
