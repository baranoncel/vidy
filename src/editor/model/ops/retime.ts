import { CommandError } from "../errors";
import type { Asset, CaptionWord, Item } from "../schema";
import { SOURCE_EPSILON_MS } from "../validate";

// Flooring source offsets never moves a clip's source end later, so repeated
// split/trim/cut cannot drift a clip past the end of its asset. The tiny nudge
// keeps float noise such as 1329.9999999 from flooring a whole ms down.
const FLOOR_NUDGE = 1e-7;

function floorSourceMs(value: number): number {
  return Math.floor(value + FLOOR_NUDGE);
}

function shiftWord(word: CaptionWord, delta: number): CaptionWord {
  return {
    ...word,
    startMs: word.startMs + delta,
    endMs: word.endMs + delta,
    timestampMs: word.timestampMs === null ? null : word.timestampMs + delta,
  };
}

/** Moves an item in time without changing its content (caption words move with it). */
export function shiftItem<T extends Item>(item: T, delta: number): T {
  if (delta === 0) return item;
  const moved = { ...item, start: item.start + delta };
  if (moved.type === "caption") return { ...moved, words: moved.words.map((w) => shiftWord(w, delta)) } as T;
  return moved;
}

export function clampWord(word: CaptionWord, from: number, to: number): CaptionWord {
  const startMs = Math.min(Math.max(word.startMs, from), to);
  const endMs = Math.max(Math.min(word.endMs, to), startMs);
  const timestampMs =
    word.timestampMs === null ? null : Math.min(Math.max(word.timestampMs, startMs), endMs);
  return { ...word, startMs, endMs, timestampMs };
}

export function wordMid(word: CaptionWord): number {
  return (word.startMs + word.endMs) / 2;
}

/** Caption words whose midpoint falls in [from, to), clamped to that range. */
export function wordsWithin(words: readonly CaptionWord[], from: number, to: number): CaptionWord[] {
  return words.filter((w) => wordMid(w) >= from && wordMid(w) < to).map((w) => clampWord(w, from, to));
}

/**
 * Re-cuts an item to the timeline span [newStart, newEnd) while keeping its
 * content anchored in time: whatever showed at timeline t still shows at t.
 * Media clips adjust trimStart; images have no source time and only resize.
 */
export function retimeItem<T extends Item>(item: T, asset: Asset | undefined, newStart: number, newEnd: number): T {
  if (newEnd <= newStart) {
    throw new CommandError("INVALID_ARGUMENT", `Item "${item.id}" would have no duration (${newStart}-${newEnd} ms)`);
  }
  const base = { ...item, start: newStart, duration: newEnd - newStart };
  if (base.type === "caption") return { ...base, words: wordsWithin(base.words, newStart, newEnd) } as T;
  if (base.type !== "media" || asset?.durationMs === undefined) return base;

  const raw = base.trimStart + (newStart - item.start) * base.speed;
  if (raw <= -1) {
    throw new CommandError(
      "OUT_OF_RANGE",
      `Clip "${item.id}" cannot start before the beginning of its source (would need source ms ${raw})`,
    );
  }
  // A sub-ms negative offset is flooring drift from an earlier trim; snap it to 0
  // so dragging a start handle back to where it was always works.
  const trimStart = raw < 0 ? 0 : floorSourceMs(raw);
  assertWithinSource(item.id, asset, trimStart, base.duration, base.speed);
  return { ...base, trimStart } as T;
}

export function assertWithinSource(id: string, asset: Asset, trimStart: number, duration: number, speed: number): void {
  if (asset.durationMs === undefined) return;
  const sourceEnd = trimStart + duration * speed;
  if (sourceEnd > asset.durationMs + SOURCE_EPSILON_MS) {
    throw new CommandError(
      "OUT_OF_RANGE",
      `Clip "${id}" cannot extend past the end of its source: needs source ms ${sourceEnd} ` +
        `but asset "${asset.id}" is ${asset.durationMs} ms long`,
    );
  }
}

/**
 * After a split or cut the inner edges are no longer the item's real start/end,
 * so fades, transitions and text in/out animations are dropped there.
 */
export function clearInnerEdges<T extends Item>(item: T, edges: { start: boolean; end: boolean }): T {
  if (item.type === "media") {
    const { transitionIn, ...rest } = item;
    const next = { ...rest, fadeInMs: edges.start ? 0 : item.fadeInMs, fadeOutMs: edges.end ? 0 : item.fadeOutMs };
    return (edges.start || !transitionIn ? next : { ...next, transitionIn }) as T;
  }
  if (item.type === "text") {
    const { animationIn, animationOut, ...rest } = item;
    return {
      ...rest,
      ...(edges.start || animationIn === undefined ? {} : { animationIn }),
      ...(edges.end || animationOut === undefined ? {} : { animationOut }),
    } as T;
  }
  return item;
}
