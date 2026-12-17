/**
 * Second pass over scripts/out/brings-draft.json: for each slot, the exact
 * words of the original prompt that the @name replaced, so a template with no
 * pictures added still runs as the original prompt. Writes
 * scripts/out/brings-final.json.
 */
import { readFileSync, writeFileSync } from "node:fs";
import OpenAI from "openai";
import { getTemplate, templatePreview } from "../src/content/templates";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const MODEL = process.env.OPENAI_PLANNER_MODEL || "gpt-6.3-astra";

const RULES = `Each item has an original prompt and a rewritten prompt where some subjects became @names. For every @name return "fallback": the noun phrase from the original prompt that @name stands for, with its full description (looks, color, material, clothes), written so that replacing every @name in the rewritten prompt with its fallback reads naturally and keeps the original's meaning. Do not start a fallback with "a"/"an" if the rewritten prompt already has the article before @name. Also fix the rewritten prompt if replacing gives broken grammar, keeping every @name. If the item's "as" is "start", the @name is the opening photo: make sure the rewritten prompt mentions @name once where the place is named.
Return JSON {"items":[{"slug":"...","prompt":"...","fallbacks":{"name":"phrase"}}]} with one item per input, same order. Names are given without the @.`;

interface Draft { slug: string; needs: boolean; as?: string; slots?: { name: string; label: string; kind: string }[]; prompt?: string }

async function main() {
  const drafts = (JSON.parse(readFileSync("scripts/out/brings-draft.json", "utf8")) as Draft[]).filter((d) => d.needs);
  const rows = drafts.map((d) => ({
    slug: d.slug,
    as: d.as,
    original: templatePreview(getTemplate(d.slug)!).prompt,
    rewritten: d.prompt!,
    names: d.slots!.map((s) => s.name.replace(/^@/, "")),
  }));
  const batches: (typeof rows)[] = [];
  for (let i = 0; i < rows.length; i += 8) batches.push(rows.slice(i, i + 8));
  const results = await Promise.all(
    batches.map(async (batch) => {
      const res = await openai.chat.completions.create({ model: MODEL, response_format: { type: "json_object" }, messages: [{ role: "system", content: RULES }, { role: "user", content: JSON.stringify(batch) }] });
      return (JSON.parse(res.choices[0].message.content ?? "{}") as { items?: { slug: string; prompt: string; fallbacks: Record<string, string> }[] }).items ?? [];
    }),
  );
  const bySlug = new Map(results.flat().map((r) => [r.slug, r]));
  const final = drafts.map((d) => {
    const r = bySlug.get(d.slug);
    return {
      slug: d.slug,
      as: d.as,
      prompt: r?.prompt ?? d.prompt,
      slots: d.slots!.map((s) => {
        const name = s.name.replace(/^@/, "");
        return { name, label: s.label, kind: s.kind, fallback: r?.fallbacks?.[name] ?? null };
      }),
    };
  });
  writeFileSync("scripts/out/brings-final.json", JSON.stringify(final, null, 2));
  console.log("missing fallbacks:", final.filter((f) => f.slots.some((s) => !s.fallback)).map((f) => f.slug));
}

void main();
