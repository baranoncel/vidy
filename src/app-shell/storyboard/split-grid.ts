/**
 * Cuts a 3 by 3 storyboard sheet into its nine panels. The model draws thin
 * white gutters, but never at exactly a third, so each cut looks for the
 * gutter near its third and falls back to the exact third when there is none.
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A line counts as gutter when this share of its pixels is near white. */
const GUTTER_SHARE = 0.9;
/** How far from the exact third a gutter is looked for, as a share of the side. */
const SEARCH = 0.07;
const WHITE = 232;

type Band = [start: number, end: number];

/** The gutter band closest to `target` within the search window, or an empty band at the target. */
function bandNear(profile: readonly number[], target: number): Band {
  const reach = Math.round(profile.length * SEARCH);
  const from = Math.max(0, target - reach);
  const to = Math.min(profile.length - 1, target + reach);
  let best: Band | null = null;
  let bestDistance = Infinity;
  for (let i = from; i <= to; i++) {
    if (profile[i] < GUTTER_SHARE) continue;
    let j = i;
    while (j + 1 <= to && profile[j + 1] >= GUTTER_SHARE) j++;
    const distance = Math.abs((i + j) / 2 - target);
    if (distance < bestDistance) {
      best = [i, j];
      bestDistance = distance;
    }
    i = j;
  }
  return best ?? [target, target - 1];
}

/** Skips a white frame around the whole sheet, if the model drew one. */
function edges(profile: readonly number[]): Band {
  let start = 0;
  let end = profile.length - 1;
  const limit = Math.round(profile.length * SEARCH);
  while (start < limit && profile[start] >= GUTTER_SHARE) start++;
  while (end > profile.length - 1 - limit && profile[end] >= GUTTER_SHARE) end--;
  return [start, end];
}

/** The three [start, end) spans along one side, between the sheet's edges and its two gutters. */
export function spans(profile: readonly number[]): [number, number][] {
  const size = profile.length;
  const [first, last] = edges(profile);
  const g1 = bandNear(profile, Math.round(size / 3));
  const g2 = bandNear(profile, Math.round((size * 2) / 3));
  return [
    [first, g1[0]],
    [g1[1] + 1, g2[0]],
    [g2[1] + 1, last + 1],
  ];
}

/** Nine panel rectangles in reading order, from the white-share profile of every column and row. */
export function panelRects(columns: readonly number[], rows: readonly number[]): Rect[] {
  const xs = spans(columns);
  const ys = spans(rows);
  return ys.flatMap(([y0, y1]) => xs.map(([x0, x1]) => ({ x: x0, y: y0, width: Math.max(1, x1 - x0), height: Math.max(1, y1 - y0) })));
}

/** Share of near-white pixels in every column and every row of an RGBA buffer. */
export function whiteProfiles(data: Uint8ClampedArray, width: number, height: number): { columns: number[]; rows: number[] } {
  const columns = new Array<number>(width).fill(0);
  const rows = new Array<number>(height).fill(0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i] >= WHITE && data[i + 1] >= WHITE && data[i + 2] >= WHITE) {
        columns[x]++;
        rows[y]++;
      }
    }
  }
  return { columns: columns.map((c) => c / height), rows: rows.map((r) => r / width) };
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The storyboard image could not be loaded."));
    img.src = url;
  });
}

export interface Panel {
  rect: Rect;
  /** An object URL of the panel as a JPEG; revoke it when done. */
  url: string;
  blob: Blob;
}

/** Loads the sheet and cuts it into nine JPEG panels. */
export async function splitGrid(sheetUrl: string): Promise<Panel[]> {
  const img = await loadImage(sheetUrl);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser cannot cut the storyboard into frames.");
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { columns, rows } = whiteProfiles(data, canvas.width, canvas.height);
  const rects = panelRects(columns, rows);
  return Promise.all(
    rects.map(async (rect) => {
      const out = document.createElement("canvas");
      out.width = rect.width;
      out.height = rect.height;
      out.getContext("2d")!.drawImage(canvas, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
      const blob = await new Promise<Blob>((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error("A frame could not be saved."))), "image/jpeg", 0.92));
      return { rect, blob, url: URL.createObjectURL(blob) };
    }),
  );
}
