import Link from "next/link";
import { ToolRunner } from "@/app-shell/tools/ToolRunner";
import { runnerExamples } from "@/content/runner-examples";
import { cn } from "@/lib/utils";
import { falToolRawPrices } from "@/lib/tool-prices";
import { getFalTool } from "@/lib/tools/fal-tools";
import { prefillFromQuery, type QueryParams } from "@/lib/tools/prefill";
import { Notice } from "@/ui/feedback";

export interface StudioMethod {
  /** A FAL_TOOLS id. */
  toolId: string;
  label: string;
  hint: string;
}

interface GeneratorStudioProps {
  path: string;
  title: string;
  lead: string;
  methods: StudioMethod[];
  searchParams: QueryParams;
}

/** One generator, several ways to start: each method is a tab that runs its own tool. */
export async function GeneratorStudio({ path, title, lead, methods, searchParams }: GeneratorStudioProps) {
  const requested = typeof searchParams.method === "string" ? searchParams.method : undefined;
  const method = methods.find((m) => m.toolId === requested) ?? methods[0];
  const tool = getFalTool(method.toolId)!;
  const prices = await falToolRawPrices(method.toolId);
  const initial = prefillFromQuery(tool, searchParams);

  return (
    <div className="grid gap-8">
      <header className="grid gap-2">
        <h1 className="h2">{title}</h1>
        <p className="max-w-2xl text-ink-2">{lead}</p>
      </header>
      <nav aria-label="How to start" className="hide-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
        {methods.map((m) => {
          const active = m.toolId === method.toolId;
          const count = getFalTool(m.toolId)?.models.length ?? 0;
          return (
            <Link
              key={m.toolId}
              href={`${path}?method=${m.toolId}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "grid min-w-[11rem] shrink-0 gap-0.5 rounded-panel border px-4 py-3 transition-colors",
                active ? "border-signal bg-signal/10 text-ink" : "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink",
              )}
            >
              <span className="flex items-baseline justify-between gap-3 font-semibold">
                {m.label}
                <span className="tabular text-[11.5px] font-normal text-ink-3">{count} models</span>
              </span>
              <span className="text-[12.5px] text-ink-3">{m.hint}</span>
            </Link>
          );
        })}
      </nav>
      {prices.length === 0 ? (
        <Notice tone="warning" title="This method is unavailable right now">
          Its models have no price set, so it cannot run. Try another method or come back later.
        </Notice>
      ) : (
        <ToolRunner key={`${method.toolId}:${JSON.stringify(initial)}`} toolId={method.toolId} prices={prices} initial={initial} examples={runnerExamples(method.toolId)} />
      )}
    </div>
  );
}
