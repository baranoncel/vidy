import type {
  CaptionItem,
  CaptionStyle,
  Filters,
  Fps,
  MediaItem,
  Project,
  ShapeItem,
  TextItem,
  TextStyle,
  Track,
  TrackKind,
  Transform,
} from "./schema";
import type { DistributiveOmit, IdFactory } from "./types";

export const defaultIdFactory: IdFactory = () => globalThis.crypto.randomUUID();

export const ASPECT_PRESETS = {
  "16:9": { width: 1920, height: 1080 },
  "9:16": { width: 1080, height: 1920 },
  "1:1": { width: 1080, height: 1080 },
  "4:5": { width: 1080, height: 1350 },
  "21:9": { width: 2560, height: 1080 },
} as const;

export type AspectPreset = keyof typeof ASPECT_PRESETS;

export const DEFAULT_TRANSFORM: Transform = {
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  crop: { top: 0, right: 0, bottom: 0, left: 0 },
};

export const DEFAULT_FILTERS: Filters = { brightness: 1, contrast: 1, saturation: 1, blur: 0, hue: 0 };

export const DEFAULT_TEXT_STYLE: TextStyle = {
  fontFamily: "Inter, sans-serif",
  fontSize: 72,
  fontWeight: 700,
  color: "#ffffff",
  align: "center",
  lineHeight: 1.2,
  letterSpacing: 0,
};

export const DEFAULT_CAPTION_STYLE: CaptionStyle = {
  preset: "clean",
  fontFamily: "Inter, sans-serif",
  fontSize: 64,
  color: "#ffffff",
  highlightColor: "#ffd400",
  position: "bottom",
  maxWordsPerLine: 4,
};

export interface CreateProjectOptions {
  id?: string;
  name?: string;
  aspect?: AspectPreset;
  width?: number;
  height?: number;
  fps?: Fps;
  backgroundColor?: string;
  idFactory?: IdFactory;
}

/** A valid project with no assets and no tracks. Explicit width/height win over `aspect`. */
export function createEmptyProject(opts: CreateProjectOptions = {}): Project {
  const preset = ASPECT_PRESETS[opts.aspect ?? "16:9"];
  return {
    schemaVersion: 1,
    id: opts.id ?? (opts.idFactory ?? defaultIdFactory)(),
    name: opts.name ?? "Untitled project",
    width: opts.width ?? preset.width,
    height: opts.height ?? preset.height,
    fps: opts.fps ?? 30,
    backgroundColor: opts.backgroundColor ?? "#000000",
    durationMode: "auto",
    assets: {},
    tracks: [],
  };
}

const TRACK_LABELS: Record<TrackKind, string> = {
  video: "Video",
  audio: "Audio",
  text: "Text",
  caption: "Captions",
  overlay: "Overlay",
};

export function newTrack(kind: TrackKind, id: string, name?: string): Track {
  return {
    id,
    kind,
    name: name ?? TRACK_LABELS[kind],
    muted: false,
    hidden: false,
    locked: false,
    items: [],
    ...(kind === "caption" ? { captionStyle: DEFAULT_CAPTION_STYLE } : {}),
  };
}

type Draft<T> = DistributiveOmit<T, "id"> & { id?: string };

export function newMediaItem(
  input: { assetId: string; duration: number } & Partial<Omit<MediaItem, "type" | "assetId" | "duration">>,
): Draft<MediaItem> {
  return {
    type: "media",
    start: 0,
    trimStart: 0,
    speed: 1,
    volume: 1,
    fadeInMs: 0,
    fadeOutMs: 0,
    muted: false,
    transform: DEFAULT_TRANSFORM,
    opacity: 1,
    filters: DEFAULT_FILTERS,
    fit: "contain",
    ...input,
  };
}

export function newTextItem(
  input: { text: string; duration: number } & Partial<Omit<TextItem, "type" | "text" | "duration">>,
): Draft<TextItem> {
  return {
    type: "text",
    start: 0,
    style: DEFAULT_TEXT_STYLE,
    transform: DEFAULT_TRANSFORM,
    opacity: 1,
    ...input,
  };
}

export function newShapeItem(
  input: { duration: number } & Partial<Omit<ShapeItem, "type" | "duration">>,
): Draft<ShapeItem> {
  return {
    type: "shape",
    start: 0,
    shape: "rect",
    width: 0.3,
    height: 0.2,
    fill: "#ffffff",
    radius: 0,
    transform: DEFAULT_TRANSFORM,
    opacity: 1,
    ...input,
  };
}

export function newCaptionItem(
  input: { duration: number } & Partial<Omit<CaptionItem, "type" | "duration">>,
): Draft<CaptionItem> {
  return { type: "caption", start: 0, words: [], ...input };
}
