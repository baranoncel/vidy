import { modelPages } from "@/content/models";
import { showcaseStill } from "@/content/showcase";
import { TEMPLATE_CATEGORIES } from "@/content/template-categories";
import { getTemplate, templatePreview, TEMPLATES } from "@/content/templates";
import { getLiveTool, LIVE_TOOLS, TOOL_CATEGORIES } from "@/content/tools";
import type { MenuCategory, MenuModel } from "./MegaMenus";

export interface NavLink {
  href: string;
  label: string;
  description?: string;
}

/** Header and footer links come from the live tool catalog, so no link points at an unpublished page. */
/** Ways of using the AI video generator, not features of their own: their pages stay for search, the menu leaves them out. */
const GENERATOR_METHODS = new Set(["text-to-video", "image-to-video", "frames-to-video", "reference-to-video"]);

export function toolNavGroups(): { id: string; name: string; links: NavLink[] }[] {
  return TOOL_CATEGORIES.map((c) => ({
    id: c.id,
    name: c.name,
    links: LIVE_TOOLS.filter((t) => t.category === c.id && !GENERATOR_METHODS.has(t.slug)).map((t) => ({ href: `/tools/${t.slug}`, label: t.name, description: t.tagline })),
  })).filter((g) => g.links.length > 0);
}

export function agentLinks(): NavLink[] {
  return LIVE_TOOLS.filter((t) => t.category === "agents").map((t) => ({ href: `/tools/${t.slug}`, label: t.name, description: t.tagline }));
}

/** The quick links under the header, in order; only live tools are shown. */
const SHORTCUTS: [string, string][] = [
  ["ai-video-generator", "AI Video"],
  ["ai-image-generator", "AI Image"],
  ["ai-video-editor", "AI Video Editor"],
  ["ai-influencer-generator", "AI Influencer"],
  ["motion-transfer", "Motion Transfer"],
  ["swap-person-in-video", "Swap Person"],
  ["lip-sync", "Lip Sync"],
  ["talking-avatar", "Talking Avatar"],
  ["ai-video-translator", "Video Translator"],
  ["video-upscaler", "Video Upscaler"],
  ["background-remover", "Background Remover"],
  ["text-to-speech", "Text to Speech"],
];

export function shortcutLinks(): NavLink[] {
  return SHORTCUTS.filter(([slug]) => getLiveTool(slug)).map(([slug, label]) => ({ href: `/tools/${slug}`, label }));
}

export function menuModels(): { video: MenuModel[]; image: MenuModel[] } {
  const toMenu = (m: ReturnType<typeof modelPages>[number]): MenuModel => ({ slug: m.slug, family: m.family.id, label: m.label, inputs: m.inputs.join(", ") });
  const pages = modelPages();
  return { video: pages.filter((m) => m.kind === "video").map(toMenu), image: pages.filter((m) => m.kind === "image").map(toMenu) };
}

export function menuTemplates(): { categories: MenuCategory[]; total: number; feature: { href: string; image: string; title: string } | null } {
  const counts = new Map<string, number>();
  for (const t of TEMPLATES) counts.set(t.category, (counts.get(t.category) ?? 0) + 1);
  const categories = TEMPLATE_CATEGORIES.filter((c) => counts.get(c.id)).map((c) => ({ id: c.id, name: c.name, count: counts.get(c.id)! }));
  const featured = getTemplate("ugc-earbuds-unboxing-ad");
  const feature = featured ? { href: `/templates/${featured.slug}`, image: showcaseStill(templatePreview(featured)), title: featured.name } : null;
  return { categories, total: TEMPLATES.length, feature };
}
