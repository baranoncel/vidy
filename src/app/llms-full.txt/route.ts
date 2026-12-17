/** llms-full.txt: the full text of every published tool page, model facts and templates, for LLM retrieval. */
import { TEMPLATES, templatePreview, templateSettings } from "@/content/templates";
import { LIVE_TOOLS } from "@/content/tools";
import { modelPages } from "@/content/models";
import { LAUNCH_DISCOUNT_PERCENT, PLAN_ORDER, PLANS, formatPrice } from "@/lib/plans";
import { SITE, url } from "@/lib/seo";

export const dynamic = "force-static";

export function GET() {
  const lines: string[] = [`# ${SITE.name}: full documentation`, "", SITE.description, "", "## Plans", ""];
  for (const id of PLAN_ORDER) {
    const p = PLANS[id];
    const price = p.regularPriceUsdCents
      ? `${formatPrice(p.priceUsdCents)} a month, a launch price ${LAUNCH_DISCOUNT_PERCENT}% off the regular ${formatPrice(p.regularPriceUsdCents)}`
      : `${formatPrice(p.priceUsdCents)} a month`;
    lines.push(`- ${p.name} (${price}): ${p.summary}`);
  }
  lines.push("", "AI tools cost computational credits on every plan. 1 computational credit = $0.001. Failed AI runs are refunded automatically.", "");
  for (const t of LIVE_TOOLS) {
    lines.push(`## ${t.h1}`, "", `URL: ${url(`/tools/${t.slug}`)}`, "", t.tagline, "", ...t.intro.flatMap((p) => [p, ""]));
    lines.push("### How it works", "", ...t.steps.map((s, i) => `${i + 1}. ${s.name}: ${s.text}`), "");
    lines.push("### Highlights", "", ...t.highlights.map((h) => `- ${h.title}: ${h.text}`), "");
    lines.push("### FAQ", "", ...t.faq.flatMap((f) => [`**${f.q}**`, f.a, ""]));
  }
  lines.push("## AI models", "", "What each model takes and makes in Vidy, read from the same model contracts the generator runs.", "");
  for (const m of modelPages()) {
    const facts = [
      `Made by: ${m.maker}`,
      `Makes: ${m.kind === "video" ? "video" : "images"}`,
      `Inputs: ${m.inputs.join(", ")}`,
      m.maxResolution ? `Top quality: ${m.maxResolution}` : null,
      m.kind === "video" && m.maxSeconds ? `Longest clip: ${m.maxSeconds} seconds` : null,
      // Sound is stated only where the model page claims it; false can also mean "not confirmed".
      m.sound ? "Sound: generated with the video" : null,
    ].filter(Boolean);
    lines.push(`### ${m.label}`, "", `URL: ${url(`/models/${m.slug}`)}`, "", ...facts.map((f) => `- ${f}`), "");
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
