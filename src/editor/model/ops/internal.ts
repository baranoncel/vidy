import { CommandError } from "../errors";
import { formatIssues, ItemSchema, ProjectLightSchema, type Asset, type Item, type Project, type Track } from "../schema";
import { itemEnd } from "../time";
import { itemTrackMismatch } from "../validate";

export interface LocatedItem {
  track: Track;
  trackIndex: number;
  item: Item;
  itemIndex: number;
}

export function locateTrack(project: Project, trackId: string): { track: Track; index: number } {
  const index = project.tracks.findIndex((t) => t.id === trackId);
  if (index < 0) throw new CommandError("NOT_FOUND", `Track "${trackId}" not found`);
  return { track: project.tracks[index], index };
}

export function locateItem(project: Project, itemId: string): LocatedItem {
  for (let trackIndex = 0; trackIndex < project.tracks.length; trackIndex++) {
    const track = project.tracks[trackIndex];
    const itemIndex = track.items.findIndex((i) => i.id === itemId);
    if (itemIndex >= 0) return { track, trackIndex, item: track.items[itemIndex], itemIndex };
  }
  throw new CommandError("NOT_FOUND", `Item "${itemId}" not found`);
}

export function assertUnlocked(track: Track): void {
  if (track.locked) throw new CommandError("LOCKED", `Track "${track.name}" (${track.id}) is locked`);
}

export function sortByStart(items: readonly Item[]): Item[] {
  return [...items].sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
}

export function replaceTrack(project: Project, index: number, track: Track): Project {
  return { ...project, tracks: project.tracks.map((t, i) => (i === index ? track : t)) };
}

export function withItems(track: Track, items: readonly Item[]): Track {
  return { ...track, items: sortByStart(items) };
}

export function findOverlap(
  items: readonly Item[],
  span: Pick<Item, "start" | "duration">,
  ignoreIds: ReadonlySet<string> = new Set(),
): Item | undefined {
  const end = itemEnd(span);
  return items.find((i) => !ignoreIds.has(i.id) && i.start < end && span.start < itemEnd(i));
}

export function assertFits(track: Track, item: Item, ignoreIds: ReadonlySet<string> = new Set([item.id])): void {
  const other = findOverlap(track.items, item, ignoreIds);
  if (other) {
    throw new CommandError(
      "OVERLAP",
      `Item "${item.id}" (${item.start}-${itemEnd(item)} ms) would overlap item "${other.id}" ` +
        `(${other.start}-${itemEnd(other)} ms) on track "${track.name}" (${track.id})`,
    );
  }
}

export function assetOf(project: Project, item: Item): Asset | undefined {
  return item.type === "media" ? project.assets[item.assetId] : undefined;
}

export function requireAsset(project: Project, assetId: string): Asset {
  const asset = project.assets[assetId];
  if (!asset) throw new CommandError("NOT_FOUND", `Asset "${assetId}" not found`);
  return asset;
}

export function assertCompatible(project: Project, track: Track, item: Item): void {
  const asset = item.type === "media" ? requireAsset(project, item.assetId) : undefined;
  const mismatch = itemTrackMismatch(track.kind, item.type, asset?.kind);
  if (mismatch) throw new CommandError("INCOMPATIBLE", `Cannot place item "${item.id}": ${mismatch}`);
}

export function allIds(project: Project): Set<string> {
  const ids = new Set<string>(Object.keys(project.assets));
  for (const track of project.tracks) {
    ids.add(track.id);
    for (const item of track.items) ids.add(item.id);
  }
  return ids;
}

export function assertNewId(project: Project, id: string): void {
  if (allIds(project).has(id)) throw new CommandError("INVALID_ARGUMENT", `Id "${id}" is already in use`);
}

/** Wraps an id factory so a generated id that collides with an existing or earlier one fails clearly. */
export function checkedIdFactory(project: Project, idFactory: () => string): () => string {
  const used = allIds(project);
  return () => {
    const id = idFactory();
    if (used.has(id)) throw new CommandError("INVALID_ARGUMENT", `Id "${id}" is already in use`);
    used.add(id);
    return id;
  };
}

/** Removes keys whose value is undefined so patches can clear optional fields and JSON stays clean. */
export function stripUndefined<T extends object>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

export function assertMs(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new CommandError("INVALID_ARGUMENT", `${name} must be a non-negative integer number of ms (got ${value})`);
  }
}

/** Schema-checks a single item so a bad patch fails with a field-level message. */
export function validateItem(item: unknown): Item {
  const result = ItemSchema.safeParse(item);
  if (!result.success) {
    throw new CommandError("INVALID_ARGUMENT", `Invalid item: ${formatIssues(result.error).join("; ")}`);
  }
  return item as Item;
}

/** Final gate for every command: the result must satisfy the full schema (transcripts excepted). */
export function commit(project: Project): Project {
  const result = ProjectLightSchema.safeParse(project);
  if (!result.success) {
    throw new CommandError("INVALID_PROJECT", `Edit would produce an invalid project: ${formatIssues(result.error).join("; ")}`);
  }
  return project;
}
