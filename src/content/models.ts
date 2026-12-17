import { modelLogo, modelMaker } from "@/lib/model-logos";
import { memberFor, modelFamilies, referenceLimit, supports, type GeneratorKind, type ModelFamily } from "@/lib/tools/generator";
import { modelFacts } from "@/site/composer/model-facts";
import { ALL_MEDIA, type ShowcaseItem } from "./showcase";

/**
 * One public page per model family (Kling 4.0, Veo 3.1, Nano Banana...).
 * Everything on it is read from the model contracts and our own runs, so a
 * page can only claim what the model really does in Vidy.
 */
export interface ModelPage {
  slug: string;
  kind: GeneratorKind;
  family: ModelFamily;
  label: string;
  maker: string;
  logo: string | null;
  /** "Prompt", "Start frame", "End frame", "Up to 10 references". */
  inputs: string[];
  maxResolution: string | null;
  maxSeconds: number | null;
  sound: boolean;
  /** The member notes, one per endpoint, in input order. */
  notes: string[];
  /** Our own runs made with any endpoint of the family, newest batches last. */
  examples: ShowcaseItem[];
}

export function modelSlug(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function inputsOf(f: ModelFamily, kind: GeneratorKind): string[] {
  const out: string[] = [];
  if (supports(f, "text")) out.push("Prompt");
  if (supports(f, "image")) out.push("Start frame");
  if (supports(f, "frames")) out.push("End frame");
  const refs = referenceLimit(f);
  if (refs) out.push(kind === "image" ? `Up to ${refs} input images` : `Up to ${refs} reference images`);
  return out;
}

function build(kind: GeneratorKind, f: ModelFamily): ModelPage {
  const facts = f.members.map((m) => modelFacts(m.model));
  const sized = facts.find((x) => x.maxResolution);
  const slugs = new Set(f.members.map((m) => m.model.slug));
  return {
    slug: modelSlug(f.label),
    kind,
    family: f,
    label: f.label,
    maker: modelMaker(f.id),
    logo: modelLogo(f.id),
    inputs: inputsOf(f, kind),
    maxResolution: sized?.maxResolution ?? null,
    maxSeconds: Math.max(0, ...facts.map((x) => x.maxSeconds ?? 0)) || null,
    // Sound is claimed only when the contract offers it or our own runs have an audible track.
    sound: kind === "video" && (facts.some((x) => x.sound) || ALL_MEDIA.some((m) => slugs.has(m.model) && m.sound === true)),
    notes: [...new Set(f.members.map((m) => m.model.note))],
    examples: ALL_MEDIA.filter((m) => slugs.has(m.model)),
  };
}

let cache: ModelPage[] | null = null;

/** Video models first, then image models, each in the generator's order. */
export function modelPages(): ModelPage[] {
  cache ??= (["video", "image"] as const).flatMap((kind) => modelFamilies(kind).map((f) => build(kind, f)));
  return cache;
}

export function getModelPage(slug: string): ModelPage | null {
  return modelPages().find((m) => m.slug === slug) ?? null;
}

/** The endpoint a prompt-only start uses, or the family's first when it has none. */
export function composerMember(page: ModelPage) {
  return memberFor(page.family, "text") ?? page.family.members[0];
}

/** Other models from the same maker first, then the rest of the same kind. */
export function relatedModels(page: ModelPage, limit = 6): ModelPage[] {
  const same = modelPages().filter((m) => m.kind === page.kind && m.slug !== page.slug);
  return [...same.filter((m) => m.maker === page.maker), ...same.filter((m) => m.maker !== page.maker)].slice(0, limit);
}

/** "Kling 4.0 AI Video Generator Online", under the 58 characters left once " | Vidy" is added. */
export function modelTitle(m: ModelPage): string {
  const full = `${m.label} AI ${m.kind === "video" ? "Video" : "Image"} Generator Online`;
  return full.length <= 58 ? full : `${m.label} AI ${m.kind === "video" ? "Video" : "Image"} Generator`;
}

/** A meta description of 110 to 160 characters, built only from the model's facts. */
export function modelDescription(m: ModelPage): string {
  const facts = [m.inputs.join(", ").toLowerCase(), m.maxResolution ? `up to ${m.maxResolution}` : null, m.kind === "video" && m.maxSeconds ? `${m.maxSeconds} s clips` : null, m.sound ? "sound" : null]
    .filter(Boolean)
    .join(", ");
  const tails = [
    "See real results and the price in computational credits before you generate.",
    "See real results and the price before you generate.",
    "Real results and the price up front.",
  ];
  const head = `Use ${m.label} by ${m.maker} in Vidy: ${facts}.`;
  for (const tail of tails) {
    const text = `${head} ${tail}`;
    if (text.length <= 160) return text.length >= 110 ? text : `${text} Free account with 500 computational credits.`.slice(0, 160);
  }
  return head.slice(0, 160);
}
