import { SHOWCASE_CDN, showcaseItem, showcaseMedia } from "./showcase";

/**
 * Ready-made characters and products anyone can drop into a generation as a
 * reference or a start frame. Every picture is one of our own AI-generated
 * showcase images (no real people, no brands), so the server accepts these
 * exact URLs next to the user's own uploads.
 */

export type ElementKind = "character" | "product";

export interface LibraryElement {
  /** Showcase id of the picture. */
  id: string;
  kind: ElementKind;
  /** The default @name in a prompt. */
  name: string;
  /** What the picture shows, for alt text and the picker. */
  label: string;
}

const CHARACTERS: [string, string, string][] = [
  ["src-maya-portrait", "maya", "Woman in a cream sweater"],
  ["t-influencer-street-style", "zuri", "Streetwear creator with box braids"],
  ["src-a-party-woman", "mei", "Smiling woman in a yellow top"],
  ["src-a-selfie-man", "jun", "Man in a beanie taking a selfie"],
  ["src-a-office-woman", "grace", "Woman in a mustard blazer"],
  ["src-a-tshirt-man", "arjun", "Man in a gray T-shirt in a kitchen"],
  ["t-influencer-quiet-luxury", "elena", "Woman with curls in camel tailoring"],
  ["src-a-beach-man", "kofi", "Man in a linen shirt on a beach"],
  ["src-c-dance-photo", "lia", "Woman in a crop top and baggy jeans"],
  ["src-a-park-man", "marco", "Man in a denim shirt in a park"],
  ["src-b-casual-bench", "sofia", "Woman in a gray hoodie on a bench"],
  ["src-f-front-man", "leo", "Man with curly hair in a green tee"],
  ["t-influencer-silver-traveler", "ada", "Woman in her 60s with a silver pixie cut"],
  ["src-a-hoodie-man", "theo", "Man in a gray hoodie and jeans"],
  ["src-e-cafe-woman", "nadia", "Woman with long dark hair in a cafe"],
  ["src-b-kitchen-snapshot", "sam", "Man with glasses in a gray tee"],
  ["src-nt-portrait", "kira", "Woman in a red bomber jacket"],
  ["src-b-golden-field", "noah", "Young man with wavy hair in a field"],
  ["src-f-park-woman", "clara", "Smiling woman in a cream sweater"],
  ["src-f-cafe-man", "walter", "Older man with a gray beard in a cafe"],
  ["src-a-street-woman", "rosa", "Woman in a pink summer dress"],
  ["src-nt-dancer", "dev", "Dancer in a gray tracksuit"],
  ["src-d-pier-woman", "ines", "Woman in a red coat on a lake pier"],
  ["src-b-leafy-street", "joan", "Woman with short gray hair in a cardigan"],
];

const PRODUCTS: [string, string, string][] = [
  ["tpl-studio-packshot", "sneaker", "White leather sneaker"],
  ["src-b-serum-bottle", "serum", "Frosted glass serum bottle"],
  ["flux-perfume-bottle", "perfume", "Glass perfume bottle"],
  ["t-luxury-watch-macro", "watch", "Steel watch with a green dial"],
  ["src-a-ceramic-mug", "mug", "Speckled ceramic mug"],
  ["src-b-soy-candle", "candle", "Soy candle in a ceramic jar"],
  ["src-b-amber-bottle", "bottle", "Amber apothecary bottle"],
  ["src-b-beach-sunglasses", "sunglasses", "Tortoiseshell sunglasses"],
  ["src-b-diamond-ring", "ring", "Gold solitaire ring"],
  ["tpl-lifestyle-product", "skincare", "Amber skincare dropper bottle"],
  ["t-sunlit-room-chair", "chair", "Oak lounge chair"],
];

export const LIBRARY: LibraryElement[] = [
  ...CHARACTERS.map(([id, name, label]) => ({ id, kind: "character" as const, name, label })),
  ...PRODUCTS.map(([id, name, label]) => ({ id, kind: "product" as const, name, label })),
];

export interface LibraryPicture extends LibraryElement {
  url: string;
  thumb: string;
  width: number;
  height: number;
}

/**
 * Library pictures re-made after their first publish. R2 keys are never overwritten, so the new
 * JPEG has its own key. tpl-lifestyle-product: the first run printed a garbled label (2026-12-17).
 */
const REPUBLISHED_KEYS: Readonly<Record<string, string>> = {
  "tpl-lifestyle-product": "library/tpl-lifestyle-product-v2.jpg",
};

/** The R2 key of a library picture's JPEG copy (scripts/publish-library.ts). */
export function libraryKey(id: string): string {
  return REPUBLISHED_KEYS[id] ?? `library/${id}.jpg`;
}

/** The library with each picture's full image (a JPEG every model reads), thumbnail and size. */
export function libraryPictures(kind?: ElementKind): LibraryPicture[] {
  return LIBRARY.filter((e) => !kind || e.kind === kind).map((e) => {
    const item = showcaseItem(e.id);
    const media = showcaseMedia(item);
    return { ...e, url: `${SHOWCASE_CDN.replace(/\/showcase$/, "")}/${libraryKey(e.id)}`, thumb: media.thumb!, width: item.width, height: item.height };
  });
}

/** Earlier copies stay valid inputs, so a saved run that used one can still be re-run. */
const SUPERSEDED_URLS = Object.keys(REPUBLISHED_KEYS).map((id) => `${SHOWCASE_CDN.replace(/\/showcase$/, "")}/library/${id}.jpg`);
const URLS = new Set([...libraryPictures().map((p) => p.url), ...SUPERSEDED_URLS]);

/** A library picture's exact URL, the only non-upload media a run accepts. */
export function isLibraryUrl(url: string): boolean {
  return URLS.has(url);
}
