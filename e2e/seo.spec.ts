import { expect, test, type APIRequestContext } from "@playwright/test";
import { parse } from "node-html-parser";

/**
 * Crawls every URL in the sitemap and checks what Google and LLM crawlers
 * need. A page that fails here must not be in the sitemap.
 */

type PageReport = {
  url: string;
  status: number;
  title: string;
  description: string;
  canonical: string | null;
  robots: string | null;
  h1Count: number;
  jsonLdErrors: string[];
  clientOnly: boolean;
};

async function sitemapUrls(request: APIRequestContext): Promise<string[]> {
  const res = await request.get("/sitemap.xml");
  expect(res.status(), "sitemap.xml status").toBe(200);
  const xml = await res.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}

async function inspect(request: APIRequestContext, absoluteUrl: string): Promise<PageReport> {
  const path = new URL(absoluteUrl).pathname;
  const res = await request.get(path, { maxRedirects: 0 });
  const html = res.status() === 200 ? await res.text() : "";
  const doc = parse(html);
  const jsonLdErrors: string[] = [];
  for (const node of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const data = JSON.parse(node.textContent);
      const items = Array.isArray(data) ? data : [data];
      for (const item of items) {
        if (!item["@context"] && !item["@graph"]) jsonLdErrors.push("missing @context");
        if (!item["@type"] && !item["@graph"]) jsonLdErrors.push("missing @type");
      }
    } catch {
      jsonLdErrors.push("invalid JSON");
    }
  }
  return {
    url: absoluteUrl,
    status: res.status(),
    title: doc.querySelector("title")?.textContent.trim() ?? "",
    description: doc.querySelector('meta[name="description"]')?.getAttribute("content")?.trim() ?? "",
    canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null,
    robots: doc.querySelector('meta[name="robots"]')?.getAttribute("content") ?? null,
    h1Count: doc.querySelectorAll("h1").length,
    jsonLdErrors,
    // Next.js marks content it could not render on the server. Crawlers that
    // don't run JavaScript (most LLM crawlers) see nothing inside it.
    clientOnly: html.includes("BAILOUT_TO_CLIENT_SIDE_RENDERING"),
  };
}

/** Problems with one page, as human-readable strings. Empty = page is fine. */
function problemsFor(r: PageReport): string[] {
  const p: string[] = [];
  if (r.status !== 200) return [`status ${r.status}`];
  if (!r.title) p.push("no <title>");
  if (r.title.length > 70) p.push(`title too long (${r.title.length})`);
  if (!r.description) p.push("no meta description");
  if (r.description.length > 170) p.push(`description too long (${r.description.length})`);
  if (!r.canonical) p.push("no canonical");
  else if (r.canonical.replace(/\/$/, "") !== r.url.replace(/\/$/, "")) p.push(`canonical points elsewhere: ${r.canonical}`);
  if (r.robots && /noindex/i.test(r.robots)) p.push(`robots meta: ${r.robots}`);
  if (r.h1Count !== 1) p.push(`${r.h1Count} <h1> elements`);
  if (r.clientOnly) p.push("content renders client-side only");
  p.push(...r.jsonLdErrors.map((e) => `JSON-LD: ${e}`));
  return p;
}

test.describe("SEO crawl", () => {
  test.describe.configure({ timeout: 15 * 60_000 });

  test("every sitemap URL is indexable, canonical and unique", async ({ request }) => {
    const urls = await sitemapUrls(request);
    expect(urls.length, "sitemap has URLs").toBeGreaterThan(0);
    expect(new Set(urls).size, "sitemap has no duplicate URLs").toBe(urls.length);

    const reports: PageReport[] = [];
    const BATCH = 6;
    for (let i = 0; i < urls.length; i += BATCH) {
      reports.push(...(await Promise.all(urls.slice(i, i + BATCH).map((u) => inspect(request, u)))));
    }

    const failures: string[] = [];
    for (const r of reports) {
      const p = problemsFor(r);
      if (p.length) failures.push(`${new URL(r.url).pathname}: ${p.join("; ")}`);
    }
    for (const field of ["title", "description"] as const) {
      const seen = new Map<string, string[]>();
      for (const r of reports) {
        if (!r[field]) continue;
        seen.set(r[field], [...(seen.get(r[field]) ?? []), new URL(r.url).pathname]);
      }
      for (const [value, paths] of seen) {
        if (paths.length > 1) failures.push(`duplicate ${field} "${value.slice(0, 60)}" on ${paths.join(", ")}`);
      }
    }

    expect(failures, `${failures.length} SEO problems:\n${failures.join("\n")}`).toEqual([]);
  });

  test("robots.txt allows crawling and points at the sitemap", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toMatch(/Sitemap:\s*\S+\/sitemap\.xml/i);
    expect(body).not.toMatch(/^Disallow:\s*\/\s*$/m);
  });

  test("llms.txt is served as plain text and links only to sitemap pages", async ({ request }) => {
    const res = await request.get("/llms.txt");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/plain");
    const body = await res.text();
    const urls = new Set((await sitemapUrls(request)).map((u) => new URL(u).pathname.replace(/\/$/, "") || "/"));
    const linked = [...body.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => new URL(m[1]).pathname.replace(/\/$/, "") || "/");
    const notInSitemap = linked.filter((p) => !urls.has(p) && !p.endsWith(".txt"));
    expect(notInSitemap, "llms.txt links missing from the sitemap").toEqual([]);
  });
});
