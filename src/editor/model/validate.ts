/**
 * Cross-field invariants that a per-field schema cannot express. Typed
 * structurally so schema.ts can call it without a circular type reference.
 */

/** Float slack for `duration * speed` comparisons; not a rounding allowance. */
export const SOURCE_EPSILON_MS = 1e-6;

type AssetKindLike = "video" | "audio" | "image";
type TrackKindLike = "video" | "audio" | "text" | "caption" | "overlay";

interface WordLike {
  startMs: number;
  endMs: number;
}

interface ItemLike {
  type: "media" | "text" | "caption" | "shape";
  id: string;
  start: number;
  duration: number;
  assetId?: string;
  trimStart?: number;
  speed?: number;
  words?: readonly WordLike[];
}

interface AssetLike {
  id: string;
  kind: AssetKindLike;
  durationMs?: number;
}

interface TrackLike {
  id: string;
  kind: TrackKindLike;
  items: readonly ItemLike[];
  captionStyle?: unknown;
}

export interface ValidatableProject {
  assets: Readonly<Record<string, AssetLike>>;
  tracks: readonly TrackLike[];
}

export interface ValidationIssue {
  path: (string | number)[];
  message: string;
}

/**
 * Which item types (and, for media, which asset kinds) each track kind accepts.
 * Audio tracks accept video assets so a video's sound can live on its own track.
 */
export function itemTrackMismatch(
  trackKind: TrackKindLike,
  itemType: ItemLike["type"],
  assetKind: AssetKindLike | undefined,
): string | null {
  const ok = (() => {
    switch (trackKind) {
      case "video":
        return itemType === "media" && (assetKind === "video" || assetKind === "image");
      case "audio":
        return itemType === "media" && (assetKind === "audio" || assetKind === "video");
      case "text":
        return itemType === "text";
      case "caption":
        return itemType === "caption";
      case "overlay":
        return (
          itemType === "text" ||
          itemType === "shape" ||
          (itemType === "media" && (assetKind === "video" || assetKind === "image"))
        );
    }
  })();
  if (ok) return null;
  const what = itemType === "media" ? `a ${assetKind ?? "unknown"} media item` : `a ${itemType} item`;
  return `a ${trackKind} track cannot hold ${what}`;
}

function mediaIssues(item: ItemLike, asset: AssetLike | undefined): string | null {
  if (!asset) return `references unknown asset "${item.assetId}"`;
  if (asset.durationMs === undefined) return null;
  const sourceEnd = (item.trimStart ?? 0) + item.duration * (item.speed ?? 1);
  if (sourceEnd > asset.durationMs + SOURCE_EPSILON_MS) {
    return `uses source ms ${item.trimStart}-${sourceEnd} but asset "${asset.id}" is only ${asset.durationMs} ms long`;
  }
  return null;
}

function captionIssues(item: ItemLike): string | null {
  const end = item.start + item.duration;
  const bad = (item.words ?? []).find(
    (w) => w.startMs < item.start - SOURCE_EPSILON_MS || w.endMs > end + SOURCE_EPSILON_MS,
  );
  return bad ? `word "${(bad as { text?: string }).text ?? ""}" lies outside the caption item's time range` : null;
}

function trackIssues(
  track: TrackLike,
  t: number,
  assets: ValidatableProject["assets"],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (track.kind === "caption" && track.captionStyle === undefined) {
    issues.push({ path: ["tracks", t, "captionStyle"], message: "caption tracks require captionStyle" });
  }
  if (track.kind !== "caption" && track.captionStyle !== undefined) {
    issues.push({ path: ["tracks", t, "captionStyle"], message: "only caption tracks may have captionStyle" });
  }
  track.items.forEach((item, i) => {
    const path = ["tracks", t, "items", i];
    const asset = item.type === "media" ? assets[item.assetId ?? ""] : undefined;
    const mismatch = item.type === "media" && !asset ? null : itemTrackMismatch(track.kind, item.type, asset?.kind);
    if (mismatch) issues.push({ path, message: `item "${item.id}": ${mismatch}` });
    const extra = item.type === "media" ? mediaIssues(item, asset) : item.type === "caption" ? captionIssues(item) : null;
    if (extra) issues.push({ path, message: `item "${item.id}" ${extra}` });
  });
  const sorted = [...track.items].sort((a, b) => a.start - b.start);
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const cur = sorted[i];
    if (cur.start < prev.start + prev.duration) {
      issues.push({
        path: ["tracks", t, "items"],
        message: `item "${cur.id}" overlaps item "${prev.id}" on track "${track.id}"`,
      });
    }
  }
  return issues;
}

export function projectIssues(project: ValidatableProject): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const [key, asset] of Object.entries(project.assets)) {
    if (asset.id !== key) {
      issues.push({ path: ["assets", key, "id"], message: `asset id "${asset.id}" must equal its key "${key}"` });
    }
  }
  const trackIds = new Set<string>();
  const itemIds = new Set<string>();
  project.tracks.forEach((track, t) => {
    if (trackIds.has(track.id)) issues.push({ path: ["tracks", t, "id"], message: `duplicate track id "${track.id}"` });
    trackIds.add(track.id);
    track.items.forEach((item, i) => {
      if (itemIds.has(item.id)) {
        issues.push({ path: ["tracks", t, "items", i, "id"], message: `duplicate item id "${item.id}"` });
      }
      itemIds.add(item.id);
    });
    issues.push(...trackIssues(track, t, project.assets));
  });
  return issues;
}
