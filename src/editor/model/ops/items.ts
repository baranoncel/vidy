import { CommandError } from "../errors";
import { defaultIdFactory } from "../factory";
import type { Item, Project, Track, TrackKind } from "../schema";
import { itemEnd } from "../time";
import type { IdFactory, ItemDraft, ItemPatch } from "../types";
import {
  assertCompatible,
  assertFits,
  assertMs,
  assertNewId,
  assertUnlocked,
  commit,
  findOverlap,
  locateItem,
  locateTrack,
  replaceTrack,
  requireAsset,
  sortByStart,
  stripUndefined,
  validateItem,
  withItems,
} from "./internal";
import { shiftItem } from "./retime";
import { addTrack } from "./tracks";

/**
 * strict: throw on overlap.
 * first-free: same track, earliest free gap at or after `start` (never fails).
 * new-track: same start; another free track of the same kind, else a new track directly above.
 */
export type Placement = "strict" | "first-free" | "new-track";

export interface AddItemArgs {
  item: ItemDraft;
  /** When omitted, the topmost unlocked track of the item's natural kind is used (created if missing). */
  trackId?: string;
  placement?: Placement;
}

export function preferredTrackKind(project: Project, item: Item): TrackKind {
  switch (item.type) {
    case "media":
      return requireAsset(project, item.assetId).kind === "audio" ? "audio" : "video";
    case "text":
      return "text";
    case "caption":
      return "caption";
    case "shape":
      return "overlay";
  }
}

export function firstFreeStart(items: readonly Item[], from: number, duration: number): number {
  let candidate = from;
  for (const other of sortByStart(items)) {
    if (itemEnd(other) <= candidate) continue;
    if (other.start >= candidate + duration) break;
    candidate = itemEnd(other);
  }
  return candidate;
}

function insertInto(project: Project, trackIndex: number, item: Item): Project {
  const track = project.tracks[trackIndex];
  return replaceTrack(project, trackIndex, withItems(track, [...track.items, item]));
}

function insertTrackLike(project: Project, like: Pick<Track, "kind" | "captionStyle">, index: number, idFactory: IdFactory): Project {
  return addTrack(project, { kind: like.kind, index, captionStyle: like.captionStyle }, idFactory);
}

function resolveTrackIndex(project: Project, item: Item, trackId: string | undefined, idFactory: IdFactory) {
  if (trackId !== undefined) {
    const { track, index } = locateTrack(project, trackId);
    assertUnlocked(track);
    assertCompatible(project, track, item);
    return { project, index };
  }
  const kind = preferredTrackKind(project, item);
  const index = project.tracks.findLastIndex((t) => t.kind === kind && !t.locked);
  if (index >= 0) return { project, index };
  const next = addTrack(project, { kind }, idFactory);
  return { project: next, index: next.tracks.length - 1 };
}

/** Inserts an already-identified item according to `placement`. Does not commit. */
export function placeItem(
  project: Project,
  item: Item,
  trackId: string | undefined,
  placement: Placement,
  idFactory: IdFactory,
): Project {
  const resolved = resolveTrackIndex(project, item, trackId, idFactory);
  const working = resolved.project;
  const track = working.tracks[resolved.index];
  if (!findOverlap(track.items, item)) return insertInto(working, resolved.index, item);
  if (placement === "strict") assertFits(track, item);
  if (placement === "first-free") {
    const start = firstFreeStart(track.items, item.start, item.duration);
    return insertInto(working, resolved.index, shiftItem(item, start - item.start));
  }
  const alt = working.tracks.findIndex((t) => t.kind === track.kind && !t.locked && !findOverlap(t.items, item));
  if (alt >= 0) return insertInto(working, alt, item);
  const withTrack = insertTrackLike(working, track, resolved.index + 1, idFactory);
  return insertInto(withTrack, resolved.index + 1, item);
}

