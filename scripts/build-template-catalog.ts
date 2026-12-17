/**
 * Writes one template catalog batch from real runs.
 *
 *   tsx scripts/build-template-catalog.ts <batch> <spec.json> <runs.json> <published.json>
 *
 * spec.json       template specs: slug, name, category, uses, title, summary,
 *                 description, tips, tool, model, values and the source images
 *                 the run started from (values reference them as "$<key>").
 * runs.json       the run results by key (preview key is "t-<slug>"), each with
 *                 status, outputUrl and the values that were sent.
 * published.json  scripts/publish-showcase.ts --out results: id, kind, size,
 *                 seconds and measured sound.
 *
 * Only templates whose preview and every input finished and were published
 * are written, so the catalog never lists a result that was not really made.
 * Output: src/content/template-catalog/<batch>.ts; add it to index.ts once.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ALL_TOOLS } from "../src/content/tools";

/** The public page of a fal tool, which can differ from its id (face-swap-video lives at swap-person-in-video). */
function pageSlugOf(toolId: string): string {
  const page = ALL_TOOLS.find((t) => t.runner.kind === "fal" && t.runner.toolId === toolId && !t.methods?.length);
  if (!page) throw new Error(`no tool page runs ${toolId}`);
  return page.slug;
}

type Values = Record<string, unknown>;

interface Source {
  key: string;
  title: string;
  tool: string;
  model: string;
  values: Values;
}

interface Spec {
  slug: string;
  name: string;
  category: string;
  uses: string[];
  title: string;
  summary: string;
  description: string;
  tips: string[];
  tool: string;
  model: string;
  values: Values;
  sources?: Source[];
}

interface Run {
  status: string;
  outputUrl?: string;
}

interface Published {
  id: string;
  kind: "video" | "image";
  width: number;
  height: number;
  seconds?: number | null;
  sound?: boolean;
}

const MEDIA_FIELDS = new Set(["video", "image", "end", "images"]);

const [batch, specFile, runsFile, publishedFile] = process.argv.slice(2);
if (!batch || !/^[a-z0-9-]+$/.test(batch) || !specFile || !runsFile || !publishedFile) {
  throw new Error("usage: build-template-catalog.ts <batch> <spec.json> <runs.json> <published.json>");
}

const specs: Spec[] = JSON.parse(readFileSync(specFile, "utf8"));
const runs: Record<string, Run> = JSON.parse(readFileSync(runsFile, "utf8"));
const published = new Map((JSON.parse(readFileSync(publishedFile, "utf8")) as Published[]).map((p) => [p.id, p]));

const ready = (key: string) => runs[key]?.status === "completed" && published.has(key);

/** Settings without the prompt and media fields, as the tool shows them. */
const settingsOf = (values: Values) => Object.fromEntries(Object.entries(values).filter(([k]) => k !== "prompt" && !MEDIA_FIELDS.has(k)));

/** Source keys in the order the run used them. */
function inputKeys(values: Values): string[] {
  const refs: string[] = [];
  for (const field of ["video", "image", "end", "images"]) {
    const v = values[field];
    for (const x of Array.isArray(v) ? v : v === undefined ? [] : [v]) if (typeof x === "string" && x.startsWith("$")) refs.push(x.slice(1));
  }
  return refs;
}

function mediaItem(id: string, title: string, tool: string, model: string, values: Values, inputs: string[]) {
  const p = published.get(id)!;
  return {
    id,
    kind: p.kind,
    title,
    toolId: tool,
    toolSlug: pageSlugOf(tool),
    model,
    prompt: typeof values.prompt === "string" ? values.prompt : "",
    settings: settingsOf(values),
    ...(inputs.length ? { from: inputs[0] } : {}),
    ...(inputs.length > 1 ? { inputs } : {}),
    width: p.width,
    height: p.height,
    ...(p.kind === "video" ? { seconds: Math.round(Number(p.seconds ?? 0)), sound: Boolean(p.sound) } : {}),
  };
}

const templates: unknown[] = [];
const media: unknown[] = [];
const skipped: string[] = [];
const seenSources = new Set<string>();

for (const s of specs) {
  const preview = `t-${s.slug}`;
  const inputs = inputKeys(s.values);
  const sourceKeys = (s.sources ?? []).map((x) => x.key);
  const missing = [preview, ...inputs, ...sourceKeys.filter((k) => inputs.includes(k) || (s.sources ?? []).some((x) => inputKeys(x.values).includes(k)))].filter((k) => !ready(k));
  if (missing.length) {
    skipped.push(`${s.slug} (not ready: ${missing.join(", ")})`);
    continue;
  }
  // A source can itself be an edit of an earlier source (a matching last frame): its inputs go first.
  const pushSource = (key: string) => {
    if (seenSources.has(key)) return;
    const src = s.sources?.find((x) => x.key === key);
    if (!src) throw new Error(`${s.slug}: input ${key} has no source spec`);
    const own = inputKeys(src.values);
    own.forEach(pushSource);
    seenSources.add(key);
    media.push(mediaItem(key, src.title, src.tool, src.model, src.values, own));
  };
  inputs.forEach(pushSource);
  media.push(mediaItem(preview, s.title, s.tool, s.model, s.values, inputs));
  templates.push({
    slug: s.slug,
    name: s.name,
    category: s.category,
    summary: s.summary,
    description: s.description,
    preview,
    uses: s.uses,
    tips: s.tips,
  });
}

const out = path.join("src/content/template-catalog", `${batch}.ts`);
const header = `// Generated by scripts/build-template-catalog.ts from real runs; edit the spec and rebuild instead of editing by hand.
import type { ShowcaseItem } from "../showcase";
import type { Template } from "../templates";
`;
writeFileSync(
  out,
  `${header}
export const templates: Template[] = ${JSON.stringify(templates, null, 2)};

export const media: ShowcaseItem[] = ${JSON.stringify(media, null, 2)};
`,
);
console.log(`${out}: ${templates.length} templates, ${media.length} media items`);
if (skipped.length) console.log(`skipped ${skipped.length}:\n  ${skipped.join("\n  ")}`);
