import { FAL_TOOLS, getToolModel, type Values } from "@/lib/tools/fal-tools";
import { generatorPath } from "@/lib/tools/generator";
import { ALL_MEDIA, showcaseHref, showcaseItem, showcaseMedia, type ShowcaseItem } from "./showcase";
import { CATALOG_TEMPLATES } from "./template-catalog";
import { TEMPLATE_RUN_PROMPTS } from "./template-catalog/run-prompts";
import type { TemplateCategoryId } from "./template-categories";

/**
 * A template is a ready-made generator setup: model, settings and a full
 * prompt, shown with the real result it produced. The prompt, model and
 * settings live on the preview's showcase item, so "Use template" opens the
 * tool exactly as the preview was made.
 */

export type TemplateUse = "ads" | "ecommerce" | "social" | "people" | "food" | "travel" | "real-estate" | "film" | "design";

export const TEMPLATE_USES: Record<TemplateUse, string> = {
  ads: "Ads",
  ecommerce: "E-commerce",
  social: "Social media",
  people: "People and portraits",
  food: "Food",
  travel: "Travel and nature",
  "real-estate": "Real estate",
  film: "Film and story",
  design: "Design",
};

export interface Template {
  slug: string;
  name: string;
  /** One line for cards. */
  summary: string;
  /** Meta description, 110 to 160 characters. */
  description: string;
  /** Primary gallery category. */
  category: TemplateCategoryId;
  /** Showcase id of the result this template produced. */
  preview: string;
  uses: TemplateUse[];
  /** How to make it your own. */
  tips: string[];
}

