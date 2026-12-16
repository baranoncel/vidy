import { SHOWCASE_DATE, showcaseMedia, type ShowcaseItem } from "@/content/showcase";
import { url } from "@/lib/seo";

/** ItemList of VideoObject and ImageObject entries for showcase media that is visible on the page. */
export function showcaseLd(items: ShowcaseItem[], name: string, path: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url: url(path),
    itemListElement: items.map((item, i) => {
      const media = showcaseMedia(item);
      const common = { name: item.title, description: item.prompt || item.title, creator: { "@type": "Organization", name: "Vidy" }, uploadDate: SHOWCASE_DATE };
      return {
        "@type": "ListItem",
        position: i + 1,
        item:
          item.kind === "video"
            ? { "@type": "VideoObject", ...common, contentUrl: media.video, thumbnailUrl: media.poster, duration: `PT${item.seconds ?? 5}S`, width: item.width, height: item.height }
            : { "@type": "ImageObject", ...common, contentUrl: media.image, thumbnailUrl: media.thumb, width: item.width, height: item.height },
      };
    }),
  };
}
