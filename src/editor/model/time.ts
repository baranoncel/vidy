import type { Item, MediaItem, Project, Track } from "./schema";
import type { TimeRange } from "./types";

export const MIN_AUTO_DURATION_MS = 1000;

export function msToFrames(ms: number, fps: number): number {
  return Math.round((ms * fps) / 1000);
}

export function framesToMs(frames: number, fps: number): number {
  return Math.round((frames * 1000) / fps);
}

export function itemEnd(item: Pick<Item, "start" | "duration">): number {
  return item.start + item.duration;
}

/** Fixed duration, or the last item end across all tracks (at least MIN_AUTO_DURATION_MS). */
export function projectDurationMs(project: Project): number {
  if (project.durationMode !== "auto") return project.durationMode.fixedMs;
  let end = 0;
  for (const track of project.tracks) {
    for (const item of track.items) end = Math.max(end, itemEnd(item));
  }
  return Math.max(MIN_AUTO_DURATION_MS, end);
}

export interface ItemHit {
  track: Track;
  trackIndex: number;
  item: Item;
}

/** Items active at `ms` (start <= ms < end), ordered bottom track first. Hidden tracks are included. */
export function itemsAt(project: Project, ms: number): ItemHit[] {
  const hits: ItemHit[] = [];
  project.tracks.forEach((track, trackIndex) => {
    for (const item of track.items) {
      if (item.start <= ms && ms < itemEnd(item)) hits.push({ track, trackIndex, item });
    }
  });
  return hits;
}

type ClipTiming = Pick<MediaItem, "start" | "duration" | "trimStart" | "speed">;

/** Timeline ms at which source `sourceMs` plays. Unrounded; may lie outside the clip. */
export function sourceToTimeline(clip: ClipTiming, sourceMs: number): number {
  return clip.start + (sourceMs - clip.trimStart) / clip.speed;
}

/** Source ms shown at timeline `timelineMs`. Unrounded; may lie outside the clip. */
export function timelineToSource(clip: ClipTiming, timelineMs: number): number {
  return clip.trimStart + (timelineMs - clip.start) * clip.speed;
}

/** Source span [trimStart, trimStart + duration * speed) the clip plays. */
export function clipSourceRange(clip: ClipTiming): TimeRange {
  return { startMs: clip.trimStart, endMs: clip.trimStart + clip.duration * clip.speed };
}
