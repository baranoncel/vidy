/** Shared shapes for the guided prompt builders. */
export interface BuilderOption {
  value: string;
  label: string;
  /** The words this choice adds to the prompt. */
  text: string;
}

export interface BuilderGroup {
  id: string;
  label: string;
  options: BuilderOption[];
}

export type BuilderChoice = Record<string, string>;

export const option = (value: string, label: string, text: string): BuilderOption => ({ value, label, text });

/** The chosen option of a group; an unknown or missing value falls back to the group's first option. */
export function pickOption(groups: BuilderGroup[], choice: BuilderChoice, id: string): BuilderOption {
  const group = groups.find((g) => g.id === id);
  if (!group) throw new Error(`Unknown builder group: ${id}`);
  return group.options.find((x) => x.value === choice[id]) ?? group.options[0];
}

export const defaultChoice = (groups: BuilderGroup[]): BuilderChoice => Object.fromEntries(groups.map((g) => [g.id, g.options[0].value]));
