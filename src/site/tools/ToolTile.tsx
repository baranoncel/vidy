import {
  ArrowLeftRight,
  ArrowUpRight,
  AudioLines,
  BrainCircuit,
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
  type LucideIcon,
  UserRoundCheck,
  UserRoundPen,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { CREATIVE_EXAMPLE } from "@/content/creative-example";
import { STORYBOARD_EXAMPLE } from "@/content/storyboard-example";
import { showcaseMedia, toolExamples } from "@/content/showcase";
import { TOOL_COVERS } from "@/content/tool-covers";
import type { ToolCategoryId, ToolPage } from "@/content/tools";
import { LoopVideo } from "@/site/media/LoopVideo";

const CATEGORY_ICON: Record<ToolCategoryId, LucideIcon> = {
  agents: BrainCircuit,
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

interface TileCover {
  poster: string;
  video?: string;
  /** Drawn covers carry their own label at the top: wide tiles crop below it. */
  labelled?: boolean;
}

/** A real result to show on the tile, as a moving clip whenever one exists. */
function coverFor(tool: ToolPage): TileCover | null {
  if (tool.runner.kind === "agent-edit") return { video: "https://cdn.vidy.ai/site/editor-demo/after.mp4", poster: "https://cdn.vidy.ai/site/editor-demo/after.jpg" };
  if (tool.runner.kind === "studio") {
    if (tool.runner.path === "/app/storyboard") return STORYBOARD_EXAMPLE ? { video: STORYBOARD_EXAMPLE.clip.video, poster: STORYBOARD_EXAMPLE.clip.poster } : null;
    const clip = CREATIVE_EXAMPLE?.items.find((i) => i.kind === "video" && i.poster);
    return clip?.poster ? { video: clip.url, poster: clip.poster } : null;
  }
  const item = toolExamples(tool.runner, tool.slug)[0];
  if (item) {
    const media = showcaseMedia(item);
    if (media.poster) return { video: media.preview, poster: media.poster };
    if (media.thumb) return { poster: media.thumb };
  }
  const drawn = TOOL_COVERS[tool.slug];
  return drawn ? { poster: drawn.poster, video: drawn.video, labelled: true } : null;
}

const COVER_CLASS = "size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]";
/** Keeps faces in frame; drawn covers sit a little lower so their label crops out of wide tiles. */
const coverPosition = (cover: TileCover) => (cover.labelled ? "object-[50%_23%]" : "object-[50%_18%]");

/** A tool link with a real result as its picture, or a bold category mark for tools without one. */
export function ToolTile({ tool, compact = false, vertical = false, href }: { tool: ToolPage; compact?: boolean; vertical?: boolean; href?: string }) {
  const cover = coverFor(tool);
  const Icon = SLUG_ICON[tool.slug] ?? CATEGORY_ICON[tool.category];
  const free = tool.runner.kind === "browser";
  return (
    <Link href={href ?? `/tools/${tool.slug}`} className="group grid h-full content-start gap-3 rounded-panel focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-signal">
      <div className={`relative ${vertical ? "aspect-[3/4]" : compact ? "aspect-[16/10]" : "aspect-[4/3]"} overflow-hidden rounded-panel border border-line bg-surface-2`}>
        {cover?.video ? (
          <LoopVideo src={cover.video} poster={cover.poster} width={600} height={800} label={`${tool.name}, a real result`} className={`absolute inset-0 h-full ${COVER_CLASS} ${coverPosition(cover)}`} />
        ) : cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- CDN media, sized by the tile
          <img src={cover.poster} alt="" loading="lazy" className={`${COVER_CLASS} ${coverPosition(cover)}`} />
        ) : (
          <div className="grid size-full place-items-center bg-[radial-gradient(circle_at_30%_20%,color-mix(in_oklch,var(--signal)_22%,transparent),transparent_60%)]">
            <Icon className="size-12 text-signal-text transition-transform duration-500 group-hover:scale-110" strokeWidth={1.5} aria-hidden="true" />
          </div>
        )}
        {free ? <span className="absolute right-3 top-3 rounded-full bg-signal px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-signal-ink">Free</span> : null}
      </div>
      <span className="flex items-center justify-between gap-2 font-semibold">
        {tool.name}
        <ArrowUpRight className="size-4 shrink-0 text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden="true" />
      </span>
      <span className="-mt-1 text-sm leading-relaxed text-ink-3">{tool.tagline}</span>
    </Link>
  );
}
