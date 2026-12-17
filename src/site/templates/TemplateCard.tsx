import Link from "next/link";
import { SoundButton } from "@/site/media/SoundButton";
import { showcaseMedia, showcaseModelLabel } from "@/content/showcase";
import { templatePreview, type Template } from "@/content/templates";
import { getFalTool } from "@/lib/tools/fal-tools";
import { LoopVideo } from "@/site/media/LoopVideo";
import { ExpandButton } from "@/ui/lightbox";
import { showcaseLightbox } from "@/ui/lightbox-attrs";

const TOOL_NAMES: Record<string, string> = {
  "text-to-video": "Text to video",
  "image-to-video": "Image to video",
  "frames-to-video": "First and last frame",
  "reference-to-video": "References",
  "ai-image-generator": "Image",
  "ai-image-editor": "Image edit",
};

interface TemplateCardProps {
  template: Template;
  tone?: "light" | "dark";
  /** natural keeps the result's own shape (masonry); cover crops it to a 4:5 tile (rows). */
  fit?: "natural" | "cover";
  /** Where the card goes; the public template page by default. */
  href?: string;
}

/** A template in a grid: its real result, name, one line and the model it uses. */
export function TemplateCard({ template, tone = "light", fit = "natural", href }: TemplateCardProps) {
  const cover = fit === "cover";
  const item = templatePreview(template);
  const media = showcaseMedia(item);
  const kind = TOOL_NAMES[item.toolId] ?? getFalTool(item.toolId)?.noun ?? "";
  return (
    <div data-media className="group relative">
    <Link href={href ?? `/templates/${template.slug}`} className="grid content-start gap-3 rounded-media outline-offset-4">
      <div className="relative overflow-hidden rounded-media bg-[#111] shadow-1 transition-shadow group-hover:shadow-3">
        <div className={`transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:scale-[1.03] ${cover ? "aspect-[4/5] [&>*]:size-full! [&>*]:object-cover!" : ""}`}>
          {media.video ? (
            <LoopVideo src={media.preview} poster={media.poster!} width={item.width} height={item.height} label={template.name} soundSrc={item.sound ? media.video : undefined} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- CDN media with known size
            <img src={media.thumb} width={item.width} height={item.height} alt={template.name} loading="lazy" decoding="async" className="block h-auto w-full" />
          )}
        </div>
        <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-black/55 px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-md">{kind}</span>
      </div>
      <div className="grid gap-0.5">
        <span className={tone === "dark" ? "font-semibold text-white" : "font-semibold"}>{template.name}</span>
        <span className={tone === "dark" ? "text-[13px] text-white/60" : "text-[13px] text-ink-3"}>
          {template.summary} <span className="whitespace-nowrap">{showcaseModelLabel(item)}.</span>
        </span>
      </div>
    </Link>
    <ExpandButton media={showcaseLightbox(item, template.name)} className="absolute right-2.5 top-2.5" />
    {item.sound && media.video ? <SoundButton label={template.name} className="absolute right-12 top-2.5" /> : null}
    </div>
  );
}
