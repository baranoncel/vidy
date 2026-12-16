/** llms.txt: a map of the site for LLMs (https://llmstxt.org/). */
import { TOOL_CATEGORIES, LIVE_TOOLS } from "@/content/tools";
import { STATIC_PAGES } from "@/lib/public-pages";
import { SITE, url } from "@/lib/seo";

export const dynamic = "force-static";

export function GET() {
  const lines: string[] = [`# ${SITE.name}`, "", `> ${SITE.description}`, ""];
  lines.push(
    "Vidy is a browser-based video editor. Its lead features are an AI editing agent that edits a real timeline from word-level transcripts, and an AI video generator agent that turns a prompt into an editable video. AI tools are paid with coins (1 coin = $0.001); subscriptions add exports up to 4K without a watermark.",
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
  lines.push("", "## Optional", "", `- [Full text of every tool page](${url("/llms-full.txt")})`, "");
  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600, s-maxage=3600" },
  });
}
