/**
 * llms.txt: a map of the site for LLMs (https://llmstxt.org/). Models, tools
 * and templates are read from the same registries as the pages, so nothing
 * here can name a model the site no longer offers.
 */
import { modelDescription, modelPages, type ModelPage } from "@/content/models";
import { TOOL_CATEGORIES, LIVE_TOOLS } from "@/content/tools";
import { TEMPLATES } from "@/content/templates";
import { STATIC_PAGES, categoryPages } from "@/lib/public-pages";
import { SITE, url } from "@/lib/seo";

export const dynamic = "force-static";

/** "Kling 4.5, Veo 3.1 and Wan 3.0" */
function listOf(models: ModelPage[]): string {
  const labels = models.map((m) => m.label);
  return labels.length > 1 ? `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}` : labels.join("");
}

export function GET() {
  const lines: string[] = [`# ${SITE.name}`, "", `> ${SITE.description}`, ""];
  const models = modelPages();
  const video = models.filter((m) => m.kind === "video");
  const image = models.filter((m) => m.kind === "image");
  lines.push(
    `Vidy is a browser-based AI media studio. It generates video with ${video.length} models (${listOf(video)}) and images with ${image.length} models (${listOf(image)}), and has tools for background removal and transcription. Templates pair real results with the exact prompt, model and settings that made them. Every run shows its price in computational credits before it starts (1 computational credit = $0.001) and failed runs are refunded. Subscriptions add a monthly allowance of computational credits.`,
    "",
    "## Pages",
    "",
  );
  for (const p of STATIC_PAGES) lines.push(`- [${p.title}](${url(p.path)}): ${p.description}`);
  for (const c of TOOL_CATEGORIES) {
    const tools = LIVE_TOOLS.filter((t) => t.category === c.id);
    if (!tools.length) continue;
    lines.push("", `## ${c.name}`, "");
    for (const t of tools) lines.push(`- [${t.h1}](${url(`/tools/${t.slug}`)}): ${t.description}`);
  }
  for (const [name, list] of [["AI video models", video], ["AI image models", image]] as const) {
    lines.push("", `## ${name}`, "");
    for (const m of list) lines.push(`- [${m.label}](${url(`/models/${m.slug}`)}): ${modelDescription(m)}`);
  }
  lines.push("", "## Template categories", "");
  for (const c of categoryPages()) lines.push(`- [${c.title}](${url(c.path)}): ${c.description}`);
  lines.push("", "## Templates", "");
  for (const t of TEMPLATES) lines.push(`- [${t.name} template](${url(`/templates/${t.slug}`)}): ${t.description}`);
  lines.push("", "## Optional", "", `- [Full text of every tool page](${url("/llms-full.txt")})`, "");
  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600, s-maxage=3600" },
  });
}
