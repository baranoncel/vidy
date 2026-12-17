/**
 * Social video templates: kinds of video the AI editor makes, each a recipe of
 * its own tools. Picking one sends the recipe with the user's request, so the
 * agent follows a tested plan instead of inventing one (fewer rounds, lower
 * cost). Every example was made in this editor by sending that recipe.
 */
import type { EditorStyle } from "./styles";
import { getEditorStyle, styleMedia } from "./styles";

export type TemplateInput = "footage" | "topic";

export interface EditorTemplate {
  id: string;
  name: string;
  /** What it is for, shown on the card. */
  use: string;
  description: string;
  /** "footage": edits the user's own video. "topic": made from a short brief with stock footage. */
  input: TemplateInput;
  aspect: EditorStyle["aspect"];
  /** Placeholder for the prompt box once the template is picked. */
  ask: string;
  /** The plan sent to the agent with the request. */
  recipe: string;
  /** The brief the example was made from. */
  example: string;
  /** Example media: a style's preview, or its own files under site/editor-templates (length in seconds). */
  media: { styleId: string } | { seconds: number };
}

/** Music rule shared by every recipe: an added audio file is the music, otherwise generate one track. */
const MUSIC = (mood: string, volume: number) =>
  `Music: if the user added an audio file, place it under the whole video at volume ${volume}; otherwise call generate_music once (${mood}) at volume ${volume}.`;

export const EDITOR_TEMPLATES: EditorTemplate[] = [
  {
    id: "talking-reel",
    name: "Talking-head Reel",
    use: "Creators, coaches, founders",
    description: "Your talk to camera, cut tight, with a hook, big captions and punch-in zooms.",
    input: "footage",
    aspect: "9:16",
    ask: "Anything to add? e.g. keep it under 45 seconds",
    recipe:
      "If the video is longer than 60 seconds, first keep the strongest continuous 30 to 45 seconds with keep_words. Then call apply_style with bold-reel and a punchy hook of at most 5 words written from what is said.",
    example: "A short talk to camera",
    media: { styleId: "bold-reel" },
  },
  {
    id: "faceless-explainer",
    name: "Faceless explainer",
    use: "Faceless channels, education",
    description: "A topic becomes a voiced explainer: stock shots on every line, word-by-word captions, music.",
    input: "topic",
    aspect: "9:16",
    ask: "The topic, e.g. why honeybees matter",
    recipe: `set_aspect_ratio 9:16. Write a 15 second spoken script (about 37 words): a curiosity hook as the first sentence, then two or three surprising facts, then a short closing line. Call generate_voiceover with karaoke captions. Cover the whole length with add_stock_video shots, one per sentence (3 to 4 seconds each, back to back, no gaps). Every shot shows the topic's main subject (bees for a video about bees), in a setting or action that fits its sentence. add_text the hook in 4 words or fewer at the top (large, pop, white, no box) for the first 2.5 seconds. ${MUSIC("calm and curious, no vocals", 0.12)}`,
    example: "Why honeybees matter",
    media: { seconds: 15 },
  },
  {
    id: "product-ad",
    name: "Product ad",
    use: "Shops, launches, paid social",
    description: "Your product shots with a benefit hook, feature callouts, a call to action and an upbeat beat.",
    input: "footage",
    aspect: "9:16",
    ask: "The product and its best points, e.g. earbuds, 30 hour battery, deep bass",
    recipe: `set_aspect_ratio 9:16. add_text a benefit hook at the top (xl, pop, white, no box) for the first 2 seconds. Then two or three feature callouts of 2 to 4 words each (bottom, medium, slide-up, white on a dark box rgba(0,0,0,0.6)), about 2 seconds each, back to back. End with a call to action at the top for the last 2 seconds, after the hook is gone (large, pop, black text on a #DFFF1A box), so the product stays clear. zoom_segments with a few gentle punch-ins, color_grade vivid. ${MUSIC("upbeat and modern, no vocals", 0.8)}`,
    example: "Earbuds: 30 hour battery, deep bass, waterproof",
    media: { seconds: 5 },
  },
  {
    id: "ugc-testimonial",
    name: "UGC testimonial",
    use: "Brands, reviews, ads",
    description: "A selfie review turned into an ad: cleaned up, captioned word by word, with a hook and a call to action.",
    input: "footage",
    aspect: "9:16",
    ask: "The product name and the offer, e.g. Glow cream, 20% off this week",
    recipe:
      "Call apply_style with karaoke-short and a hook of at most 5 words from what is said. Then add_text the product name and offer as a call to action for the last 2 seconds (center, large, pop, black text on a #DFFF1A box).",
    example: "A selfie review of a face cream",
    media: { seconds: 5 },
  },
  {
    id: "travel-montage",
    name: "Travel montage",
    use: "Travel, places, events",
    description: "A place in fast, cinematic shots cut to music, with a title and a closing line.",
    input: "topic",
    aspect: "9:16",
    ask: "The place, e.g. Iceland in winter",
    recipe: `set_aspect_ratio 9:16. Five add_stock_video shots of the place, 2 seconds each, back to back: a wide establishing shot first, then landscapes, details and people, ending on a golden or blue hour shot. add_text the place name in the center (xl, fade, white, no box) over the first 2.5 seconds and a short closing line (bottom, medium, fade) over the last 2 seconds. color_grade cinematic, fade in and out. ${MUSIC("cinematic and uplifting, no vocals", 0.8)}`,
    example: "Iceland",
    media: { seconds: 10 },
  },
  {
    id: "recipe-short",
    name: "Recipe short",
    use: "Food creators, restaurants",
    description: "A dish in numbered steps over close cooking shots, warm and quick, ending on the plate.",
    input: "topic",
    aspect: "9:16",
    ask: "The dish, e.g. fluffy pancakes",
    recipe: `set_aspect_ratio 9:16. Four add_stock_video shots, 2.5 seconds each, back to back: ingredients, mixing, cooking, the finished plate. On each, the step as short numbered text (bottom, medium, slide-up, white on a dark box rgba(0,0,0,0.6)), for example "1. Whisk the batter". add_text the dish name at the top (large, pop, white on a dark box rgba(0,0,0,0.55)) for the first 2.5 seconds and "Save this recipe" at the top for the last 2 seconds (large, pop, black text on a #DFFF1A box). color_grade warm. ${MUSIC("light lo-fi, no vocals", 0.7)}`,
    example: "Fluffy pancakes",
    media: { seconds: 10 },
  },
  {
    id: "top-list",
    name: "Top 3 list",
    use: "Tips, rankings, how-tos",
    description: "A hook, then three numbered points, each on its own shot, and a follow prompt to finish.",
    input: "topic",
    aspect: "9:16",
    ask: "The list, e.g. 3 habits for better sleep",
    recipe: `set_aspect_ratio 9:16. add_stock_video one shot for the hook (2.5 seconds) and one for each of the three points (3.5 seconds each), back to back. add_text the hook in the center (xl, pop, white, no box) over the first shot, then each point as numbered text of at most 5 words at the top (large, pop, black text on a #DFFF1A box) over its shot, and "Follow for more" at the bottom over the last 1.5 seconds. ${MUSIC("relaxed groove, no vocals", 0.7)}`,
    example: "3 habits for better sleep",
    media: { seconds: 13 },
  },
  {
    id: "quote-card",
    name: "Quote video",
    use: "Motivation, brands, coaches",
    description: "One line, typed out over slow moody footage with a cinematic grade and a soft score.",
    input: "topic",
    aspect: "9:16",
    ask: "The quote or the theme, e.g. a line about starting before you feel ready",
    recipe: `set_aspect_ratio 9:16. Two slow, moody add_stock_video shots of 5 seconds each, back to back. The quote as typewriter text in the center (large, white, no box) from 0.5 seconds to the end. Write an original line unless the user gives one, and never attribute words to a real person who did not say them. color_grade cinematic, fade in and out. ${MUSIC("soft cinematic piano, no vocals", 0.8)}`,
    example: "A line about starting before you feel ready",
    media: { seconds: 10 },
  },
  {
    id: "property-tour",
    name: "Property tour",
    use: "Real estate, rentals, hotels",
    description: "A home room by room with labels, a headline up front and a call to book a viewing.",
    input: "topic",
    aspect: "9:16",
    ask: "The property, e.g. bright 2 bedroom loft with a city view",
    recipe: `set_aspect_ratio 9:16. Five add_stock_video shots, 3 seconds each, back to back: the outside, living room, kitchen, bedroom, the view. On each, the room name as a label (bottom, medium, slide-up, white on a dark box rgba(0,0,0,0.6)). add_text the headline at the top (large, pop, white on a dark box rgba(0,0,0,0.55)) over the first 3 seconds and "Book a viewing" at the top over the last 3 seconds (large, pop, black text on a #DFFF1A box). color_grade warm. ${MUSIC("warm modern groove, no vocals", 0.7)}`,
    example: "A bright loft with a city view",
    media: { seconds: 15 },
  },
  {
    id: "podcast-clip",
    name: "Podcast clip",
    use: "Podcasts, interviews, webinars",
    description: "The best minute of a long recording, square, with clean captions and pauses removed.",
    input: "footage",
    aspect: "1:1",
    ask: "Anything to add? e.g. the part about pricing",
    recipe:
      "Keep the strongest continuous 30 to 60 seconds with keep_words (one complete thought, starting and ending on a sentence). Then call apply_style with podcast-square.",
    example: "An interview recording",
    media: { styleId: "podcast-square" },
  },
];