const CORE_TEMPLATES: Template[] = [
  // Text to video
  {
    slug: "product-ad-vertical",
    category: "product-ads",
    name: "Vertical product ad",
    summary: "A moody 9:16 product reveal for Reels, TikTok and Shorts.",
    description: "An AI video template for a vertical product ad: slow macro push-in, rim light and room for text. Made with Kling 4.0 in 9:16.",
    preview: "tpl-product-ad-vertical",
    uses: ["ads", "ecommerce", "social"],
    tips: ["Replace the earbud case with your product and its material, such as brushed steel or frosted glass.", "Keep one light move and one camera move so the motion stays clean.", "Leave the empty space at the top if you will add a headline in the editor."],
  },
  {
    slug: "cinematic-drone-shot",
    category: "travel",
    name: "Cinematic drone shot",
    summary: "A sweeping aerial reveal over forest and lake at golden hour.",
    description: "An AI video template for a cinematic drone shot: one continuous aerial glide that reveals a lake at golden hour. Made with MiniMax H3.",
    preview: "tpl-cinematic-drone",
    uses: ["travel", "film"],
    tips: ["Swap the landscape and the reveal, for example a coastline that reveals a lighthouse.", "Say \"one continuous shot, no cuts\" to keep the move smooth.", "Name the time of day and where the sun is to control the light."],
  },
  {
    slug: "ugc-selfie-review",
    category: "ugc-ads",
    name: "UGC selfie review",
    summary: "A handheld creator-style product recommendation with a spoken line.",
    description: "An AI video template for a UGC-style selfie review with speech and natural phone shake. Made with Seedance 2.5 Flash in 9:16 with sound.",
    preview: "tpl-ugc-testimonial",
    uses: ["ads", "social", "ecommerce"],
    tips: ["Write the exact line in quotes; keep it under 15 words for a 5 second clip.", "Describe the product by color and shape so it reads clearly on camera.", "Keep Generate sound on so the voice is included."],
  },
  {
    slug: "food-macro-b-roll",
    category: "food",
    name: "Food macro B-roll",
    summary: "A slow-motion macro close-up of food with a gentle orbit.",
    description: "An AI video template for food B-roll: honey drizzling on pancakes in slow-motion macro with a slow orbit. Made with MiniMax H3 in 9:16.",
    preview: "tpl-food-macro",
    uses: ["food", "social", "ads"],
    tips: ["Change the dish and the action, such as cheese pulling or syrup pouring.", "Name the surface and the light, for example a dark wooden table and warm side light.", "Use 9:16 for Reels and Shorts, 16:9 for recipe videos."],
  },
  {
    slug: "anime-action-scene",
    category: "anime",
    name: "Anime action scene",
    summary: "A hand-drawn anime look with fast camera moves and sound.",
    description: "An AI video template for an anime action scene with speed lines, a whip pan and dramatic sound. Made with Grok Imagine 1.5 in 16:9.",
    preview: "tpl-anime-action",
    uses: ["film", "social"],
    tips: ["Start the prompt with the style, such as 2D hand-drawn anime.", "Describe one action beat and one camera move.", "Add the sounds you want at the end of the prompt."],
  },
  {
    slug: "real-estate-walkthrough",
    category: "real-estate",
    name: "Real estate walkthrough",
    summary: "A smooth gimbal glide through a bright apartment.",
    description: "An AI video template for a real estate walkthrough: one steady gimbal shot from hallway to balcony. Made with FLUX 3.1 Video, 10 seconds.",
    preview: "tpl-real-estate-walkthrough",
    uses: ["real-estate"],
    tips: ["List the rooms in the order the camera passes them.", "Say \"no people\" for a clean listing look.", "For your own property, start from a photo with image to video instead."],
  },
  // Image to video
  {
    slug: "product-turntable",
    category: "product-ads",
    name: "Product turntable",
    summary: "Turn a packshot into a slow spin with moving highlights.",
    description: "An image to video template that turns a product photo into a slow turntable spin with moving studio light. Made with Kling 4.0.",
    preview: "tpl-product-turntable",
    uses: ["ecommerce", "ads"],
    tips: ["Upload your product on a plain background for the cleanest spin.", "Name the material so the highlights behave correctly.", "Keep \"no other objects appear\" in the prompt."],
  },
  {
    slug: "bring-a-portrait-to-life",
    category: "studio-portraits",
    name: "Bring a portrait to life",
    summary: "Subtle, natural motion for a still portrait.",
    description: "An image to video template that brings a portrait to life with a blink, a breath and a slow smile. Made with Kling 4.0.",
    preview: "tpl-portrait-come-alive",
    uses: ["people", "social"],
    tips: ["Use a sharp, front-facing portrait.", "Ask for small movements; big gestures can change the face.", "Keep the line that says the face and clothing stay exactly as in the photo."],
  },
  {
    slug: "fashion-lookbook-motion",
    category: "fashion-editorial",
    name: "Fashion lookbook motion",
    summary: "An outfit photo becomes a walking lookbook clip.",
    description: "An image to video template that turns a full-body outfit photo into a walking fashion clip with a tracking camera. Made with Grok Imagine 1.5.",
    preview: "tpl-fashion-lookbook",
    uses: ["people", "ecommerce", "social"],
    tips: ["Upload a full-body photo with the whole outfit in frame.", "Describe how the fabric moves.", "Say the outfit stays identical to the image."],
  },
  {
    slug: "landscape-timelapse",
    category: "travel",
    name: "Landscape timelapse",
    summary: "Clouds and light move over a still landscape.",
    description: "An image to video template that turns a landscape photo into a timelapse of moving clouds and changing light. Made with MiniMax H3.",
    preview: "tpl-landscape-timelapse",
    uses: ["travel", "film"],
    tips: ["Works best with a wide landscape that has sky or clouds.", "Say which parts move and which stay still.", "Ask for a slight slow zoom to add depth."],
  },
  {
    slug: "food-comes-alive",
    category: "food",
    name: "Food comes alive",
    summary: "Steam, drips and motion on a food photo.",
    description: "An image to video template that adds rising steam and slow-motion movement to a food photo. Made with MiniMax H3 for menus and social posts.",
    preview: "tpl-food-comes-alive",
    uses: ["food", "social"],
    tips: ["Use a close-up of one dish.", "Describe one or two small motions, like steam and a single drop.", "Keep the plating unchanged by saying so."],
  },
  // Image generation
  {
    slug: "studio-packshot",
    category: "product-ads",
    name: "Studio packshot",
    summary: "A clean product photo on a seamless gray background.",
    description: "An AI image template for an e-commerce packshot: centered product, seamless gray background, soft light and a contact shadow. Made with FLUX 3.1.",
    preview: "tpl-studio-packshot",
    uses: ["ecommerce"],
    tips: ["Replace the sneaker with your product, its color and material.", "Name the detail that must be sharp, such as the label.", "Use the result as the start frame for a product turntable."],
  },
  {
    slug: "lifestyle-product-scene",
    category: "product-ads",
    name: "Lifestyle product scene",
    summary: "A product in a sunlit, editorial real-world setting.",
    description: "An AI image template for a lifestyle product shot on a sunlit bathroom shelf with soft leaf shadows. Made with Seedream 5.5 in 3:4.",
    preview: "tpl-lifestyle-product",
    uses: ["ecommerce", "ads", "social"],
    tips: ["Swap the bottle for your product and the shelf for a fitting place.", "Add two or three props that tell the story.", "Name the light, such as morning sun through a window."],
  },
  {
    slug: "youtube-thumbnail",
    category: "graphic-design",
    name: "YouTube thumbnail",
    summary: "A bold 16:9 thumbnail with a readable headline.",
    description: "An AI image template for a YouTube thumbnail with a person, a stack of gold coins and a bold headline. Made with Nano Banana in 16:9.",
    preview: "tpl-youtube-thumbnail",
    uses: ["social", "design"],
    tips: ["Put the headline in quotes and keep it to 3 to 5 words.", "Say where the person and the object sit in the frame.", "Ask for high contrast and a blurred background."],
  },
  {
    slug: "professional-headshot",
    category: "studio-portraits",
    name: "Professional headshot",
    summary: "A studio-lit corporate portrait for profiles and teams.",
    description: "An AI image template for a professional headshot with studio light, a navy blazer and a soft blurred backdrop. Made with FLUX 3.1.",
    preview: "tpl-pro-headshot",
    uses: ["people"],
    tips: ["Describe the person, hair and clothing.", "Keep the 85mm lens and soft key light for a flattering look.", "For your own face, edit a real photo with the AI image editor instead."],
  },
  {
    slug: "event-poster",
    category: "posters",
    name: "Event poster",
    summary: "A Y2K-style poster with legible event text.",
    description: "An AI image template for an event poster with chrome lettering, a holographic background and readable details. Made with Nano Banana.",
    preview: "tpl-event-poster",
    uses: ["design", "social"],
    tips: ["Put the event name, date and city in quotes.", "Name one style, such as Y2K, Swiss or retro screen print.", "Check the text before you print; regenerate if a letter is off."],
  },
  {
    slug: "cinematic-film-still",
    category: "cinematic",
    name: "Cinematic film still",
    summary: "A movie-like frame to use as a start image for video.",
    description: "An AI image template for a cinematic film still: a lone hiker above a sea of clouds with a teal and orange grade. Made with FLUX 3.1.",
    preview: "tpl-film-still",
    uses: ["film", "travel"],
    tips: ["Describe one subject, the place and the time of day.", "Name the grade and grain for a film look.", "Animate it afterwards with image to video."],
  },
  // Image editing
  {
    slug: "new-background",
    category: "transformations",
    name: "New background",
    summary: "Keep the person, replace the scene behind them.",
    description: "An AI image editing template that keeps the person exactly as they are and replaces the background with a bright office. Made with FLUX 3.1 Edit.",
    preview: "tpl-new-background",
    uses: ["people", "ecommerce"],
    tips: ["List what must stay: face, hair, pose, clothing.", "Describe the new scene and its light.", "Ask to match the color temperature and shadows."],
  },
  {
    slug: "outfit-swap",
    category: "fashion-editorial",
    name: "Outfit swap",
    summary: "Change the clothes, keep the person and the scene.",
    description: "An AI image editing template that changes an outfit to a cream linen suit and keeps the face, pose and background. Made with FLUX 3.1 Edit.",
    preview: "tpl-outfit-swap",
    uses: ["people", "ecommerce"],
    tips: ["Upload a full-body photo.", "Describe the new outfit item by item.", "Say that the face, pose and background stay identical."],
  },
  {
    slug: "place-product-in-scene",
    category: "product-ads",
    name: "Place a product in a scene",
    summary: "Combine a product photo with a room photo.",
    description: "An AI image editing template that places a product from one photo into the scene of another with matching light. Made with Seedream 5.5 Edit.",
    preview: "tpl-product-in-scene",
    uses: ["ecommerce", "ads"],
    tips: ["Upload the product first and the scene second.", "Say where the product goes and at what scale.", "Ask for a contact shadow so it sits naturally."],
  },
  {
    slug: "golden-hour-relight",
    category: "real-estate",
    name: "Golden hour relight",
    summary: "Change the light, keep every object in place.",
    description: "An AI image editing template that relights a room as late golden hour with long warm shadows and keeps the composition. Made with FLUX 3.1 Edit.",
    preview: "tpl-golden-hour-relight",
    uses: ["real-estate", "design"],
    tips: ["Say where the light comes from.", "Describe the shadows you want.", "Keep \"do not change any objects\" in the prompt."],
  },
  {
    slug: "photo-to-illustration",
    category: "art-styles",
    name: "Photo to illustration",
    summary: "Redraw a photo as a flat vector illustration.",
    description: "An AI image editing template that redraws a portrait as a flat vector illustration with bold outlines and five colors. Made with Seedream 5.5 Edit.",
    preview: "tpl-photo-to-illustration",
    uses: ["design", "people"],
    tips: ["Name the style and the number of colors.", "Ask to keep the pose and recognizable features.", "Try other styles, such as watercolor or 3D clay."],
  },
];

