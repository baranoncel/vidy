import type { GeneratorStart, SlotSpec } from "@/app-shell/generator/types";
import { getFalTool, type Values } from "@/lib/tools/fal-tools";
import { carrySettings, familyOf, generatorToolIds, getFamily, modelFamilies, promptField, type GeneratorKind } from "@/lib/tools/generator";
import type { QueryParams } from "@/lib/tools/prefill";
import { TEMPLATE_BRINGS } from "./template-catalog/brings";
import { TEMPLATE_RUN_PROMPTS } from "./template-catalog/run-prompts";
import { templateInputs, templatePreview, type Template } from "./templates";

/** The generator a fal tool's runs belong to, or null for single-purpose tools. */
export function generatorKindFor(toolId: string): GeneratorKind | null {
  if (generatorToolIds("video").includes(toolId)) return "video";
  if (generatorToolIds("image").includes(toolId)) return "image";
  return null;
}

export const GENERATOR_PATH: Record<GeneratorKind, string> = { video: "/app/video", image: "/app/image" };

const first = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

/** One picture per template input, named image1, image2 and so on, all required. */
function inputSlots(count: number, kind: SlotSpec["kind"]): SlotSpec[] {
  if (count === 1) return [{ name: "image1", label: "Your photo", kind, required: true }];
  return Array.from({ length: count }, (_, i) => ({ name: `image${i + 1}`, label: `Your image ${i + 1}`, kind, required: true }));
}

/** Opens the generator set up like the template: its model, settings, prompt and the pictures it asks for. */
export function templateGeneratorStart(t: Template): GeneratorStart | null {
  const item = templatePreview(t);
  const kind = generatorKindFor(item.toolId);
  if (!kind) return null;
  const family = familyOf(kind, item.toolId, item.model);
  if (!family) return null;
  const base = { family: family.id, settings: item.settings as Values, template: { name: t.name, href: `/templates/${t.slug}` } };
  const brings = TEMPLATE_BRINGS[t.slug];
  if (brings) {
    const slots: SlotSpec[] = brings.slots.map((s) => ({ name: s.name, label: s.label, kind: s.kind, fallback: s.fallback }));
    return brings.as === "start" ? { ...base, prompt: brings.prompt, refSlots: [], startSlot: slots[0] } : { ...base, prompt: brings.prompt, refSlots: slots };
  }
  const inputs = templateInputs(t).length;
  const prompt = TEMPLATE_RUN_PROMPTS[t.slug] ?? item.prompt;
  switch (item.toolId) {
    case "image-to-video":
      return { ...base, prompt, refSlots: [], startSlot: { name: "photo", label: "Your photo", kind: "photo", required: true } };
    case "frames-to-video":
      return {
        ...base,
        prompt,
        refSlots: [],
        startSlot: { name: "first", label: "Your first frame", kind: "photo", required: true },
        endSlot: { name: "last", label: "Your last frame", kind: "photo", required: true },
      };
    case "reference-to-video":
    case "ai-image-editor":
      return { ...base, prompt, refSlots: inputSlots(Math.max(inputs, 1), "photo") };
    default:
      return { ...base, prompt, refSlots: [] };
  }
}

/**
 * Opens the generator from a link: ?model= may name any endpoint of a family
 * (old text-to-video and image-to-video links keep working), and settings
 * are kept only where that endpoint offers them.
 */
export function linkGeneratorStart(kind: GeneratorKind, query: QueryParams): GeneratorStart {
  const slug = first(query.model);
  const family = modelFamilies(kind).find((f) => f.members.some((m) => m.model.slug === slug)) ?? getFamily(kind, slug) ?? modelFamilies(kind)[0];
  const member = family.members.find((m) => m.model.slug === slug) ?? family.members[0];
  const raw: Values = {};
  for (const [k, v] of Object.entries(query)) {
    const s = first(v);
    if (s === undefined) continue;
    raw[k] = s === "true" ? true : s === "false" ? false : /^\d+(\.\d+)?$/.test(s) && member.model.fields.some((f) => f.name === k && f.kind === "number") ? Number(s) : s;
  }
  const field = promptField(member.model);
  const prompt = typeof raw.prompt === "string" ? raw.prompt.slice(0, field?.maxLength ?? 5000) : "";
  return { family: family.id, prompt, settings: carrySettings(member.model, raw), refSlots: [] };
}

/** True when the tool id runs inside a generator, so its app page should hand over. */
export function isGeneratorTool(toolId: string): boolean {
  return Boolean(getFalTool(toolId)) && generatorKindFor(toolId) !== null;
}
