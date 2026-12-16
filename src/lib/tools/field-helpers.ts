import type { FieldValue, MediaKind, Measured, ToolField } from "./fal-tools";

/* Builders for tool fields and readers for submitted values, shared by every model definition. */

export const prompt = (o: Partial<Extract<ToolField, { kind: "prompt" }>> = {}): ToolField => ({
  kind: "prompt",
  name: "prompt",
  label: "Prompt",
  maxLength: 2500,
  required: true,
  rows: 4,
  ...o,
});

export const media = (name: string, label: string, accept: MediaKind[], o: Partial<Extract<ToolField, { kind: "media" }>> = {}): ToolField => ({
  kind: "media",
  name,
  label,
  accept,
  required: true,
  ...o,
});

export const opts = (values: readonly string[], label: (v: string) => string = (v) => v) => values.map((value) => ({ value, label: label(value) }));

export const select = (name: string, label: string, values: readonly string[], def: string, labelOf?: (v: string) => string): ToolField => ({
  kind: "select",
  name,
  label,
  options: opts(values, labelOf),
  default: def,
});

export const s = (v: FieldValue | undefined, d = ""): string => (typeof v === "string" ? v : d);
export const n = (v: FieldValue | undefined, d: number): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
export const b = (v: FieldValue | undefined, d: boolean): boolean => (typeof v === "boolean" ? v : d);
export const list = (v: FieldValue | undefined): string[] => (Array.isArray(v) ? v : typeof v === "string" && v ? [v] : []);
export const seconds = (m: Measured, field: string): number => m.mediaSeconds[field] ?? 0;

/** Look up a documented per-unit price by option; an unknown option prices at the table's most expensive tier, never zero. */
export function rate(table: Record<string, number>, key: string): number {
  return table[key] ?? Math.max(...Object.values(table));
}
