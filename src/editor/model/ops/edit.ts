import { CommandError } from "../errors";
import { defaultIdFactory } from "../factory";
import type { Project } from "../schema";
import { itemEnd } from "../time";
import type { IdFactory } from "../types";
import {
  assertFits,
  assertMs,
  assertNewId,
  assertUnlocked,
  assetOf,
  commit,
  locateItem,
  replaceTrack,
  withItems,
} from "./internal";
import { assertWithinSource, clearInnerEdges, retimeItem, shiftItem } from "./retime";

export const MIN_SPEED = 0.25;
export const MAX_SPEED = 4;

/**
 * Moves one edge of an item to timeline ms `to`; the content stays anchored in time.
 * For media, trimming the start shifts trimStart by delta * speed. Fails before
 * source 0, past the asset's end, or into a neighbour.
 */
export function trimItem(
  project: Project,
  args: { itemId: string; edge: "start" | "end"; to: number },
): Project {
  assertMs(args.to, "to");
  const loc = locateItem(project, args.itemId);
  assertUnlocked(loc.track);
  const { item } = loc;
  const end = itemEnd(item);
  if (args.edge === "start" && args.to >= end) {
    throw new CommandError("INVALID_ARGUMENT", `Start edge must stay before the item's end (${end} ms)`);
  }
  if (args.edge === "end" && args.to <= item.start) {
    throw new CommandError("INVALID_ARGUMENT", `End edge must stay after the item's start (${item.start} ms)`);
  }
  const asset = assetOf(project, item);
  const next =
    args.edge === "start" ? retimeItem(item, asset, args.to, end) : retimeItem(item, asset, item.start, args.to);
  assertFits(loc.track, next);
  const items = loc.track.items.map((i) => (i.id === item.id ? next : i));
  return commit(replaceTrack(project, loc.trackIndex, withItems(loc.track, items)));
}

/**
 * Splits an item at timeline ms `at` (strictly inside). The left half keeps the
 * id, fade-in and in-animation; the right half gets a new id, the fade-out and out-animation.
 */
export function splitItem(
  project: Project,
  args: { itemId: string; at: number },
  idFactory: IdFactory = defaultIdFactory,
): Project {
  const loc = locateItem(project, args.itemId);
  assertUnlocked(loc.track);
  const { item } = loc;
  const end = itemEnd(item);
  if (!(item.start < args.at && args.at < end) || !Number.isInteger(args.at)) {
    throw new CommandError(
      "INVALID_ARGUMENT",
      `Split point ${args.at} ms must be an integer strictly inside item "${item.id}" (${item.start}-${end} ms)`,
    );
  }
  const asset = assetOf(project, item);
  const left = clearInnerEdges(retimeItem(item, asset, item.start, args.at), { start: false, end: true });
  const right = clearInnerEdges({ ...retimeItem(item, asset, args.at, end), id: idFactory() }, { start: true, end: false });
  assertNewId(project, right.id);
  const items = [...loc.track.items.filter((i) => i.id !== item.id), left, right];
  return commit(replaceTrack(project, loc.trackIndex, withItems(loc.track, items)));
}

/**
 * Changes a media clip's playback speed. The start and the source span stay;
 * the timeline duration becomes span / speed. With `ripple`, later items on the
 * same track move by the change in length; without it, growing into a neighbour fails.
 */
export function setSpeed(
  project: Project,
  args: { itemId: string; speed: number; ripple?: boolean },
): Project {
  const loc = locateItem(project, args.itemId);
  assertUnlocked(loc.track);
  const { item } = loc;
  if (item.type !== "media") {
    throw new CommandError("INCOMPATIBLE", `Only media clips have a speed; "${item.id}" is a ${item.type} item`);
  }
  if (!(args.speed >= MIN_SPEED && args.speed <= MAX_SPEED)) {
    throw new CommandError("INVALID_ARGUMENT", `Speed must be between ${MIN_SPEED} and ${MAX_SPEED} (got ${args.speed})`);
  }
  const asset = assetOf(project, item);
  const span = item.duration * item.speed;
  // Flooring never lengthens the source span, so restoring a speed cannot collide
  // with a flush neighbour. The cost: a speed round trip can lose a few ms once (1001 -> 999 via 3x).
  const duration = Math.max(1, Math.floor(span / args.speed + 1e-7));
  if (asset) assertWithinSource(item.id, asset, item.trimStart, duration, args.speed);
  const next = { ...item, speed: args.speed, duration };
  const oldEnd = itemEnd(item);
  const delta = itemEnd(next) - oldEnd;
  const others = loc.track.items
    .filter((i) => i.id !== item.id)
    .map((i) => (args.ripple && i.start >= oldEnd ? shiftItem(i, delta) : i));
  const track = { ...loc.track, items: others };
  assertFits(track, next);
  return commit(replaceTrack(project, loc.trackIndex, withItems(track, [...others, next])));
}
