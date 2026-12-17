import { CREATIVE_EXAMPLE } from "@/content/creative-example";
import { STORYBOARD_EXAMPLE } from "@/content/storyboard-example";
import { TOOL_COVERS } from "@/content/tool-covers";
import type { ToolPage } from "@/content/tools";
import { LoopVideo } from "@/site/media/LoopVideo";
import { SoundButton } from "@/site/media/SoundButton";

interface HeroMedia {
  kind: "image" | "video";
  src: string;
  poster?: string;
  /** For video: the same clip with its soundtrack. */
  sound?: string;
  width: number;
  height: number;
  label: string;
}

interface HeroCover {
  main: HeroMedia;
  inset?: HeroMedia;
  caption: string;
  /** Narrow covers (portrait) sit in a smaller column so they do not tower over the copy. */
  portrait: boolean;
}

/** The real result behind a tool that has no showcase item: a studio's example set or a tool cover. */
export function heroCoverFor(tool: ToolPage): HeroCover | null {
  if (tool.runner.kind === "studio" && tool.runner.path === "/app/storyboard" && STORYBOARD_EXAMPLE) {
    const ex = STORYBOARD_EXAMPLE;
    return {
      main: { kind: "image", src: ex.image, width: ex.width, height: ex.height, label: `Storyboard sheet: ${ex.idea}` },
      inset: { kind: "video", src: ex.clip.video, poster: ex.clip.poster, width: 960, height: 534, label: `Frame ${ex.clip.frame}, animated` },
      caption: `Made in Vidy: “${ex.idea}”`,
      portrait: false,
    };
  }
  if (tool.runner.kind === "studio" && tool.runner.path === "/app/creative" && CREATIVE_EXAMPLE) {
    const video = CREATIVE_EXAMPLE.items.find((i) => i.kind === "video" && i.poster);
    const image = CREATIVE_EXAMPLE.items.find((i) => i.kind === "image");
    if (!video?.poster) return null;
    return {
      main: { kind: "video", src: video.url, poster: video.poster, width: 640, height: 794, label: video.title },
      inset: image ? { kind: "image", src: image.url, width: 800, height: 994, label: image.title } : undefined,
      caption: `Made in Vidy from one brief: “${CREATIVE_EXAMPLE.brief}”`,
      portrait: true,
    };
  }
  const cover = TOOL_COVERS[tool.slug];
  if (!cover) return null;
  return {
    main: cover.video
      ? { kind: "video", src: cover.video, poster: cover.poster, sound: cover.sound, width: cover.width, height: cover.height, label: `${tool.name}, a real result` }
      : { kind: "image", src: cover.poster, width: cover.width, height: cover.height, label: `${tool.name}, a real result` },
    caption: cover.quoted ? `Made in Vidy: “${cover.caption}”` : `Made in Vidy. ${cover.caption}`,
    portrait: cover.height > cover.width,
  };
}

function Media({ media, eager, className }: { media: HeroMedia; eager?: boolean; className?: string }) {
  if (media.kind === "video") {
    return <LoopVideo src={media.src} poster={media.poster ?? ""} width={media.width} height={media.height} label={media.label} eager={eager} soundSrc={media.sound} className={className} />;
  }
  // eslint-disable-next-line @next/next/no-img-element -- CDN media with known size
  return <img src={media.src} width={media.width} height={media.height} alt={media.label} fetchPriority={eager ? "high" : undefined} className={`block h-auto w-full ${className ?? ""}`} />;
}

/** The hero picture for tools without a showcase item, with the real sound when the result is audio. */
export function CoverHero({ cover }: { cover: HeroCover }) {
  return (
    <figure className={cover.portrait ? "mx-auto w-full max-w-[26rem]" : undefined}>
      <div className="relative">
        <div data-media className="relative overflow-hidden rounded-media shadow-3 ring-1 ring-white/10">
          <Media media={cover.main} eager />
          {cover.main.sound ? <SoundButton label={cover.main.label} className="absolute bottom-3 right-3" /> : null}
        </div>
        {cover.inset ? (
          <div className={`absolute -bottom-5 overflow-hidden rounded-panel shadow-3 ring-4 ring-[#0a0a0b] ${cover.portrait ? "-left-16 w-1/2" : "-left-5 w-2/5"}`}>
            <Media media={cover.inset} />
          </div>
        ) : null}
      </div>
      <figcaption className="mt-9 text-[13px] text-white/55">{cover.caption}</figcaption>
    </figure>
  );
}
