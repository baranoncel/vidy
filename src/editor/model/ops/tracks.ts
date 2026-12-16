import { CommandError } from "../errors";
import { defaultIdFactory, newTrack } from "../factory";
import type { CaptionStyle, Project, Track, TrackKind } from "../schema";
import type { IdFactory } from "../types";
import { assertNewId, assertUnlocked, commit, locateTrack, replaceTrack } from "./internal";

export interface AddTrackArgs {
  kind: TrackKind;
  id?: string;
  name?: string;
  /** Position in the stack; 0 is the bottom. Defaults to the top. */
  index?: number;
  captionStyle?: CaptionStyle;
}

function defaultName(project: Project, kind: TrackKind, base: string): string {
  const count = project.tracks.filter((t) => t.kind === kind).length;
  return count === 0 ? base : `${base} ${count + 1}`;
}

export function addTrack(project: Project, args: AddTrackArgs, idFactory: IdFactory = defaultIdFactory): Project {
  const id = args.id ?? idFactory();
  assertNewId(project, id);
  const index = args.index ?? project.tracks.length;
  if (!Number.isInteger(index) || index < 0 || index > project.tracks.length) {
    throw new CommandError("INVALID_ARGUMENT", `Track index ${index} is out of range 0-${project.tracks.length}`);
  }
  const base = newTrack(args.kind, id);
  const track: Track = {
    ...base,
    name: args.name ?? defaultName(project, args.kind, base.name),
    ...(args.captionStyle ? { captionStyle: args.captionStyle } : {}),
  };
  const tracks = [...project.tracks.slice(0, index), track, ...project.tracks.slice(index)];
  return commit({ ...project, tracks });
}

export function removeTrack(project: Project, args: { trackId: string }): Project {
  const { track } = locateTrack(project, args.trackId);
  assertUnlocked(track);
  return commit({ ...project, tracks: project.tracks.filter((t) => t.id !== args.trackId) });
}

/** Moves a track to `toIndex` in the stack (0 = bottom). Locking does not prevent reordering. */
export function moveTrack(project: Project, args: { trackId: string; toIndex: number }): Project {
  const { track, index } = locateTrack(project, args.trackId);
  const last = project.tracks.length - 1;
  if (!Number.isInteger(args.toIndex) || args.toIndex < 0 || args.toIndex > last) {
    throw new CommandError("INVALID_ARGUMENT", `Track index ${args.toIndex} is out of range 0-${last}`);
  }
  const rest = project.tracks.filter((_, i) => i !== index);
  return commit({ ...project, tracks: [...rest.slice(0, args.toIndex), track, ...rest.slice(args.toIndex)] });
}

export interface TrackPatch {
  name?: string;
  muted?: boolean;
  hidden?: boolean;
  locked?: boolean;
  /** Merged into the existing caption style. Only valid on caption tracks. */
  captionStyle?: Partial<CaptionStyle>;
}

/** Updates track flags and style. Allowed on locked tracks so they can be unlocked. */
export function updateTrack(project: Project, args: { trackId: string; patch: TrackPatch }): Project {
  const { track, index } = locateTrack(project, args.trackId);
  const { captionStyle, ...flags } = args.patch;
  if (captionStyle && track.kind !== "caption") {
    throw new CommandError("INCOMPATIBLE", `Track "${track.id}" is a ${track.kind} track and has no caption style`);
  }
  const known = new Set(["name", "muted", "hidden", "locked"]);
  const unknown = Object.keys(flags).filter((k) => !known.has(k));
  if (unknown.length > 0) {
    throw new CommandError("INVALID_ARGUMENT", `Unknown track fields: ${unknown.join(", ")}`);
  }
  const defined = Object.fromEntries(Object.entries(flags).filter(([, v]) => v !== undefined));
  const next: Track = {
    ...track,
    ...defined,
    ...(captionStyle && track.captionStyle ? { captionStyle: { ...track.captionStyle, ...captionStyle } } : {}),
  };
  return commit(replaceTrack(project, index, next));
}
