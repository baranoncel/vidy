"use client";

import { defaultValues, getFalTool, getToolModel, type Measured, type ToolModel, type Values } from "@/lib/tools/fal-tools";
import { runCoins } from "../creative/price";
import { ModelPicker } from "./ModelPicker";
import { ScalarField, type ModelPriceRow } from "./ToolRunner";

export interface RunChoice {
  model: string;
  values: Values;
}

/**
 * Switches model and keeps what still applies: the new model's defaults,
 * then every earlier value the new model has a field for and accepts.
 */
export function switchRunModel(toolId: string, slug: string, prev: Values): RunChoice {
  const tool = getFalTool(toolId);
  if (!tool) return { model: slug, values: prev };
  const next = getToolModel(tool, slug);
  const kept: Values = {};
  for (const f of next.fields) {
    const v = prev[f.name];
    if (v === undefined) continue;
    if (f.kind === "select" && !f.options.some((o) => o.value === v)) continue;
    kept[f.name] = v;
  }
  return { model: next.slug, values: { ...defaultValues(next), ...kept } };
}

/** The model the choice names, or the tool's first. */
export function runModel(toolId: string, slug: string): ToolModel | null {
  const tool = getFalTool(toolId);
  return tool ? getToolModel(tool, slug) : null;
}

/** What the choice costs in computational credits, or null without a price. */
export function runChoiceCoins(toolId: string, choice: RunChoice, prices: readonly ModelPriceRow[], measured?: Measured): number | null {
  const model = runModel(toolId, choice.model);
  return model ? runCoins(prices, model, choice.values, measured) : null;
}

interface RunSettingsProps {
  toolId: string;
  prices: ModelPriceRow[];
  choice: RunChoice;
  onChange: (next: RunChoice) => void;
  /** Fields the caller fills itself (the prompt, the image), not shown here. */
  hide?: readonly string[];
  disabled?: boolean;
}

/**
 * The detailed settings of one generation: every model of the tool with its
 * starting price, then every setting that model has (resolution, length,
 * sound, shape...). The caller shows the price, which follows each change.
 */
export function RunSettings({ toolId, prices, choice, onChange, hide = [], disabled = false }: RunSettingsProps) {
  const tool = getFalTool(toolId);
  if (!tool) return null;
  const model = getToolModel(tool, choice.model);
  const fields = model.fields.filter((f) => f.kind !== "media" && f.kind !== "prompt" && !hide.includes(f.name));

  return (
    <div className="@container grid gap-4">
      <ModelPicker models={tool.models} prices={prices} value={model.slug} onChange={(slug) => onChange(switchRunModel(toolId, slug, choice.values))} disabled={disabled} />
      {fields.length ? (
        <div className="grid gap-4 @lg:grid-cols-2">
          {fields.map((f) =>
            f.kind === "media" || f.kind === "prompt" ? null : (
              <ScalarField key={f.name} field={f} value={choice.values[f.name]} onChange={(v) => onChange({ ...choice, values: { ...choice.values, [f.name]: v } })} disabled={disabled} />
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
