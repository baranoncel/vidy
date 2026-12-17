import "server-only";
import { z } from "zod";
import { pickModel, requireOpenAI } from "../openai";
import { STORYBOARD_SHOTS } from "../tools/models/storyboard";
import { CREATIVE_MODELS, CREATIVE_MODEL_IDS, creativeModel } from "./models";

/** Writes shot lists and creative plans. A mid-price model: good copy, a few cents a plan at most. */
export const CREATIVE_MODEL = pickModel(process.env.OPENAI_CREATIVE_MODEL, "gpt-6.2-sol");
/** What one plan costs the user: about twice the worst case (3,000 output tokens on the creative model). */
export const PLAN_COINS = 60;
const MAX_OUTPUT_TOKENS = 3000;

async function structured<T>(name: string, schema: Record<string, unknown>, parse: z.ZodType<T>, instructions: string, input: string): Promise<T> {
  const res = await requireOpenAI().responses.create({
    model: CREATIVE_MODEL,
    instructions,
    input,
    reasoning: { effort: "low" },
    max_output_tokens: MAX_OUTPUT_TOKENS,
    text: { format: { type: "json_schema", name, schema, strict: true } },
  });
  return parse.parse(JSON.parse(res.output_text));
}

/* Storyboard ----------------------------------------------------------------- */

const ShotSchema = z.object({
  action: z.string().min(1).max(400),
  camera: z.string().max(120),
  /** What moves when the frame is animated. Older saved plans have none. */
  motion: z.string().max(400).optional(),
});
const StoryboardPlanSchema = z.object({
  title: z.string().min(1).max(80),
  cast: z.string().max(900),
  shots: z.array(ShotSchema).length(STORYBOARD_SHOTS),
});
export type StoryboardPlan = z.infer<typeof StoryboardPlanSchema>;

const STORYBOARD_JSON = {
  type: "object",
  additionalProperties: false,
  required: ["title", "cast", "shots"],
  properties: {
    title: { type: "string", description: "A short working title, at most 6 words." },
    cast: { type: "string", description: "One paragraph that fixes how every recurring person, outfit, prop and place looks, so an artist can keep them identical in all panels." },
    shots: {
      type: "array",
      minItems: STORYBOARD_SHOTS,
      maxItems: STORYBOARD_SHOTS,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["action", "camera", "motion"],
        properties: {
          action: { type: "string", description: "What is visible in this one frame, in one or two concrete sentences. Name the characters as in the cast." },
          camera: { type: "string", description: "Framing and angle only, e.g. 'wide shot, eye level' or 'close-up, low angle'. Never the panel shape or aspect ratio." },
          motion: {
            type: "string",
            description:
              "For animating this frame into a 5-second clip: what moves from the very first second (people, hands, objects, light, weather) and one camera move, in one or two sentences. Motion only, no description of how things look.",
          },
        },
      },
    },
  },
};

const STORYBOARD_SYSTEM = `You are a film storyboard artist. Turn the user's idea into exactly ${STORYBOARD_SHOTS} shots that tell it from start to finish: an opening that sets the place, a build-up, a turn, and a clear ending.
Rules:
- Every shot is one still frame a camera could take. Describe only what is visible: people, action, setting, light. No sounds, no dialogue, no text on screen.
- Vary the framing across the nine shots (wide, medium, close-up, over the shoulder, insert detail) so the sheet reads like a real storyboard.
- Keep the same characters, outfits and places throughout and describe them once in the cast paragraph.
- For each shot also write its motion: the action that plays out over five seconds from that frame, starting at once, plus one camera move (push in, pan, handheld drift, orbit). Clear, continuous movement, never a held pose.
- Use plain, concrete words. Never name real celebrities, brands you were not given, or copyrighted characters.
- Write in English even if the idea is in another language.`;

export async function planStoryboard(input: { idea: string; style: string; aspect: string; references: string[] }): Promise<StoryboardPlan> {
  const refs = input.references.length ? `\nReference images the artist will use: ${input.references.join("; ")}.` : "";
  return structured("storyboard", STORYBOARD_JSON, StoryboardPlanSchema, STORYBOARD_SYSTEM, `Idea: ${input.idea}\nLook: ${input.style}\nPanel shape: ${input.aspect}${refs}`);
}

/* Creative agent ------------------------------------------------------------- */

export const MAX_CREATIVE_ITEMS = 6;
export const CREATIVE_ASPECTS = ["1:1", "4:5", "9:16", "16:9"] as const;

