import type { Project } from "./schema";

export const HISTORY_LIMIT = 200;
export const COALESCE_WINDOW_MS = 800;

export interface HistoryEntry {
  /** The project as it was before the action named by `label`. */
  readonly project: Project;
  readonly label: string;
}

export interface History {
  readonly past: readonly HistoryEntry[];
  readonly present: Project;
  /** Last element is the next redo. */
  readonly future: readonly HistoryEntry[];
  /** The last apply, for coalescing. Cleared by undo/redo so they always break a run. */
  readonly last: { readonly coalesceKey: string; readonly at: number } | null;
}

export interface ApplyOptions {
  /** Consecutive applies with the same key within COALESCE_WINDOW_MS become one undo step. */
  coalesceKey?: string;
  /** Clock override for deterministic tests. Defaults to Date.now(). */
  now?: number;
}

export function createHistory(project: Project): History {
  return { past: [], present: project, future: [], last: null };
}

/**
 * Runs `fn` on the present project and records the change. If `fn` throws, the
 * error propagates and nothing is recorded. A result identical (===) to the
 * present is a no-op and returns the same history.
 */
export function apply(
  history: History,
  label: string,
  fn: (project: Project) => Project,
  options: ApplyOptions = {},
): History {
  const next = fn(history.present);
  if (next === history.present) return history;
  const now = options.now ?? Date.now();
  const key = options.coalesceKey;
  const last = history.last;
  const coalesce =
    key !== undefined &&
    last !== null &&
    last.coalesceKey === key &&
    now - last.at <= COALESCE_WINDOW_MS &&
    history.past.length > 0;
  const stamp = key === undefined ? null : { coalesceKey: key, at: now };
  if (coalesce) return { past: history.past, present: next, future: [], last: stamp };
  const past = [...history.past, { project: history.present, label }];
  return {
    past: past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past,
    present: next,
    future: [],
    last: stamp,
  };
}

export function canUndo(history: History): boolean {
  return history.past.length > 0;
}

export function canRedo(history: History): boolean {
  return history.future.length > 0;
}

export function undo(history: History): History {
  const entry = history.past[history.past.length - 1];
  if (!entry) return history;
  return {
    past: history.past.slice(0, -1),
    present: entry.project,
    future: [...history.future, { project: history.present, label: entry.label }],
    last: null,
  };
}

export function redo(history: History): History {
  const entry = history.future[history.future.length - 1];
  if (!entry) return history;
  return {
    past: [...history.past, { project: history.present, label: entry.label }],
    present: entry.project,
    future: history.future.slice(0, -1),
    last: null,
  };
}

/** Label of the action undo would revert, for "Undo <label>" menus. */
export function undoLabel(history: History): string | undefined {
  return history.past[history.past.length - 1]?.label;
}

export function redoLabel(history: History): string | undefined {
  return history.future[history.future.length - 1]?.label;
}
