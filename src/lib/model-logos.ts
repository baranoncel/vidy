/**
 * Who makes each model and which logo it shows. Slugs are matched without
 * fal's "fal-ai/" prefix, so a model reads the same whether fal hosts it under
 * its own name or the maker's. Order matters: specific families come first.
 */
interface ModelBrand {
  match: RegExp;
  maker: string;
  /** File name in public/brands; null where no logo is on file. */
  logo: string | null;
}

const BRANDS: ModelBrand[] = [
  { match: /^veo/, maker: "Google", logo: "google" },
  { match: /^(nano-banana|google\/gemini)/, maker: "Google", logo: "gemini" },
  { match: /^google\//, maker: "Google", logo: "google" },
  { match: /^minimax\/hailuo/, maker: "MiniMax", logo: "hailuo" },
  { match: /^minimax\//, maker: "MiniMax", logo: "minimax" },
  { match: /^recraft\//, maker: "Recraft", logo: "recraft" },
  { match: /^kling(-video)?\//, maker: "Kuaishou", logo: "kling" },
  { match: /^bytedance\//, maker: "ByteDance", logo: "bytedance" },
  { match: /^(blackforestlabs\/|flux-2)/, maker: "Black Forest Labs", logo: "flux" },
  { match: /^pixverse\//, maker: "PixVerse", logo: "pixverse" },
  { match: /^(alibaba\/)?qwen/, maker: "Alibaba", logo: "qwen" },
  { match: /^(alibaba|wan)\//, maker: "Alibaba", logo: "alibaba" },
  { match: /^xai\//, maker: "xAI", logo: "grok" },
  { match: /^(lightricks\/|ltx)/, maker: "Lightricks", logo: "lightricks" },
  { match: /^luma\//, maker: "Luma", logo: "luma" },
  { match: /^ideogram\//, maker: "Ideogram", logo: "ideogram" },
  { match: /^krea\//, maker: "Krea", logo: "krea" },
  { match: /^vidu\//, maker: "Vidu", logo: "vidu" },
  { match: /^elevenlabs\//, maker: "ElevenLabs", logo: "elevenlabs" },
  { match: /^sync-lipsync\//, maker: "Sync Labs", logo: "sync" },
  { match: /^topaz\//, maker: "Topaz Labs", logo: "topaz" },
  { match: /^bria\//, maker: "Bria", logo: "bria" },
  { match: /^mirelo-ai\//, maker: "Mirelo", logo: null },
  { match: /^sonilo\//, maker: "Sonilo", logo: null },
  { match: /^veed\//, maker: "VEED", logo: null },
  { match: /^birefnet\//, maker: "BiRefNet", logo: null },
  { match: /^mureka\//, maker: "Mureka", logo: null },
  { match: /^stable-audio/, maker: "Stability AI", logo: null },
];

function brandOf(slug: string): ModelBrand | undefined {
  const bare = slug.replace(/^fal-ai\//, "");
  return BRANDS.find((b) => b.match.test(bare));
}

export function modelMaker(slug: string): string {
  const brand = brandOf(slug);
  if (brand) return brand.maker;
  const first = slug.replace(/^fal-ai\//, "").split("/")[0] ?? slug;
  return first.charAt(0).toUpperCase() + first.slice(1);
}

/** The model's own mark, or its maker's where the model has none, served from /brands. */
export function modelLogo(slug: string): string | null {
  const logo = brandOf(slug)?.logo;
  return logo ? `/brands/${logo}.svg` : null;
}
