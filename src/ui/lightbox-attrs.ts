import { showcaseHref, showcaseMedia, type ShowcaseItem } from "@/content/showcase";

/** What the full-screen viewer shows for one picture or clip. */
export interface LightboxMedia {
  kind: "image" | "video";
  /** Full-size file: the original image or the full video with sound. */
  src: string;
  poster?: string;
  title: string;
  caption?: string;
  /** Optional next step, such as "Use prompt". */
  href?: string;
  hrefLabel?: string;
}

/**
 * Data attributes that make any element open the viewer when clicked. The
 * viewer is mounted once in the root layout, so server components can use
 * these without becoming client components. Items inside the same
 * [data-lightbox-group] can be stepped through with the arrows.
 */
export function lightboxAttrs(m: LightboxMedia): Record<string, string> {
  const attrs: Record<string, string> = { "data-lightbox": m.kind, "data-lb-src": m.src, "data-lb-title": m.title };
  if (m.poster) attrs["data-lb-poster"] = m.poster;
  if (m.caption) attrs["data-lb-caption"] = m.caption;
  if (m.href) attrs["data-lb-href"] = m.href;
  if (m.hrefLabel) attrs["data-lb-href-label"] = m.hrefLabel;
  return attrs;
}


/** The viewer entry for a real showcase result: the full file, its prompt and a link that reruns it. */
export function showcaseLightbox(item: ShowcaseItem, title = item.title): LightboxMedia {
  const media = showcaseMedia(item);
  return {
    kind: media.video ? "video" : "image",
    src: media.video ?? media.image!,
    poster: media.poster,
    title,
    caption: item.prompt || undefined,
    href: item.prompt ? showcaseHref(item) : undefined,
    hrefLabel: item.prompt ? "Use prompt" : undefined,
  };
}
