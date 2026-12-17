/**
 * One generator per output. A model family (say Kling 4.0) is served by
 * several fal endpoints: one for a prompt alone, one for a start frame, one
 * for a first and last frame, one for reference images. The generator shows
 * the inputs the chosen family supports and sends the run to the endpoint
 * that matches what the user added, so nobody has to pick "text to video"
 * versus "image to video" first.
 */
import { FAL_TOOLS, getFalTool, type FalTool, type ToolField, type ToolModel, type Values } from "./fal-tools";

export type GeneratorKind = "video" | "image";
export type InputMode = "text" | "image" | "frames" | "reference";

/** The media field each mode fills, by the field names every member model uses. */
export const START_FIELD = "image";
export const END_FIELD = "end";
export const REFERENCE_FIELD = "images";

export interface FamilyMember {
  mode: InputMode;
  toolId: string;
  model: ToolModel;
}

export interface ModelFamily {
  /** The slug of the family's first member, also used for its logo and picker value. */
  id: string;
  label: string;
  members: FamilyMember[];
}

const TOOLS_BY_KIND: Record<GeneratorKind, { toolId: string; mode: InputMode }[]> = {
  video: [
    { toolId: "text-to-video", mode: "text" },
    { toolId: "image-to-video", mode: "image" },
    { toolId: "frames-to-video", mode: "frames" },
    { toolId: "reference-to-video", mode: "reference" },
  ],
  image: [
    { toolId: "ai-image-generator", mode: "text" },
    { toolId: "ai-image-editor", mode: "reference" },
  ],
};

/** Every fal tool id a generator can send a run to. */
export function generatorToolIds(kind: GeneratorKind): string[] {
  return TOOLS_BY_KIND[kind].map((t) => t.toolId);
}

/** The app page of the generator a tool's runs belong to, or null for single-purpose tools. */
export function generatorPath(toolId: string): string | null {
  if (TOOLS_BY_KIND.video.some((t) => t.toolId === toolId)) return "/app/video";
  if (TOOLS_BY_KIND.image.some((t) => t.toolId === toolId)) return "/app/image";
  return null;
}

/** Edit models are listed as "Nano Banana Edit"; the family is "Nano Banana". */
const familyLabel = (label: string): string => label.replace(/ Edit$/, "");

const cache = new Map<GeneratorKind, ModelFamily[]>();

/** The families in the order their first member appears, best first within each tool. */
export function modelFamilies(kind: GeneratorKind): ModelFamily[] {
  const hit = cache.get(kind);
  if (hit) return hit;
  const byLabel = new Map<string, FamilyMember[]>();
  for (const { toolId, mode } of TOOLS_BY_KIND[kind]) {
    for (const model of FAL_TOOLS[toolId].models) {
      const key = familyLabel(model.label);
      byLabel.set(key, [...(byLabel.get(key) ?? []), { mode, toolId, model }]);
    }
  }
  const families = [...byLabel.entries()].map(([label, members]) => ({ id: members[0].model.slug, label, members }));
  cache.set(kind, families);
  return families;
}

export function getFamily(kind: GeneratorKind, id: string | null | undefined): ModelFamily | null {
  return modelFamilies(kind).find((f) => f.id === id) ?? null;
}

/** The family a member endpoint belongs to, e.g. from a template's model slug and tool. */
export function familyOf(kind: GeneratorKind, toolId: string, slug: string): ModelFamily | null {
  return modelFamilies(kind).find((f) => f.members.some((m) => m.toolId === toolId && m.model.slug === slug)) ?? null;
}

export function memberFor(family: ModelFamily, mode: InputMode): FamilyMember | null {
  return family.members.find((m) => m.mode === mode) ?? null;
}

export function supports(family: ModelFamily, mode: InputMode): boolean {
  return family.members.some((m) => m.mode === mode);
}

/** The inputs the user has added, counted rather than named. */
export interface InputState {
  start: boolean;
  end: boolean;
  references: number;
}

/**
 * The endpoint that matches the inputs: references win, then a first and
 * last frame, then a start frame, then the prompt alone. Null when the
 * family has no endpoint for that combination.
 */
export function resolveMode(family: ModelFamily, inputs: InputState): InputMode | null {
  const want: InputMode = inputs.references > 0 ? "reference" : inputs.start && inputs.end ? "frames" : inputs.start ? "image" : "text";
  return supports(family, want) ? want : null;
}

/** Why a combination cannot run, in words for the form. */
export function unsupportedReason(family: ModelFamily, inputs: InputState, kind: GeneratorKind): string {
  if (inputs.references > 0 && (inputs.start || inputs.end)) return "Use frames or references, not both. Remove one to continue.";
  if (inputs.references > 0) return `${family.label} does not take reference images. Pick another model or remove them.`;
  if (inputs.start && inputs.end) return `${family.label} does not take a last frame. Pick another model or remove it.`;
  if (inputs.start) return `${family.label} cannot start from an image. Pick another model or remove it.`;
  return kind === "image" ? `${family.label} needs at least one image. Add one to continue.` : `${family.label} needs a start frame or reference images. Add one to continue.`;
}

