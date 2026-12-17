import { Generator } from "@/app-shell/generator/Generator";
import type { GeneratorStart } from "@/app-shell/generator/types";
import { libraryPictures } from "@/content/elements";
import { linkGeneratorStart, templateGeneratorStart } from "@/content/generator-start";
import { runnerExamples, toExample, type RunnerExample } from "@/content/runner-examples";
import { getTemplate, templatePreview } from "@/content/templates";
import { falToolRawPrices } from "@/lib/tool-prices";
import { generatorToolIds, type GeneratorKind } from "@/lib/tools/generator";
import type { QueryParams } from "@/lib/tools/prefill";
import { Notice } from "@/ui/feedback";

interface GeneratorStudioProps {
  kind: GeneratorKind;
  title: string;
  lead: string;
  searchParams: QueryParams;
}

const EXAMPLE_LIMIT = 8;

/** Real runs from every endpoint of the generator, taken in turn so the panel shows range. */
function generatorExamples(kind: GeneratorKind): RunnerExample[] {
  const lists = generatorToolIds(kind).map((id) => runnerExamples(id, EXAMPLE_LIMIT));
  const out: RunnerExample[] = [];
  for (let round = 0; out.length < EXAMPLE_LIMIT && lists.some((l) => l[round]); round++) {
    for (const l of lists) if (l[round] && out.length < EXAMPLE_LIMIT && !out.some((e) => e.id === l[round].id)) out.push(l[round]);
  }
  return out;
}

/** One generator: the model decides which inputs appear, the inputs decide which endpoint runs. */
export async function GeneratorStudio({ kind, title, lead, searchParams }: GeneratorStudioProps) {
  const slug = typeof searchParams.template === "string" ? searchParams.template : undefined;
  const template = slug ? getTemplate(slug) : null;
  const start: GeneratorStart = (template && templateGeneratorStart(template)) ?? linkGeneratorStart(kind, searchParams);
  // A template's own result leads the examples, so the panel shows what it makes.
  const examples = template ? [toExample(templatePreview(template)), ...generatorExamples(kind).filter((e) => e.id !== template.preview)].slice(0, EXAMPLE_LIMIT) : generatorExamples(kind);
  const prices = (await Promise.all(generatorToolIds(kind).map((id) => falToolRawPrices(id)))).flat();

  return (
    <div className="grid gap-8">
      <header className="grid gap-2">
        <h1 className="h2">{title}</h1>
        <p className="max-w-2xl text-ink-2">{lead}</p>
      </header>
      {prices.length === 0 ? (
        <Notice tone="warning" title="The generator is unavailable right now">
          Its models have no price set, so it cannot run. Come back later.
        </Notice>
      ) : (
        <Generator key={JSON.stringify(start)} kind={kind} prices={prices} library={libraryPictures()} start={start} examples={examples} />
      )}
    </div>
  );
}
