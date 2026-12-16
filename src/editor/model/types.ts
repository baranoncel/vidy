import type { Caption } from "@remotion/captions";
import type { CaptionWord, Item, MediaItem, TextItem, CaptionItem, ShapeItem } from "./schema";

export type {
  Asset,
  AssetKind,
  CaptionItem,
  CaptionStyle,
  CaptionWord,
  Filters,
  Fps,
  Item,
  MediaItem,
  Project,
  ShapeItem,
  TextItem,
  TextStyle,
  Track,
  TrackKind,
  Transform,
} from "./schema";

export type ItemType = Item["type"];

/** The Item variant for a given `type` discriminant. */
export type ItemOf<T extends ItemType> = Extract<Item, { type: T }>;

export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** An item before it is inserted: `id` is optional and filled by the idFactory. */
export type ItemDraft = DistributiveOmit<Item, "id"> & { id?: string };

/** Shallow patch for updateItem; `id` and `type` cannot change. */
export type ItemPatch =
  | Partial<Omit<MediaItem, "id" | "type">>
  | Partial<Omit<TextItem, "id" | "type">>
  | Partial<Omit<CaptionItem, "id" | "type">>
  | Partial<Omit<ShapeItem, "id" | "type">>;

/** Half-open span [startMs, endMs) in either timeline or source milliseconds. */
export interface TimeRange {
  startMs: number;
  endMs: number;
}

export type IdFactory = () => string;

// Compile-time guarantee that schema captions stay interchangeable with @remotion/captions.
type AssertAssignable<A extends B, B> = A;
export type CaptionCompat = [AssertAssignable<CaptionWord, Caption>, AssertAssignable<Caption, CaptionWord>];
