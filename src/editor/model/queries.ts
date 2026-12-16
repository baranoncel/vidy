import type { Item, Project, Track } from "./schema";

export interface FoundItem {
  item: Item;
  track: Track;
  trackIndex: number;
}

/** Non-throwing lookup, e.g. to find where addItem placed an item. */
export function findItem(project: Project, itemId: string): FoundItem | undefined {
  for (let trackIndex = 0; trackIndex < project.tracks.length; trackIndex++) {
    const track = project.tracks[trackIndex];
    const item = track.items.find((i) => i.id === itemId);
    if (item) return { item, track, trackIndex };
  }
  return undefined;
}

export function findTrack(project: Project, trackId: string): Track | undefined {
  return project.tracks.find((t) => t.id === trackId);
}
