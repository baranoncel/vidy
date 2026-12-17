"use client";

import { Coins, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSWRConfig } from "swr";
import { estimateFalUsd, falUsdToCoins, type FalUnit } from "@/lib/pricing";
import { defaultValues, getFalTool, getToolModel, validateValues, type Measured, type ToolField, type Values } from "@/lib/tools/fal-tools";
import { Button } from "@/ui/button";
import { Segmented, Slider, Switch } from "@/ui/controls";
import { Notice, Progress, Spinner } from "@/ui/feedback";
import { Field, Label, Textarea } from "@/ui/field";
import { MediaInput, type MediaItem } from "./MediaInput";
import { ModelPicker } from "./ModelPicker";
import { ResultView } from "./ResultView";
import { useToolRun } from "./useToolRun";
import type { RunnerExample } from "@/content/runner-examples";
import { RunnerExamples, RunnerSteps } from "./RunnerExamples";

export interface ModelPriceRow {
  slug: string;
  unit: string;
  unitPriceUsd: number;
}

interface ToolRunnerProps {
  toolId: string;
  prices: ModelPriceRow[];
  /** Starting model and settings, e.g. from a template or a prompt typed on a public page. */
  initial?: { model: string; values: Values };
  /** Real runs of this tool, shown in the result panel until the first run. */
  examples?: RunnerExample[];
}

export function ScalarField({ field, value, onChange, error, disabled }: { field: Exclude<ToolField, { kind: "media" }>; value: Values[string]; onChange: (v: Values[string]) => void; error?: string; disabled: boolean }) {
  const id = `f-${field.name}`;
  switch (field.kind) {
    case "prompt": {
      const text = typeof value === "string" ? value : "";
      return (
        <Field label={field.label} htmlFor={id} error={error} hint={`${text.length.toLocaleString("en-US")} / ${field.maxLength.toLocaleString("en-US")}`}>
          <Textarea id={id} rows={field.rows ?? 4} maxLength={field.maxLength} placeholder={field.placeholder} value={text} onChange={(e) => onChange(e.target.value)} disabled={disabled} aria-invalid={error ? true : undefined} />
        </Field>
      );
    }
    case "select":
      return field.options.length <= 4 ? (
        <div className="grid gap-1.5">
          <Label>{field.label}</Label>
          <Segmented label={field.label} value={String(value ?? field.default)} onValueChange={(v) => onChange(v)} options={field.options} />
        </div>
      ) : (
        <Field label={field.label} htmlFor={id} error={error}>
          <select id={id} value={String(value ?? field.default)} onChange={(e) => onChange(e.target.value)} disabled={disabled} className="h-10 rounded-control border border-line-strong bg-surface px-3 text-sm">
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      );
    case "toggle":
      return (
        <div className="flex items-start justify-between gap-4 rounded-panel border border-line bg-surface px-4 py-3">
          <div className="grid gap-0.5">
            <Label htmlFor={id}>{field.label}</Label>
            {field.hint ? <span className="text-[13px] text-ink-3">{field.hint}</span> : null}
          </div>
          <Switch id={id} checked={value === true} onCheckedChange={(v) => onChange(v)} disabled={disabled} />
        </div>
      );
    case "number": {
      const n = typeof value === "number" ? value : field.default;
      return (
        <div className="grid gap-2">
          <div className="flex items-center justify-between">
            <Label>{field.label}</Label>
            <span className="tabular text-sm">
              {n}
              {field.unit ? ` ${field.unit}` : ""}
            </span>
          </div>
          <Slider label={field.label} min={field.min} max={field.max} step={field.step} value={n} onValueChange={(v) => onChange(v)} disabled={disabled} />
          {error ? <p className="text-[13px] text-danger">{error}</p> : null}
        </div>
      );
    }
  }
}

/**
 * The cost line. Before the files are measured the price is a minimum, and a
 * model priced per second of the file has no minimum to show yet.
 */