/** The most images the family takes as references, 0 when it takes none. */
export function referenceLimit(family: ModelFamily): number {
  const member = memberFor(family, "reference");
  const field = member?.model.fields.find((f) => f.kind === "media" && f.name === REFERENCE_FIELD);
  return field?.kind === "media" ? (field.multiple ?? 1) : 0;
}

/* Reference names -------------------------------------------------------- */

/**
 * In the prompt a reference is written as @name (@product, @creator,
 * @image1). Each model wants its own token for "the n-th image", so names
 * are swapped for that token just before the run is sent.
 */
const TOKENS: { match: RegExp; token: (i: number) => string }[] = [
  { match: /^(kling|bytedance\/seedance)/, token: (i) => `@Image${i + 1}` },
  { match: /^pixverse\//, token: (i) => `@image${i + 1}` },
  { match: /^fal-ai\/vidu\//, token: (i) => `[@reference_image_${i + 1}]` },
  { match: /^xai\/grok-imagine/, token: (i) => `<IMAGE_${i}>` },
  { match: /^(alibaba\/(wan|happy-wan)[^/]*|minimax)\//, token: (i) => `Image ${i + 1}` },
  { match: /^fal-ai\/veo/, token: (i) => `reference image ${i + 1}` },
  // FLUX video and every image editor read plain words.
  { match: /./, token: (i) => `image ${i + 1}` },
];

export function referenceToken(slug: string, index: number): string {
  return TOKENS.find((t) => t.match.test(slug))!.token(index);
}

const NAME = /^[a-z][a-z0-9]{0,23}$/;

/** A reference name as typed: lower case letters and digits, starting with a letter. */
export function cleanReferenceName(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^[0-9]+/, "").slice(0, 24);
}

export function isReferenceName(name: string): boolean {
  return NAME.test(name);
}

const MENTION = /@([a-z][a-z0-9]{0,23})\b/gi;

/** The @names a prompt mentions, lower-cased, in order of first use. */
export function promptMentions(prompt: string): string[] {
  const out: string[] = [];
  for (const m of prompt.matchAll(MENTION)) {
    const name = m[1].toLowerCase();
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

/** The @names in a prompt that no added image carries. */
export function unknownMentions(prompt: string, names: string[]): string[] {
  return promptMentions(prompt).filter((n) => !names.includes(n));
}

/** The prompt with each @name replaced by the model's token for that image. */
export function resolveMentions(prompt: string, names: string[], slug: string): string {
  return prompt.replace(MENTION, (whole, raw: string) => {
    const i = names.indexOf(raw.toLowerCase());
    return i === -1 ? whole : referenceToken(slug, i);
  });
}

/* Settings carried between endpoints ------------------------------------ */

/** The setting fields of a member: everything but its files and its prompt. */
export function settingFields(model: ToolModel): Exclude<ToolField, { kind: "media" | "prompt" }>[] {
  return model.fields.filter((f): f is Exclude<ToolField, { kind: "media" | "prompt" }> => f.kind !== "media" && f.kind !== "prompt");
}

/** Keeps the values the next endpoint accepts and fills the rest with its defaults. */
export function carrySettings(next: ToolModel, prev: Values): Values {
  const out: Values = {};
  for (const f of settingFields(next)) {
    const v = prev[f.name];
    if (f.kind === "select") out[f.name] = typeof v === "string" && f.options.some((o) => o.value === v) ? v : f.default;
    else if (f.kind === "toggle") out[f.name] = typeof v === "boolean" ? v : f.default;
    else out[f.name] = typeof v === "number" && v >= f.min && v <= f.max ? v : f.default;
  }
  return out;
}

export function promptField(model: ToolModel): Extract<ToolField, { kind: "prompt" }> | null {
  const f = model.fields.find((x) => x.kind === "prompt");
  return f?.kind === "prompt" ? f : null;
}

export function toolFor(member: FamilyMember): FalTool {
  return getFalTool(member.toolId)!;
}

/* Template slots left empty ------------------------------------------------ */

export interface FallbackSlot {
  name: string;
  fallback: string;
}

const SENTENCE_START = /(^|[.!?:]\s+|\n\s*)$/;
const ARTICLE = /^(A|An|The) /;

/**
 * Writes the original words back for slots with no picture: the full
 * description at the first mention, "the creator" after that, with the
 * article's case following its place in the sentence.
 */
export function fillFallbacks(prompt: string, slots: FallbackSlot[]): string {
  const seen = new Set<string>();
  return prompt.replace(MENTION, (whole, raw: string, offset: number) => {
    const name = raw.toLowerCase();
    const slot = slots.find((s) => s.name === name);
    if (!slot) return whole;
    const atStart = SENTENCE_START.test(prompt.slice(0, offset));
    const phrase = seen.has(name) ? `the ${name}` : slot.fallback;
    seen.add(name);
    if (atStart) return phrase.charAt(0).toUpperCase() + phrase.slice(1);
    return ARTICLE.test(phrase) ? phrase.charAt(0).toLowerCase() + phrase.slice(1) : phrase;
  });
}

/** How the start frame is named once the user's photo is the first frame. */
export const START_PHRASE = "the scene in the first frame";
