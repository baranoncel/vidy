import { CommandError } from "../errors";
import { defaultIdFactory } from "../factory";
import type { CaptionItem, CaptionWord, MediaItem, Project } from "../schema";
import { clipSourceRange, itemEnd, sourceToTimeline } from "../time";
import type { IdFactory } from "../types";
import { assertFits, assertUnlocked, commit, locateItem, locateTrack, replaceTrack, requireAsset, withItems } from "./internal";
import { clampWord, wordMid } from "./retime";
import { addTrack } from "./tracks";

export interface CaptionSegmentOptions {
  /** Most words per caption segment (one segment = one caption item). Default 8. */
  wordsPerSegment?: number;
  /** A silence longer than this starts a new segment. Default 700 ms. */
  maxGapMs?: number;
}

function toTimeline(clip: MediaItem, w: CaptionWord): CaptionWord {
  const lo = clip.start;
  const hi = itemEnd(clip);
  const map = (ms: number) => Math.min(hi, Math.max(lo, sourceToTimeline(clip, ms)));
  return {
    ...w,
    startMs: map(w.startMs),
    endMs: map(w.endMs),
    timestampMs: w.timestampMs === null ? null : map(w.timestampMs),
  };
}

function groupWords(words: readonly CaptionWord[], perSegment: number, maxGapMs: number): CaptionWord[][] {
  const groups: CaptionWord[][] = [];
  let current: CaptionWord[] = [];
  for (const w of words) {
    const prev = current[current.length - 1];
    const breakHere =
      prev !== undefined &&
      (current.length >= perSegment || w.startMs - prev.endMs > maxGapMs || prev.pageBreakAfter === true);
    if (breakHere) {
      groups.push(current);
      current = [];
    }
    current.push(w);
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

/**
 * Builds caption segments (timeline-absolute) for the part of an asset's
 * transcript that a clip plays. Segments never overlap and stay inside the clip.
 */
export function captionSegmentsForClip(
  project: Project,
  clipId: string,
  options: CaptionSegmentOptions = {},
): Omit<CaptionItem, "id">[] {
  const { item } = locateItem(project, clipId);
  if (item.type !== "media") throw new CommandError("INCOMPATIBLE", `Item "${clipId}" is not a media clip`);
  const asset = requireAsset(project, item.assetId);
  if (!asset.transcript) throw new CommandError("NOT_FOUND", `Asset "${asset.id}" has no transcript`);
  const src = clipSourceRange(item);
  const words = asset.transcript.words
    .filter((w) => wordMid(w) >= src.startMs && wordMid(w) < src.endMs)
    .map((w) => toTimeline(item, w));
  const groups = groupWords(words, options.wordsPerSegment ?? 8, options.maxGapMs ?? 700);
  const clipEnd = itemEnd(item);
  const segments: Omit<CaptionItem, "id">[] = [];
  let floor = item.start;
  for (const group of groups) {
    const start = Math.min(Math.max(floor, Math.floor(group[0].startMs)), clipEnd - 1);
    const end = Math.min(clipEnd, Math.max(start + 1, Math.ceil(group[group.length - 1].endMs)));
    segments.push({
      type: "caption",
      start,
      duration: end - start,
      words: group.map((w) => clampWord(w, start, end)),
    });
    floor = end;
    if (floor >= clipEnd) break;
  }
  return segments;
}

/**
 * Adds caption items generated from the clip's asset transcript. Without
 * `trackId` a new caption track is created on top; with it, segments must not
 * overlap existing captions there.
 */
export function generateCaptions(
  project: Project,
  args: { clipId: string; trackId?: string } & CaptionSegmentOptions,
  idFactory: IdFactory = defaultIdFactory,
): Project {
  const segments = captionSegmentsForClip(project, args.clipId, args);
  let working = project;
  let index: number;
  if (args.trackId === undefined) {
    working = addTrack(project, { kind: "caption" }, idFactory);
    index = working.tracks.length - 1;
  } else {
    const located = locateTrack(project, args.trackId);
    assertUnlocked(located.track);
    if (located.track.kind !== "caption") {
      throw new CommandError("INCOMPATIBLE", `Track "${args.trackId}" is not a caption track`);
    }
    index = located.index;
  }
  const track = working.tracks[index];
  const items = segments.map((s) => ({ ...s, id: idFactory() }));
  items.forEach((item) => assertFits(track, item));
  return commit(replaceTrack(working, index, withItems(track, [...track.items, ...items])));
}