/** The hand-made first templates, then the generated catalog. */
export const TEMPLATES: Template[] = [...CORE_TEMPLATES, ...CATALOG_TEMPLATES];

const BY_SLUG = new Map(TEMPLATES.map((t) => [t.slug, t]));

export function getTemplate(slug: string): Template | null {
  return BY_SLUG.get(slug) ?? null;
}

export function templatesInCategory(id: TemplateCategoryId): Template[] {
  return TEMPLATES.filter((t) => t.category === id);
}

export function templatePreview(t: Template): ShowcaseItem {
  return showcaseItem(t.preview);
}

/** The images the preview started from, if any (image to video and edits). */
export function templateInputs(t: Template): ShowcaseItem[] {
  const item = templatePreview(t);
  return (item.inputs ?? (item.from ? [item.from] : [])).map(showcaseItem);
}

export function templatesForTool(toolId: string): Template[] {
  return TEMPLATES.filter((t) => templatePreview(t).toolId === toolId);
}

/** Up to n templates, taking one per category in turn so a short row shows range. */
export function spreadAcrossCategories(list: Template[], n: number): Template[] {
  const queues = new Map<TemplateCategoryId, Template[]>();
  for (const t of list) queues.set(t.category, [...(queues.get(t.category) ?? []), t]);
  const out: Template[] = [];
  for (let round = 0; out.length < n && out.length < list.length; round++) {
    for (const q of queues.values()) if (q[round] && out.length < n) out.push(q[round]);
  }
  return out;
}

