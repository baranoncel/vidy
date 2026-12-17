import { modelPages } from "@/content/models";
import { showcaseItem, showcaseMedia, showcaseStill } from "@/content/showcase";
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

/** The picture beside a category in the Features menu: a real clip or image made with vidy. */
export interface MenuVisual {
  kind: "video" | "image";
  src: string;
  poster: string;
  width: number;
  height: number;
  label: string;
  title: string;
  text: string;
  href: string;
}

export interface NavGroup {
  id: string;
  name: string;
  blurb: string;
  links: NavLink[];
  visual: MenuVisual | null;
}

const EDITOR_STYLES_CDN = "https://cdn.vidy.ai/site/editor-styles";

function editorClip(id: string, label: string, title: string, text: string, href: string): MenuVisual {
  return { kind: "video", src: `${EDITOR_STYLES_CDN}/${id}.mp4`, poster: `${EDITOR_STYLES_CDN}/${id}.jpg`, width: 540, height: 960, label, title, text, href };
}

function showcaseVisual(id: string, title: string, text: string, href: string): MenuVisual | null {
  try {
    const item = showcaseItem(id);
    const media = showcaseMedia(item);
    return item.kind === "video"
      ? { kind: "video", src: media.preview!, poster: media.poster!, width: item.width, height: item.height, label: item.title, title, text, href }
      : { kind: "image", src: media.thumb!, poster: media.thumb!, width: item.width, height: item.height, label: item.title, title, text, href };
  } catch {
    return null;
  }
}

/** One picture per category; every clip was made with vidy itself (editor exports or showcase runs). */
function categoryVisual(id: string): MenuVisual | null {
  switch (id) {
    case "agents":
      return editorClip("bold-reel", "A talking video turned into a captioned vertical Reel by the AI video editor", "AI video editor", "Say the edit. Cuts, captions, voiceover and music on a real timeline.", "/app/editor/new");
    case "ai-video":
      return showcaseVisual("kling4-neon-street", "AI video generator", "Every top video model in one place, from a prompt or a picture.", "/tools/ai-video-generator");
    case "ai-image":
      return showcaseVisual("tpl-lifestyle-product", "AI image generator", "Product shots, thumbnails and scenes from one prompt.", "/tools/ai-image-generator");
    case "ai-audio":
      return showcaseVisual("kling-avatar-maya", "Voice, music and sound", "Voiceovers, songs and sound effects, ready for the timeline.", "/tools/text-to-speech");
    case "subtitles":
      return editorClip("karaoke-short", "Word-by-word karaoke captions on a vertical video", "Captions that keep up", "Every word timed, styled and highlighted as it is spoken.", "/tools/transcribe");
    case "editing":
      return editorClip("boxed-feed", "A 4:5 feed video with boxed captions and a warm look", "Quick edits", "Trim, crop, resize and speed up in the browser, free.", "/tools");
    default:
      return null;
  }
}

/** Ready requests for the AI video editor, shown under AI agents: each opens the editor with it typed in. */
const EDITOR_STARTS: { label: string; description: string; prompt: string }[] = [
  { label: "Make a Reel", description: "Vertical, captioned, with a hook and punch-in zooms.", prompt: "Turn this into a tight vertical Reel with bold captions, a hook and punch-in zooms." },
  { label: "Clip the best part", description: "One clean 30 second clip from a long recording.", prompt: "Find the strongest 30 seconds and cut it into a clip with captions." },
  { label: "Remove ums and pauses", description: "Filler words and dead air gone in one go.", prompt: "Remove the ums, uhs and long pauses so it feels tight." },
  { label: "Video from a script", description: "Voiceover, captions, visuals and music from a topic.", prompt: "Make a 30 second vertical video about " },
];

const editorStartHref = (prompt: string) => `/app/editor/new?prompt=${encodeURIComponent(prompt)}`;

export function toolNavGroups(): NavGroup[] {
  return TOOL_CATEGORIES.map((c) => {
    const tools = LIVE_TOOLS.filter((t) => t.category === c.id && !GENERATOR_METHODS.has(t.slug)).map((t) => ({ href: `/tools/${t.slug}`, label: t.name, description: t.tagline }));
    const extra = c.id === "agents" && tools.length ? EDITOR_STARTS.map((e) => ({ href: editorStartHref(e.prompt), label: e.label, description: e.description })) : [];
    return { id: c.id, name: c.name, blurb: c.blurb, links: [...tools, ...extra], visual: categoryVisual(c.id) };
  }).filter((g) => g.links.length > 0);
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