const ItemSchema = z.object({
  id: z.string().min(1).max(24),
  kind: z.enum(["image", "video"]),
  title: z.string().min(1).max(60),
  prompt: z.string().min(1).max(1800),
  aspect: z.enum(CREATIVE_ASPECTS),
  /** For a video: the id of the image in this plan it animates. */
  from: z.string().max(24),
  /** The creative model id (see ./models) that makes this item. Older saved plans have none. */
  model: z.string().max(40).optional(),
  /** Model and settings the user set on the card; the browser only, never written by the planner. */
  override: z.object({ model: z.string(), values: z.record(z.string(), z.unknown()) }).optional(),
});
const CreativePlanSchema = z.object({
  reply: z.string().min(1).max(700),
  items: z.array(ItemSchema).max(MAX_CREATIVE_ITEMS),
});
export type CreativeItem = z.infer<typeof ItemSchema>;
export type CreativePlan = z.infer<typeof CreativePlanSchema>;

const CREATIVE_JSON = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "items"],
  properties: {
    reply: { type: "string", description: "Two or three short sentences to the user: what you plan to make and why. Plain text, no lists, no markdown." },
    items: {
      type: "array",
      maxItems: MAX_CREATIVE_ITEMS,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "kind", "title", "prompt", "aspect", "from", "model"],
        properties: {
          id: { type: "string", description: "Short stable id like img1 or vid1. Keep ids of items you keep unchanged." },
          kind: { type: "string", enum: ["image", "video"] },
          title: { type: "string", description: "A 2 to 5 word label for the board." },
          prompt: { type: "string", description: "For an image: a full, concrete image prompt. For a video: only the motion and camera move over the image it animates, one or two sentences." },
          aspect: { type: "string", enum: [...CREATIVE_ASPECTS] },
          from: { type: "string", description: "For a video: the id of the image item it animates. For an image: an empty string." },
          model: { type: "string", enum: CREATIVE_MODEL_IDS, description: "The model that makes this item, chosen from the model guide for what this item needs. An image model for an image, a video model for a video." },
        },
      },
    },
  },
};

const modelGuide = (kind: "image" | "video") =>
  CREATIVE_MODELS.filter((m) => m.kind === kind)
    .map((m) => `  - ${m.id} (${m.label}): ${m.bestFor}`)
    .join("\n");

const CREATIVE_SYSTEM = `You are Vidy's creative agent. From the user's brief you plan a small set of assets that work together, such as a campaign, a product launch or a social series: still images, and short videos that animate one of those images.
Rules:
- At most ${MAX_CREATIVE_ITEMS} items. Prefer 3 to 4 images and 1 to 2 videos unless the user asks otherwise. Each video must animate an image in the same plan ("from").
- Pick the shape from where it will be posted: 9:16 for Reels, Shorts and TikTok, 4:5 or 1:1 for feed posts, 16:9 for YouTube and the web.
- Image prompts are complete and concrete: subject, setting, light, lens, mood, colors. Keep the same product, person and look across items so they read as one set.
- If the user gave reference images, write prompts that use "the product (or person) in the reference images" and do not redescribe its design.
- Never put brand names, logos or text the user did not give you into prompts. Never imitate real people, celebrities or copyrighted characters.
- Choose the model for each item from what that item needs, using this guide.
  Image models:
${modelGuide("image")}
  Video models:
${modelGuide("video")}
  Prefer the default (nano-banana-pro, kling-flash) unless the brief or the item clearly calls for another: lettering or a headline in the image, a person speaking, a cinematic brand film, an illustrated or flat-design style. Keep one image model across a set that must look the same, and switch only for the item that needs it. Say in "reply" which models you chose and why, in a few words.
- On a follow-up, change only what the user asks for: keep the ids, prompts and models of everything else exactly as they were, and say what you changed. If the user asks for a specific model, use it.
- Write in the user's language in "reply"; write prompts in English.`;

export async function planCreative(input: { brief: string; references: string[]; history: { role: "user" | "agent"; text: string }[]; current: CreativeItem[] }): Promise<CreativePlan> {
  const parts = [
    input.history.length ? `Conversation so far:\n${input.history.map((m) => `${m.role === "user" ? "User" : "Agent"}: ${m.text}`).join("\n")}` : "",
    input.current.length ? `Current plan (JSON):\n${JSON.stringify(input.current)}` : "",
    input.references.length ? `Reference images attached: ${input.references.join("; ")}.` : "",
    `User: ${input.brief}`,
  ].filter(Boolean);
  const plan = await structured("creative_plan", CREATIVE_JSON, CreativePlanSchema, CREATIVE_SYSTEM, parts.join("\n\n"));
  // A video must animate an image of the same plan; drop any that does not.
  const unique = plan.items
    .filter((item, i, all) => all.findIndex((x) => x.id === item.id) === i)
    .map((item) => ({ ...item, model: creativeModel(item.kind, item.model).id })); // a model of the wrong kind falls back to the default
  const images = new Set(unique.filter((i) => i.kind === "image").map((i) => i.id));
  return { ...plan, items: unique.filter((i) => i.kind === "image" || images.has(i.from)) };
}