/** "Use template": the generator, set up with the template's pictures, for generator runs; the tool itself for the rest. */
export function templateHref(t: Template): string {
  const item = templatePreview(t);
  const path = generatorPath(item.toolId);
  if (path) return `${path}?template=${encodeURIComponent(t.slug)}`;
  const runPrompt = TEMPLATE_RUN_PROMPTS[t.slug];
  return showcaseHref(runPrompt ? { ...item, prompt: runPrompt } : item);
}

/** Templates whose preview exists, in catalog order; used to keep the catalog honest in tests. */
export function previewedTemplates(): Template[] {
  return TEMPLATES.filter((t) => ALL_MEDIA.some((s) => s.id === t.preview));
}

const TEMPLATE_KINDS: Record<string, string> = {
  "text-to-video": "AI video template",
  "image-to-video": "AI video template",
  "frames-to-video": "AI video template",
  "reference-to-video": "AI video template",
  "ai-image-generator": "AI image template",
  "ai-image-editor": "AI photo editing template",
};

/** "Vertical product ad: AI video template", the page title. */
export function templateTitle(t: Template): string {
  return `${t.name}: ${TEMPLATE_KINDS[templatePreview(t).toolId] ?? "AI template"}`;
}

export interface TemplateGroup {
  /** fal tool id, also the section anchor. */
  toolId: string;
  name: string;
  intro: string;
}

