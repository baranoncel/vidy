import {
  ArrowLeftRight,
  ArrowUpRight,
  AudioLines,
  Camera,
  Captions,
  Clapperboard,
  Crop,
  FileVideo,
  FlipHorizontal2,
  GalleryHorizontal,
  Gauge,
  Image as ImageIcon,
  Images,
  Mic,
  Minimize2,
  Music,
  RotateCw,
  Scaling,
  Scissors,
  Sparkles,
  type LucideIcon,
  UserRoundCheck,
  UserRoundPen,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { showcaseMedia, toolExamples } from "@/content/showcase";
import type { ToolCategoryId, ToolPage } from "@/content/tools";

const CATEGORY_ICON: Record<ToolCategoryId, LucideIcon> = {
  agents: Sparkles,
  "ai-video": Clapperboard,
  "ai-image": ImageIcon,
  "ai-audio": AudioLines,
  subtitles: Captions,
  editing: Scissors,
  convert: FileVideo,
  record: Mic,
};

/** Tools that share a category still get their own mark. */
const SLUG_ICON: Record<string, LucideIcon> = {
  "ai-influencer-generator": UserRoundPen,
  "trim-video": Scissors,
  "crop-video": Crop,
  "resize-video": Scaling,
  "rotate-video": RotateCw,
  "flip-video": FlipHorizontal2,
  "change-video-speed": Gauge,
  "mute-video": VolumeX,
  "video-compressor": Minimize2,
  "video-converter": ArrowLeftRight,
  "video-to-mp3": Music,
  "extract-audio": AudioLines,
  "audio-converter": Music,
  "video-to-gif": Images,
  "video-to-image": Camera,
  "image-converter": ImageIcon,
  "frames-to-video": GalleryHorizontal,
  "reference-to-video": UserRoundCheck,
};

/** A real result to show on the tile: a showcase frame for AI tools, the editor demo for the editor. */
function coverFor(tool: ToolPage): string | null {
  if (tool.runner.kind === "agent-edit") return "https://cdn.vidy.ai/site/editor-demo/after.jpg";
  const item = toolExamples(tool.runner, tool.slug)[0];
  if (!item) return null;
  const media = showcaseMedia(item);
  return media.poster ?? media.thumb ?? null;
}

/** A tool link with a real result as its picture, or a bold category mark for tools without one. */
export function ToolTile({ tool, compact = false }: { tool: ToolPage; compact?: boolean }) {
  const cover = coverFor(tool);
  const Icon = SLUG_ICON[tool.slug] ?? CATEGORY_ICON[tool.category];
  const free = tool.runner.kind === "browser";
  return (
    <Link href={`/tools/${tool.slug}`} className="group grid h-full content-start gap-3 rounded-panel focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-signal">
      <div className={`relative ${compact ? "aspect-[16/10]" : "aspect-[4/3]"} overflow-hidden rounded-panel border border-line bg-surface-2`}>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- CDN media, sized by the tile
          <img src={cover} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
        ) : (
          <div className="grid size-full place-items-center bg-[radial-gradient(circle_at_30%_20%,color-mix(in_oklch,var(--signal)_22%,transparent),transparent_60%)]">
            <Icon className="size-12 text-signal-text transition-transform duration-500 group-hover:scale-110" strokeWidth={1.5} aria-hidden="true" />
          </div>
        )}
        {free ? <span className="absolute left-3 top-3 rounded-full bg-signal px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wider text-signal-ink">Free</span> : null}
      </div>
      <span className="flex items-center justify-between gap-2 font-semibold">
        {tool.name}
        <ArrowUpRight className="size-4 shrink-0 text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden="true" />
      </span>
      <span className="-mt-1 text-sm leading-relaxed text-ink-3">{tool.tagline}</span>
    </Link>
  );
}
