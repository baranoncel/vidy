import { CommandError } from "../errors";
import { defaultIdFactory } from "../factory";
import type { CaptionWord, Item, Project, Track } from "../schema";
import { clipSourceRange, itemEnd, sourceToTimeline } from "../time";
import type { IdFactory, TimeRange } from "../types";
import { assetOf, checkedIdFactory, commit, requireAsset, withItems } from "./internal";
import { clearInnerEdges, retimeItem, shiftItem, wordMid } from "./retime";

/**
 * Rounds to integer ms, clamps at 0, sorts, and merges overlapping or touching
 * ranges. Throws on a range whose end is not after its start.
 */
export function normalizeRanges(ranges: readonly TimeRange[]): TimeRange[] {
  const cleaned = ranges.map((r) => {
    if (!Number.isFinite(r.startMs) || !Number.isFinite(r.endMs) || r.endMs <= r.startMs) {
      throw new CommandError("INVALID_ARGUMENT", `Invalid range ${r.startMs}-${r.endMs} ms: end must be after start`);
    }
    return { startMs: Math.max(0, Math.round(r.startMs)), endMs: Math.max(0, Math.round(r.endMs)) };
  });
  const sorted = cleaned.filter((r) => r.endMs > r.startMs).sort((a, b) => a.startMs - b.startMs);
  const merged: TimeRange[] = [];
  for (const r of sorted) {
    const last = merged[merged.length - 1];
    if (last && r.startMs <= last.endMs) {
      merged[merged.length - 1] = { startMs: last.startMs, endMs: Math.max(last.endMs, r.endMs) };
    } else {
      merged.push(r);
    }
  }
  return merged;
}

/** Ripple map: where timeline ms `t` lands once `cuts` are removed. Monotone, so it never reorders items. */
export function rippleTime(cuts: readonly TimeRange[], t: number): number {
  let removed = 0;
  for (const c of cuts) {
    if (c.startMs >= t) break;
    removed += Math.min(t, c.endMs) - c.startMs;
  }
  return t - removed;
}

function survivingSpans(cuts: readonly TimeRange[], start: number, end: number): TimeRange[] {
  const spans: TimeRange[] = [];
  let cursor = start;
  for (const c of cuts) {
    if (c.endMs <= cursor) continue;
    if (c.startMs >= end) break;
    if (c.startMs > cursor) spans.push({ startMs: cursor, endMs: c.startMs });
    cursor = Math.max(cursor, c.endMs);
  }
  if (cursor < end) spans.push({ startMs: cursor, endMs: end });
  return spans;
}

function inAnyCut(cuts: readonly TimeRange[], t: number): boolean {
  return cuts.some((c) => c.startMs <= t && t < c.endMs);
}

function rippleWord(cuts: readonly TimeRange[], w: CaptionWord): CaptionWord {
  return {
    ...w,
    startMs: rippleTime(cuts, w.startMs),
    endMs: rippleTime(cuts, w.endMs),
    timestampMs: w.timestampMs === null ? null : rippleTime(cuts, w.timestampMs),
  };
}

function cutItem(project: Project, cuts: readonly TimeRange[], item: Item, idFactory: IdFactory): Item[] {
  const end = itemEnd(item);
  const spans = survivingSpans(cuts, item.start, end);
  if (spans.length === 0) return [];
  const newStart = rippleTime(cuts, item.start);
  if (spans.length === 1 && spans[0].startMs === item.start && spans[0].endMs === end) {
    return [shiftItem(item, newStart - item.start)];
  }
  if (item.type === "media") {
    const asset = assetOf(project, item);
    return spans.map((span, i) => {
      const piece = clearInnerEdges(retimeItem(item, asset, span.startMs, span.endMs), {
        start: span.startMs !== item.start,
        end: span.endMs !== end,
      });
      const withId = i === 0 ? piece : { ...piece, id: idFactory() };
      return shiftItem(withId, rippleTime(cuts, span.startMs) - span.startMs);
    });
  }
  // Text, shapes and captions look the same along their length, so they stay one
  // item. Their in/out animations are kept: unlike a split, nothing plays
  // seamlessly before or after the surviving part, so its new edges are real edges.
  const duration = rippleTime(cuts, end) - newStart;
  if (item.type === "caption") {
    const words = item.words.filter((w) => !inAnyCut(cuts, wordMid(w))).map((w) => rippleWord(cuts, w));
    return [{ ...item, start: newStart, duration, words }];
  }
  return [{ ...item, start: newStart, duration }];
}

/**
 * Removes the given timeline spans from every unlocked track (splitting and
 * trimming items that straddle them) and closes the gaps by shifting everything
 * after each span left. Locked tracks are left exactly as they are. A fixed
 * project duration shrinks by the removed time.
 */
export function cutTimelineRanges(
  project: Project,
  args: { ranges: readonly TimeRange[] },
  idFactory: IdFactory = defaultIdFactory,
): Project {
  const cuts = normalizeRanges(args.ranges);
  if (cuts.length === 0) return project;
  const nextId = checkedIdFactory(project, idFactory);
  const tracks = project.tracks.map((track): Track => {
    if (track.locked) return track;
    return withItems(track, track.items.flatMap((item) => cutItem(project, cuts, item, nextId)));
  });
  const durationMode =
    project.durationMode === "auto"
      ? project.durationMode
      : { fixedMs: Math.max(1, rippleTime(cuts, project.durationMode.fixedMs)) };
  return commit({ ...project, tracks, durationMode });
}

/** Maps source-ms ranges of an asset to the timeline ranges where unlocked clips of it play them. */
export function sourceRangesToTimeline(project: Project, assetId: string, ranges: readonly TimeRange[]): TimeRange[] {
  for (const r of ranges) {
    if (!Number.isFinite(r.startMs) || !Number.isFinite(r.endMs) || r.endMs <= r.startMs) {
      throw new CommandError("INVALID_ARGUMENT", `Invalid source range ${r.startMs}-${r.endMs} ms`);
    }
  }
  const out: TimeRange[] = [];
  for (const track of project.tracks) {
    if (track.locked) continue;
    for (const item of track.items) {
      if (item.type !== "media" || item.assetId !== assetId) continue;
      const src = clipSourceRange(item);
      for (const r of ranges) {
        const a = Math.max(r.startMs, src.startMs);
        const b = Math.min(r.endMs, src.endMs);
        if (b <= a) continue;
        const startMs = Math.max(item.start, sourceToTimeline(item, a));
        const endMs = Math.min(itemEnd(item), sourceToTimeline(item, b));
        if (endMs > startMs) out.push({ startMs, endMs });
      }
    }
  }
  return out;
}

/**
 * Cuts spans of an asset's SOURCE time wherever unlocked clips play them, by
 * mapping through each clip's trimStart and speed and calling cutTimelineRanges.
 * This powers transcript editing and filler-word or silence removal.
 */
export function cutSourceRanges(
  project: Project,
  args: { assetId: string; ranges: readonly TimeRange[] },
  idFactory: IdFactory = defaultIdFactory,
): Project {
  requireAsset(project, args.assetId);
  const timeline = sourceRangesToTimeline(project, args.assetId, args.ranges);
  if (timeline.length === 0) return project;
  return cutTimelineRanges(project, { ranges: timeline }, idFactory);
}