/** Gallery sections, in page order. */
export const TEMPLATE_GROUPS: TemplateGroup[] = [
  { toolId: "text-to-video", name: "Text to video", intro: "Start from a written shot: product ads, drone shots, UGC reviews, anime and walkthroughs." },
  { toolId: "image-to-video", name: "Image to video", intro: "Give a photo motion. Each preview starts from the image shown with it, and you upload your own." },
  { toolId: "ai-image-generator", name: "Images", intro: "Packshots, lifestyle scenes, headshots, thumbnails and posters from one prompt." },
  { toolId: "ai-image-editor", name: "Image editing", intro: "Change the background, outfit, light or style of a photo you already have." },
];

/** Same category first, then the same tool, then a shared use; never the template itself. */
export function relatedTemplates(t: Template, limit = 4): Template[] {
  const tool = templatePreview(t).toolId;
  const others = TEMPLATES.filter((o) => o.slug !== t.slug);
  const rank = (o: Template) => (o.category === t.category ? 0 : templatePreview(o).toolId === tool ? 1 : o.uses.some((u) => t.uses.includes(u)) ? 2 : 3);
  return others
    .map((o, i) => ({ o, r: rank(o), i }))
    .filter((x) => x.r < 3)
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.o);
}

export interface SettingRow {
  label: string;
  value: string;
}

/** The model and every non-prompt setting of the preview run, with the labels the tool shows. */
export function templateSettings(t: Template): SettingRow[] {
  const item = templatePreview(t);
  const model = getToolModel(FAL_TOOLS[item.toolId], item.model);
  const rows: SettingRow[] = [{ label: "Model", value: model.label }];
  for (const field of model.fields) {
    const value = item.settings[field.name];
    if (value === undefined) continue;
    if (field.kind === "select") rows.push({ label: field.label, value: field.options.find((o) => o.value === String(value))?.label ?? String(value) });
    else if (field.kind === "toggle") rows.push({ label: field.label, value: value ? "On" : "Off" });
    else if (field.kind === "number") rows.push({ label: field.label, value: `${value}${field.unit ? ` ${field.unit}` : ""}` });
  }
  return rows;
}

/** The preview run's values with its input images in the model's media fields, for an exact price quote. */
export function templateRunValues(t: Template): Values {
  const item = templatePreview(t);
  const model = getToolModel(FAL_TOOLS[item.toolId], item.model);
  const urls = templateInputs(t).map((i) => showcaseMedia(i).image!);
  const media: Values = {};
  for (const field of model.fields) {
    if (field.kind !== "media" || !urls.length) continue;
    media[field.name] = field.multiple ? urls : urls[0];
  }
  return { ...item.settings, prompt: item.prompt, ...media };
}
