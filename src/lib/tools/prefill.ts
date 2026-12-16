import { defaultValues, validateValues, type FalTool, type Values } from "./fal-tools";

export type QueryParams = Record<string, string | string[] | undefined>;

export interface Prefill {
  model: string;
  values: Values;
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Turns a link's query (?model=...&prompt=...&aspect=16:9) into a starting
 * form. Only the tool's own models and options are accepted; anything else
 * falls back to the default, and media fields are never taken from a URL.
 */
export function prefillFromQuery(tool: FalTool, query: QueryParams): Prefill {
  const requested = first(query.model);
  const model = tool.models.find((m) => m.slug === requested) ?? tool.models[0];
  const raw: Record<string, unknown> = {};
  for (const f of model.fields) {
    const v = first(query[f.name]);
    if (v === undefined || f.kind === "media") continue;
    raw[f.name] = f.kind === "toggle" ? (v === "true" ? true : v === "false" ? false : undefined) : f.kind === "number" ? Number(v) : v;
  }
  const { values, errors } = validateValues(model, raw);
  const accepted = Object.fromEntries(Object.entries(values).filter(([k]) => k in raw && !errors[k] && values[k] !== ""));
  return { model: model.slug, values: { ...defaultValues(model), ...accepted } };
}

/** The query string that opens a tool with this model and these settings. */
export function prefillQuery(model: string, values: Record<string, string | number | boolean>): string {
  const params = new URLSearchParams({ model });
  for (const [k, v] of Object.entries(values)) params.set(k, String(v));
  return params.toString();
}
