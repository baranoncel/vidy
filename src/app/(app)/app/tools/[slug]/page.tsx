import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ToolRunner } from "@/app-shell/tools/ToolRunner";
import { runnerExamples } from "@/content/runner-examples";
import { appFalTools } from "@/content/tools";
import { falToolRawPrices } from "@/lib/tool-prices";
import { getFalTool } from "@/lib/tools/fal-tools";
import { generatorPath } from "@/lib/tools/generator";
import { prefillFromQuery, type QueryParams } from "@/lib/tools/prefill";
import { Notice } from "@/ui/feedback";

export const dynamic = "force-dynamic";

function findTool(slug: string) {
  return appFalTools().find((t) => t.slug === slug) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const tool = findTool((await params).slug);
  return { title: tool ? tool.name : "Tool", robots: { index: false, follow: false } };
}

export default async function AppToolPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<QueryParams> }) {
  const tool = findTool((await params).slug);
  if (!tool) notFound();
  const query = await searchParams;
  // Prompt-to-video, image-to-video and the image tools all live in one generator now.
  const merged = generatorPath(tool.runner.toolId);
  if (merged) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (typeof v === "string") params.set(k, v);
    redirect(params.size ? `${merged}?${params}` : merged);
  }
  const prices = await falToolRawPrices(tool.runner.toolId);
  const initial = prefillFromQuery(getFalTool(tool.runner.toolId)!, query);

  return (
    <div className="grid gap-8">
      <header className="grid gap-3">
        <Link href="/app/tools" className="flex w-fit items-center gap-1 text-sm text-ink-3 hover:text-ink">
          <ChevronLeft className="size-4" aria-hidden="true" /> AI tools
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid gap-1.5">
            <h1 className="h2">{tool.name}</h1>
            <p className="max-w-2xl text-ink-2">{tool.tagline}</p>
          </div>
          {tool.status === "planned" ? <span className="rounded-chip bg-warning-soft px-2 py-1 text-[12px] font-medium text-warning">Preview, not public</span> : null}
        </div>
      </header>
      {prices.length === 0 ? (
        <Notice tone="warning" title="This tool is unavailable right now">
          Its models have no price set, so it cannot run. Try again later.
        </Notice>
      ) : (
        <ToolRunner key={JSON.stringify(initial)} toolId={tool.runner.toolId} prices={prices} initial={initial} examples={runnerExamples(tool.runner.toolId)} />
      )}
    </div>
  );
}
