/**
 * Templates that start from the user's own file (image to video, edits,
 * swaps) keep the prompt that made their preview on the template page. When
 * the user runs one with their own file, a prompt naming the preview's
 * subject ("the sneaker") is wrong, so this drafts a version that names the
 * subject generically ("the product"). Writes scripts/out/generic-prompts.json.
 */
import { writeFileSync } from "node:fs";
import OpenAI from "openai";
import { TEMPLATES, templateInputs, templatePreview } from "../src/content/templates";
import { showcaseItem } from "../src/content/showcase";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const MODEL = "gpt-6.3-astra";

const RULES = `Each item is a prompt that was run on one or more input files, described by "inputs". A user will now run the same prompt on THEIR OWN files. Rewrite the prompt so it works for any file of the same kind: replace words that only fit the preview's input subject (its specific object, color, material, person's looks, place) with general words ("the product", "the person", "the subject", "the room", "the scene", "the dish", "the outfit"). Keep everything that is the template's idea: the motion, camera, style, light, effect, added elements, transformations and wording. If the prompt is already general, return it unchanged. Never add new ideas. Keep it one prompt, about the same length.
Return JSON {"items":[{"slug":"...","prompt":"...","changed":true|false}]}, same order.`;

async function main() {
  const rows = TEMPLATES.filter((t) => templateInputs(t).length && templatePreview(t).prompt.trim()).map((t) => ({
    slug: t.slug,
    tool: templatePreview(t).toolId,
    inputs: templateInputs(t).map((i) => showcaseItem(i.id).title),
    prompt: templatePreview(t).prompt,
  }));
  const batches: (typeof rows)[] = [];
  for (let i = 0; i < rows.length; i += 10) batches.push(rows.slice(i, i + 10));
  const results = await Promise.all(
    batches.map(async (batch) => {
      const res = await openai.chat.completions.create({ model: MODEL, response_format: { type: "json_object" }, messages: [{ role: "system", content: RULES }, { role: "user", content: JSON.stringify(batch) }] });
      return (JSON.parse(res.choices[0].message.content ?? "{}") as { items?: { slug: string; prompt: string; changed: boolean }[] }).items ?? [];
    }),
  );
  const out = results.flat();
  writeFileSync("scripts/out/generic-prompts.json", JSON.stringify(out, null, 2));
  console.log("rows", rows.length, "returned", out.length, "changed", out.filter((o) => o.changed).length);
}

void main();