export function costLabel(estimate: number | null, awaitingMedia: boolean): string {
  if (estimate === null) return "Unavailable";
  if (awaitingMedia && estimate === 0) return "Priced by the length of your file";
  return `${awaitingMedia ? "From " : ""}${estimate.toLocaleString("en-US")} computational credits`;
}

export function ToolRunner({ toolId, prices, initial, examples = [] }: ToolRunnerProps) {
  const tool = getFalTool(toolId)!;
  const { mutate } = useSWRConfig();
  const [modelSlug, setModelSlug] = useState(initial?.model ?? tool.models[0].slug);
  const model = getToolModel(tool, modelSlug);
  const [values, setValues] = useState<Values>(() => initial?.values ?? defaultValues(model));
  const [media, setMedia] = useState<Record<string, MediaItem[]>>({});
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const { job, error, submitting, run, reset, topUpAndRetry } = useToolRun(toolId, () => void mutate("/api/coins/balance"));

  const switchModel = (slug: string) => {
    setModelSlug(slug);
    const next = getToolModel(tool, slug);
    setValues((prev) => ({ ...defaultValues(next), ...Object.fromEntries(Object.entries(prev).filter(([k]) => next.fields.some((f) => f.name === k && f.kind === "prompt"))) }));
    setClientErrors({});
  };

  /** Loads an example's model, settings and prompt; the user adds their own files. */
  const applyExample = (example: RunnerExample) => {
    const target = tool.models.find((m) => m.slug === example.model) ?? model;
    const promptName = target.fields.find((f) => f.kind === "prompt")?.name;
    if (!promptName) return;
    const settable = new Set(target.fields.filter((f) => f.kind !== "media" && f.kind !== "prompt").map((f) => f.name));
    const carried = Object.fromEntries(Object.entries(example.settings).filter(([k]) => settable.has(k)));
    setModelSlug(target.slug);
    setValues({ ...defaultValues(target), ...carried, [promptName]: example.prompt });
    setClientErrors({});
  };
  const hasPrompt = tool.models.some((m) => m.fields.some((f) => f.kind === "prompt"));

  // The React Compiler memoizes these; no manual useMemo needed.
  const mediaValues: Values = {};
  for (const f of model.fields) {
    if (f.kind !== "media") continue;
    const urls = (media[f.name] ?? []).filter((m) => m.url && !m.error).map((m) => m.url!);
    mediaValues[f.name] = f.multiple ? urls : urls[0];
  }

  const uploading = Object.values(media).some((list) => list.some((m) => !m.url && !m.error));

  const measured: Measured = { mediaSeconds: {}, mediaKinds: {}, mediaFrames: {} };
  for (const [name, list] of Object.entries(media)) {
    const ok = list.filter((m) => !m.error);
    if (!ok.length) continue;
    measured.mediaKinds[name] = ok[0].kind;
    measured.mediaSeconds[name] = ok.reduce((sum, m) => sum + (m.seconds ?? 0), 0);
    if (ok[0].frame) measured.mediaFrames![name] = ok[0].frame;
  }

  const limitErrors = model.check?.({ ...values, ...mediaValues }, measured) ?? {};

  const price = prices.find((p) => p.slug === model.slug);
  const estimate = price
    ? falUsdToCoins(estimateFalUsd(price.unit as FalUnit, price.unitPriceUsd, model.estimate({ ...values, ...mediaValues }, measured)))
    : null;

  /** The price grows with the files' length or size, so before they are measured it is a minimum. */
  const awaitingMedia = model.fields.some((f) => f.kind === "media" && !(media[f.name] ?? []).some((m) => !m.error && (m.seconds !== null || m.frame !== null)));

  const busy = submitting || job?.status === "running" || job?.status === "queued";
  const fieldErrors = { ...limitErrors, ...clientErrors, ...(error?.kind === "fields" ? error.fields : {}) };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const { errors } = validateValues(model, { ...values, ...mediaValues });
    setClientErrors(errors);
    if (Object.keys(errors).length || Object.keys(limitErrors).length || uploading) return;
    void run(model.slug, { ...values, ...mediaValues });
  };

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,26rem)_1fr]">
      <form onSubmit={onSubmit} className="grid content-start gap-5" aria-label={`${tool.action} settings`}>
        {tool.models.length > 1 ? <ModelPicker models={tool.models} prices={prices} value={modelSlug} onChange={switchModel} disabled={busy} /> : null}

        {model.fields.map((f) =>
          f.kind === "media" ? (
            <MediaInput
              key={`${model.slug}-${f.name}`}
              label={f.label}
              accept={f.accept}
              max={f.multiple ?? 1}
              extractAudio={f.extractAudio}
              items={media[f.name] ?? []}
              onChange={(update) => setMedia((prev) => ({ ...prev, [f.name]: update(prev[f.name] ?? []) }))}
              error={fieldErrors[f.name]}
              disabled={busy}
            />
          ) : (
            <ScalarField key={`${model.slug}-${f.name}`} field={f} value={values[f.name]} onChange={(v) => setValues((prev) => ({ ...prev, [f.name]: v }))} error={fieldErrors[f.name]} disabled={busy} />
          ),
        )}

        <div className="sticky bottom-4 grid gap-3 rounded-feature border border-line bg-surface/95 p-4 shadow-2 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
            <span className="flex items-center gap-2 text-ink-3">
              <Coins className="size-4" aria-hidden="true" /> Cost
            </span>
            <span className="tabular font-medium">{costLabel(estimate, awaitingMedia)}</span>
          </div>
          <Button type="submit" variant="signal" size="lg" disabled={busy || uploading || estimate === null}>
            {busy ? <Spinner /> : <Sparkles />}
            {uploading ? "Uploading..." : busy ? "Working..." : tool.action}
          </Button>
          <p className="text-center text-[12px] text-ink-3">Failed runs are refunded automatically.</p>
        </div>
      </form>

      <section aria-live="polite" aria-label="Result" className="grid content-start gap-4">
        {error?.kind === "coins" ? (
          <Notice tone="warning" title="Not enough computational credits">
            This run needs {error.required.toLocaleString("en-US")} computational credits and you have {error.balance.toLocaleString("en-US")}.{" "}
            <button type="button" onClick={() => void topUpAndRetry()} className="font-medium underline underline-offset-4">
              Top up and continue
            </button>
          </Notice>
        ) : error?.kind === "message" ? (
          <Notice tone="danger" title="The run did not start">
            {error.message}
          </Notice>
        ) : null}

        {!job && examples.length ? (
          <RunnerExamples examples={examples} noun={tool.noun} modelLabels={Object.fromEntries(tool.models.map((m) => [m.slug, m.label]))} onUse={hasPrompt ? applyExample : undefined} />
        ) : !job ? (
          <RunnerSteps noun={tool.noun} action={tool.action} needsFile={model.fields.some((f) => f.kind === "media")} />
        ) : job.status === "completed" ? (
          <ResultView output={tool.output} url={job.outputUrl} json={job.outputJson} onAgain={reset} />
        ) : job.status === "failed" ? (
          <Notice tone="danger" title="This run failed">
            {job.errorMessage ? "The model could not complete the request." : "Something went wrong."} Your computational credits were refunded.{" "}
            <button type="button" onClick={reset} className="font-medium underline underline-offset-4">
              Try again
            </button>
          </Notice>
        ) : (
          <div className="grid min-h-[22rem] content-center gap-4 rounded-feature border border-line bg-surface p-8">
            <p className="font-medium">Working on your {tool.noun}</p>
            <Progress value={null} label={`Generating ${tool.noun}`} />
            <p className="text-sm text-ink-3">
              {tool.output === "video" ? "Video usually takes one to five minutes." : "This usually takes under a minute."} You can leave this page; the result is saved to your library.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
