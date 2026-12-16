import { SHOWCASE_DATE, showcaseMedia, type ShowcaseItem } from "@/content/showcase";
import { url } from "@/lib/seo";

/** A VideoObject or ImageObject for one piece of showcase media. */
export function mediaObjectLd(item: ShowcaseItem, name = item.title) {
  const media = showcaseMedia(item);
  const common = { name, description: item.prompt || item.title, creator: { "@type": "Organization", name: "Vidy" }, uploadDate: SHOWCASE_DATE };
  return item.kind === "video"
    ? { "@type": "VideoObject", ...common, contentUrl: media.video, thumbnailUrl: media.poster, duration: `PT${item.seconds ?? 5}S`, width: item.width, height: item.height }
    : { "@type": "ImageObject", ...common, contentUrl: media.image, thumbnailUrl: media.thumb, width: item.width, height: item.height };
}

/** ItemList of VideoObject and ImageObject entries for showcase media that is visible on the page. */
export function showcaseLd(items: ShowcaseItem[], name: string, path: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url: url(path),
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, item: mediaObjectLd(item) })),
  };
}