export const getEditorTemplate = (id: string): EditorTemplate | undefined => EDITOR_TEMPLATES.find((t) => t.id === id);

export interface TemplateMedia {
  poster: string;
  video: string;
  width: number;
  height: number;
  /** The example with its music and voice, for the sound button. */
  soundSrc?: string;
}

const TEMPLATE_CDN = "https://cdn.vidy.ai/site/editor-templates";
/** Bumped when the examples are made again: a new URL also skips any stale CDN copy. */
const MEDIA_VERSION = "1";

/** The example's poster and silent loop. Templates that are a style reuse that style's preview. */
export function templateMedia(t: EditorTemplate): TemplateMedia {
  if ("styleId" in t.media) {
    const style = getEditorStyle(t.media.styleId);
    if (style) return styleMedia(style);
  }
  const size = t.aspect === "1:1" ? { width: 540, height: 540 } : { width: 540, height: 960 };
  const file = (name: string) => `${TEMPLATE_CDN}/${name}?v=${MEDIA_VERSION}`;
  return { poster: file(`${t.id}.jpg`), video: file(`${t.id}.mp4`), soundSrc: file(`${t.id}-sound.mp4`), ...size };
}

/** The request sent to the agent for a picked template. */
export function templateRequest(t: EditorTemplate, text: string): string {
  const brief = text.trim() || (t.input === "footage" ? "Use my video." : t.example);
  return `${brief}\n\nUse the ${t.name} template. Plan: ${t.recipe}`;
}

/** One line per template for the agent's instructions, so a plain request ("make a recipe video") follows the same plan. */
export const TEMPLATE_LIST = EDITOR_TEMPLATES.map((t) => `- ${t.name} (${t.input === "footage" ? "from the user's video" : "from a short brief"}): ${t.recipe}`).join("\n");
