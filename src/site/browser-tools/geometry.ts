/** Frame-size math for crop, resize and rotate. Pure, no DOM. */

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Size {
  left: number;
  top: number;
}

/** Video encoders need even dimensions. Rounds down to the nearest even number, never below 2. */
export function even(n: number): number {
  return Math.max(2, Math.floor(n / 2) * 2);
}

export const ASPECTS = {
  "16:9": 16 / 9,
  "9:16": 9 / 16,
  "1:1": 1,
  "4:5": 4 / 5,
} as const;
export type Aspect = keyof typeof ASPECTS;

/** The largest centered rectangle of the given aspect ratio inside a frame. */
export function centerCrop(source: Size, aspect: Aspect): Rect {
  const target = ASPECTS[aspect];
  const sourceRatio = source.width / source.height;
  const width = even(sourceRatio > target ? source.height * target : source.width);
  const height = even(sourceRatio > target ? source.height : source.width / target);
  return {
    left: Math.floor((source.width - width) / 2),
    top: Math.floor((source.height - height) / 2),
    width: Math.min(width, even(source.width)),
    height: Math.min(height, even(source.height)),
  };
}

/** Scales down so the shorter side is at most maxShortSide, keeping the aspect ratio. Never scales up. */
export function fitShortSide(source: Size, maxShortSide: number): Size {
  const short = Math.min(source.width, source.height);
  if (maxShortSide <= 0 || short <= maxShortSide) return { width: even(source.width), height: even(source.height) };
  const scale = maxShortSide / short;
  return { width: even(Math.round(source.width * scale)), height: even(Math.round(source.height * scale)) };
}

/** Frame size after a clockwise rotation. */
export function rotatedSize(source: Size, degrees: 0 | 90 | 180 | 270): Size {
  return degrees === 90 || degrees === 270 ? { width: source.height, height: source.width } : { ...source };
}

/** Width/height of a GIF of the given width, keeping the aspect ratio and never upscaling. */
export function scaledToWidth(source: Size, width: number): Size {
  const w = Math.min(width, source.width);
  return { width: even(w), height: even(Math.round((source.height * w) / source.width)) };
}
