/**
 * Drafts what the user brings to each text-only template (their product,
 * creator, character or place) and a prompt that names those pictures with
 * @names. Output goes to scripts/out/brings-draft.json for review; the
 * reviewed result lives in src/content/template-catalog/brings.ts.
 * Usage: pnpm tsx scripts/draft-template-brings.ts
 */
import { writeFileSync } from "node:fs";
import OpenAI from "openai";
import { TEMPLATES, templateInputs, templatePreview } from "../src/content/templates";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const MODEL = process.env.OPENAI_PLANNER_MODEL || "gpt-5";

const RULES = `You review templates of an AI video and image generator. Each template is a finished prompt. Decide, for each one, whether a real user would need to put THEIR OWN subject into it for the template to be useful.

Needs a subject when the template's point is a specific product, person, character, pet, dish, outfit or property that a user would want to be theirs: product ads, UGC ads (a creator talks about a product), fashion looks, headshots and portraits, food shots of a dish, dance or music clips starring a performer, character sheets and storyboards with a recurring character, real estate.
No subject when the point is a look, a scene or an effect anyone would generate as is: landscapes, abstract art, generic B-roll, ASMR textures, infographics about a topic, posters about generic events, anime scenes without a named lead.

For a template that needs a subject, return up to 2 slots:
- name: a lowercase @name with letters only, e.g. product, creator, model, character, dish, outfit, pet, room.
- label: what the empty slot asks for, starting with "Your", e.g. "Your product", "Your creator", "Your photo", "Your dish".
- kind: "product" for objects, dishes and outfits, "character" for people, characters and pets, "photo" for a place or property photo.
And a rewritten prompt: the same prompt, the same style, camera, light and wording, but each slot's subject replaced by @name, written so it reads naturally ("@creator lifts @product out of the box"). Remove the description of the replaced subject's own looks (hair, clothes of the creator; color and shape of the product), since the picture now supplies it. Keep any spoken line in quotes but make it work for any product (no product-specific claims). Keep it a single prompt.
Also return "as": "reference" when the pictures guide a new scene, or "start" when the user's single photo should be the opening frame (their room or property for a walkthrough). "start" allows exactly one slot of kind "photo".

Return JSON {"items":[{"slug":"...","needs":false}|{"slug":"...","needs":true,"as":"reference"|"start","slots":[...],"prompt":"..."}]} with one item per template, same order.`;

interface Draft {
  slug: string;
  needs: boolean;
  as?: "reference" | "start";
  slots?: { name: string; label: string; kind: string }[];
  prompt?: string;
}

async function draft(batch: { slug: string; name: string; category: string; summary: string; output: string; prompt: string }[]): Promise<Draft[]> {
  const res = await openai.chat.completions.create({
    model: MODEL,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: RULES },
      { role: "user", content: JSON.stringify(batch) },
    ],
  });
  const parsed = JSON.parse(res.choices[0].message.content ?? "{}") as { items?: Draft[] };
  return parsed.items ?? [];
}

async function main() {
  const textOnly = TEMPLATES.filter((t) => !templateInputs(t).length && ["text-to-video", "ai-image-generator"].includes(templatePreview(t).toolId));
  const rows = textOnly.map((t) => {
    const p = templatePreview(t);
    return { slug: t.slug, name: t.name, category: t.category, summary: t.summary, output: p.toolId === "text-to-video" ? "video" : "image", prompt: p.prompt };
  });
  const out: Draft[] = [];
  const size = 10;
  const batches = [];
  for (let i = 0; i < rows.length; i += size) batches.push(rows.slice(i, i + size));
  for (let i = 0; i < batches.length; i += 6) {
    const results = await Promise.all(batches.slice(i, i + 6).map(draft));
    out.push(...results.flat());
    console.log(`${Math.min((i + 6) * size, rows.length)} / ${rows.length}`);
  }
  writeFileSync("scripts/out/brings-draft.json", JSON.stringify(out, null, 2));
  console.log("needs:", out.filter((d) => d.needs).length, "of", out.length, "returned for", rows.length);
}

void main();