export function addItem(project: Project, args: AddItemArgs, idFactory: IdFactory = defaultIdFactory): Project {
  const item = validateItem({ ...args.item, id: args.item.id ?? idFactory() });
  assertNewId(project, item.id);
  return commit(placeItem(project, item, args.trackId, args.placement ?? "strict", idFactory));
}

/**
 * Shallow-merges `patch` into the item (nested objects such as `style` are
 * replaced, not merged). A key set to undefined removes an optional field.
 * Caption words are not shifted by a start change; use moveItem for that.
 */
export function updateItem(project: Project, args: { itemId: string; patch: ItemPatch }): Project {
  const loc = locateItem(project, args.itemId);
  assertUnlocked(loc.track);
  const patch = args.patch as Record<string, unknown>;
  if (("id" in patch && patch.id !== loc.item.id) || ("type" in patch && patch.type !== loc.item.type)) {
    throw new CommandError("INVALID_ARGUMENT", "An item's id and type cannot be changed");
  }
  const next = validateItem(stripUndefined({ ...loc.item, ...patch, id: loc.item.id, type: loc.item.type }));
  assertCompatible(project, loc.track, next);
  assertFits(loc.track, next);
  const items = loc.track.items.map((i) => (i.id === next.id ? next : i));
  return commit(replaceTrack(project, loc.trackIndex, withItems(loc.track, items)));
}

/** Moves an item to `start` (timeline ms), optionally onto another compatible track. */
export function moveItem(project: Project, args: { itemId: string; start: number; trackId?: string }): Project {
  assertMs(args.start, "start");
  const loc = locateItem(project, args.itemId);
  assertUnlocked(loc.track);
  const target = args.trackId === undefined ? { track: loc.track, index: loc.trackIndex } : locateTrack(project, args.trackId);
  assertUnlocked(target.track);
  assertCompatible(project, target.track, loc.item);
  if (target.index === loc.trackIndex && args.start === loc.item.start) return project;
  const moved = shiftItem(loc.item, args.start - loc.item.start);
  assertFits(target.track, moved);
  const removed = replaceTrack(project, loc.trackIndex, {
    ...loc.track,
    items: loc.track.items.filter((i) => i.id !== loc.item.id),
  });
  return commit(insertInto(removed, target.index, moved));
}

/**
 * Deletes items. With `ripple`, later items on the same track shift left by the
 * deleted durations; other tracks are untouched (use cutTimelineRanges for a global ripple).
 */
export function deleteItems(project: Project, args: { ids: readonly string[]; ripple?: boolean }): Project {
  const ids = new Set(args.ids);
  if (ids.size === 0) return project;
  for (const id of ids) assertUnlocked(locateItem(project, id).track);
  const tracks = project.tracks.map((track) => {
    if (!track.items.some((i) => ids.has(i.id))) return track;
    const removed = track.items.filter((i) => ids.has(i.id));
    const kept = track.items.filter((i) => !ids.has(i.id));
    if (!args.ripple) return { ...track, items: kept };
    const shiftFor = (item: Item) =>
      removed.filter((r) => itemEnd(r) <= item.start).reduce((sum, r) => sum + r.duration, 0);
    return withItems(track, kept.map((i) => shiftItem(i, -shiftFor(i))));
  });
  return commit({ ...project, tracks });
}

/**
 * Copies an item with a new id. Without `start` the copy goes right after the
 * original (or the next free gap on that track); with `start` it must fit there.
 */
export function duplicateItem(
  project: Project,
  args: { itemId: string; start?: number; trackId?: string },
  idFactory: IdFactory = defaultIdFactory,
): Project {
  const loc = locateItem(project, args.itemId);
  if (args.start !== undefined) assertMs(args.start, "start");
  const copy = shiftItem({ ...loc.item, id: idFactory() }, (args.start ?? itemEnd(loc.item)) - loc.item.start);
  assertNewId(project, copy.id);
  const placement: Placement = args.start === undefined ? "first-free" : "strict";
  return commit(placeItem(project, copy, args.trackId ?? loc.track.id, placement, idFactory));
}
