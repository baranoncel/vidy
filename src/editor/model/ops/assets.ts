import { CommandError } from "../errors";
import { defaultIdFactory } from "../factory";
import { AssetSchema, formatIssues, type Asset, type Fps, type Project } from "../schema";
import type { IdFactory } from "../types";
import { assertNewId, assertUnlocked, commit, requireAsset, stripUndefined } from "./internal";

export type AssetDraft = Omit<Asset, "id"> & { id?: string };

function validateAsset(asset: unknown): Asset {
  const result = AssetSchema.safeParse(asset);
  if (!result.success) {
    throw new CommandError("INVALID_ARGUMENT", `Invalid asset: ${formatIssues(result.error).join("; ")}`);
  }
  return asset as Asset;
}

export function addAsset(project: Project, args: { asset: AssetDraft }, idFactory: IdFactory = defaultIdFactory): Project {
  const asset = validateAsset({ ...args.asset, id: args.asset.id ?? idFactory() });
  assertNewId(project, asset.id);
  return commit({ ...project, assets: { ...project.assets, [asset.id]: asset } });
}

/**
 * Patches asset metadata (name, transcript, durationMs, ...). `id` and `kind`
 * are fixed; shrinking durationMs fails if a clip would run past the new end.
 */
export function updateAsset(
  project: Project,
  args: { assetId: string; patch: Partial<Omit<Asset, "id" | "kind">> },
): Project {
  const current = requireAsset(project, args.assetId);
  const patch = args.patch as Partial<Asset>;
  if ((patch.id !== undefined && patch.id !== current.id) || (patch.kind !== undefined && patch.kind !== current.kind)) {
    throw new CommandError("INVALID_ARGUMENT", "An asset's id and kind cannot be changed");
  }
  const asset = validateAsset(stripUndefined({ ...current, ...args.patch }));
  return commit({ ...project, assets: { ...project.assets, [asset.id]: asset } });
}

/** Removes the asset and every clip that uses it. Fails if such a clip sits on a locked track. */
export function removeAsset(project: Project, args: { assetId: string }): Project {
  requireAsset(project, args.assetId);
  const usesAsset = (item: Project["tracks"][number]["items"][number]) =>
    item.type === "media" && item.assetId === args.assetId;
  for (const track of project.tracks) {
    if (track.items.some(usesAsset)) assertUnlocked(track);
  }
  const assets = Object.fromEntries(Object.entries(project.assets).filter(([id]) => id !== args.assetId));
  const tracks = project.tracks.map((track) =>
    track.items.some(usesAsset) ? { ...track, items: track.items.filter((i) => !usesAsset(i)) } : track,
  );
  return commit({ ...project, assets, tracks });
}

export interface CanvasSettings {
  width?: number;
  height?: number;
  fps?: Fps;
  backgroundColor?: string;
  durationMode?: Project["durationMode"];
}

/** Changes canvas size, frame rate, background or duration mode. Items are in ms, so they keep their timing. */
export function setCanvas(project: Project, args: CanvasSettings): Project {
  return commit(stripUndefined({ ...project, ...args }));
}
