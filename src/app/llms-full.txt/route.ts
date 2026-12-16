/** llms-full.txt: the full text of every published tool page, for LLM retrieval. */
import { TEMPLATES, templatePreview, templateSettings } from "@/content/templates";
import { LIVE_TOOLS } from "@/content/tools";
import { PLAN_ORDER, PLANS, formatPrice } from "@/lib/plans";
import { SITE, url } from "@/lib/seo";

export const dynamic = "force-static";

export function GET() {
  const lines: string[] = [`# ${SITE.name}: full documentation`, "", SITE.description, "", "## Plans", ""];
  for (const id of PLAN_ORDER) {
    const p = PLANS[id];
    lines.push(`- ${p.name} (${formatPrice(p.priceUsdCents)} a month): ${p.summary}`);
  }
  lines.push("", "AI tools cost computational credits on every plan. 1 computational credit = $0.001. Failed AI runs are refunded automatically.", "");
  for (const t of LIVE_TOOLS) {
    lines.push(`## ${t.h1}`, "", `URL: ${url(`/tools/${t.slug}`)}`, "", t.tagline, "", ...t.intro.flatMap((p) => [p, ""]));
    lines.push("### How it works", "", ...t.steps.map((s, i) => `${i + 1}. ${s.name}: ${s.text}`), "");
    lines.push("### Highlights", "", ...t.highlights.map((h) => `- ${h.title}: ${h.text}`), "");
    lines.push("### FAQ", "", ...t.faq.flatMap((f) => [`**${f.q}**`, f.a, ""]));
  }
  lines.push("## Templates", "", "Each template is a real run: the prompt, model and settings below made the preview shown on its page.", "");
  for (const t of TEMPLATES) {
    const settings = templateSettings(t).map((s) => `${s.label}: ${s.value}`).join("; ");
    lines.push(`### ${t.name} template`, "", `URL: ${url(`/templates/${t.slug}`)}`, "", t.description, "", `Prompt: ${templatePreview(t).prompt}`, "", `Settings: ${settings}`, "");
    lines.push(...t.tips.map((tip) => `- ${tip}`), "");
  }
  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600, s-maxage=3600" },
  });
}
