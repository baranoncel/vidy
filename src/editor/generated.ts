import { updateAsset, updateItem, type Project } from "@/editor/model";

export interface GeneratedMediaInfo {
  durationMs?: number;
  width?: number;
  height?: number;
}

/**
 * Swaps a finished generation into the project: the real file, its real length
 * and size, and every clip of it fitted to that length (a voiceover runs as long
 * as it is, a visual never past its file). Clips are shortened before the asset
 * is, because a clip longer than its file is not a valid project.
 */
export function applyGeneratedMedia(project: Project, assetId: string, src: string, info: GeneratedMediaInfo): Project {
  const asset = project.assets[assetId];
  if (!asset) return project;
  const real = info.durationMs;
  const clips = () => project.tracks.flatMap((t) => t.items).filter((i) => i.type === "media" && i.assetId === assetId);

  let next = project;
  if (real) {
    for (const item of clips()) {
      if (item.duration > real) next = updateItem(next, { itemId: item.id, patch: { duration: real } });
    }
  }
  next = updateAsset(next, {
    assetId,
    patch: {
      src,
      generationJobId: undefined,
      ...(real ? { durationMs: real } : {}),
      ...(info.width && info.height ? { width: info.width, height: info.height } : {}),
    },
  });
  if (real && asset.kind === "audio") {
    for (const item of next.tracks.flatMap((t) => t.items)) {
      if (item.type !== "media" || item.assetId !== assetId || item.duration >= real) continue;
      try {
        next = updateItem(next, { itemId: item.id, patch: { duration: real } });
      } catch {
        // Something sits right after it on the track: keep the clip as long as it was.
      }
    }
  }
  return next;
}
