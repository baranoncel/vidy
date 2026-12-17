import { ArrowUpRight, Volume2 } from "lucide-react";
import Link from "next/link";
import { showcaseHref, showcaseMedia, showcaseModelLabel, type ShowcaseItem } from "@/content/showcase";
import { cn } from "@/lib/utils";
import { LoopVideo } from "@/site/media/LoopVideo";
import { lightboxAttrs, showcaseLightbox } from "@/ui/lightbox-attrs";

interface ShowcaseCardProps {
  item: ShowcaseItem;
  /** Show the prompt under the media instead of only on hover. */
  captioned?: boolean;
  className?: string;
}

/** One real generation: the media, the model that made it and the prompt, with a link that reruns it. */
export function ShowcaseCard({ item, captioned = false, className }: ShowcaseCardProps) {
  const media = showcaseMedia(item);
  const model = showcaseModelLabel(item);
  const transparent = item.toolId === "background-remover";
  return (
    <figure className={cn("group relative grid gap-2.5", className)}>
      <div className="relative overflow-hidden rounded-media bg-[#111] shadow-1">
        {media.video ? (
          <LoopVideo src={media.preview} poster={media.poster} width={item.width} height={item.height} label={item.title} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- CDN media with known size; next/image adds nothing here
          <img
            src={media.thumb}
            srcSet={`${media.thumb} 640w, ${media.image} 1600w`}
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            width={item.width}
            height={item.height}
            alt={item.title}
            loading="lazy"
            decoding="async"
            className={cn("block h-auto w-full", transparent && "checkerboard")}
          />
        )}
        <button type="button" {...lightboxAttrs(showcaseLightbox(item))} aria-label={`View ${item.title} full screen`} className="absolute inset-0 cursor-zoom-in rounded-media" />
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-1.5 p-2.5">
          <span className="rounded-full bg-black/55 px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-md">{model}</span>
          {item.sound ? (
            <span className="flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[12px] text-white/85 backdrop-blur-md">
              <Volume2 className="size-3" aria-hidden="true" /> Sound
            </span>
          ) : null}
        </div>
        {item.prompt && !captioned ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 grid translate-y-2 gap-2 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-3.5 pt-12 opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100">
            <p className="line-clamp-3 text-[13px] leading-snug text-white/90">{item.prompt}</p>
          </div>
        ) : null}
      </div>
      <figcaption className={cn("grid gap-1", !captioned && "sr-only")}>
        <span className="text-sm font-medium">{item.title}</span>
        {item.prompt ? <span className="line-clamp-3 text-[13px] leading-relaxed text-ink-3">{item.prompt}</span> : null}
      </figcaption>
      {item.prompt ? (
        <Link
          href={showcaseHref(item)}
          className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold text-ink opacity-0 shadow-2 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
        >
          Use prompt <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      ) : null}
    </figure>
  );
}
