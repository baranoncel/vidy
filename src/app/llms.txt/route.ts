/** llms.txt: a map of the site for LLMs (https://llmstxt.org/). */
import { TOOL_CATEGORIES, LIVE_TOOLS } from "@/content/tools";
import { TEMPLATES } from "@/content/templates";
import { categoryPages } from "@/lib/public-pages";
import { STATIC_PAGES } from "@/lib/public-pages";
import { SITE, url } from "@/lib/seo";

export const dynamic = "force-static";

export function GET() {
  const lines: string[] = [`# ${SITE.name}`, "", `> ${SITE.description}`, ""];
  lines.push(
    "Vidy is a browser-based AI media studio. It generates video and images from a prompt or an image with current models (Kling 4.0, Seedance 2.5, MiniMax H3, Grok Imagine 1.5, Veo 3.1 Fast, FLUX 3.1, Seedream 5.5, Nano Banana), and has tools for background removal and transcription. Templates pair real results with the exact prompt, model and settings that made them. Every run shows its price in computational credits before it starts (1 computational credit = $0.001) and failed runs are refunded. Subscriptions add a monthly allowance of computational credits.",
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
  lines.push("", "## Template categories", "");
  for (const c of categoryPages()) lines.push(`- [${c.title}](${url(c.path)}): ${c.description}`);
  lines.push("", "## Templates", "");
  for (const t of TEMPLATES) lines.push(`- [${t.name} template](${url(`/templates/${t.slug}`)}): ${t.description}`);
  lines.push("", "## Optional", "", `- [Full text of every tool page](${url("/llms-full.txt")})`, "");
  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600, s-maxage=3600" },
  });
}
