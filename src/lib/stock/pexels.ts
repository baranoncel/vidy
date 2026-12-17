import "server-only";
import { existsInR2, putToR2, publicUrlFor } from "@/lib/r2";

/**
 * Stock video from Pexels (free to use, no attribution required by the
 * license; we credit Pexels and the creator anyway). Chosen clips are copied
 * to our CDN so playback and the in-browser export never depend on Pexels
 * serving the file with the right headers.
 */

export interface StockClip {
  id: number;
  src: string;
  width: number;
  height: number;
  durationMs: number;
  creator: string;
  pageUrl: string;
}

type Orientation = "portrait" | "landscape" | "square";

interface PexelsFile {
  quality: string | null;
  file_type: string;
  width: number | null;
  height: number | null;
  link: string;
}

interface PexelsVideo {
  id: number;
  width: number;
  height: number;
  duration: number;
  url: string;
  user?: { name?: string };
  video_files: PexelsFile[];
}

const API = "https://api.pexels.com/videos/search";
/** Largest file copied; HD clips this long stay well under it. */
const MAX_BYTES = 80 * 1024 * 1024;

export function stockConfigured(): boolean {
  return !!process.env.PEXELS_API_KEY;
}

/** The mp4 to use: the smallest one at least 720 on its short side, else the largest. */
export function pickFile(files: PexelsFile[]): PexelsFile | null {
  const mp4 = files.filter((f) => f.file_type === "video/mp4" && f.width && f.height);
  if (!mp4.length) return null;
  const short = (f: PexelsFile) => Math.min(f.width!, f.height!);
  const sharp = mp4.filter((f) => short(f) >= 720 && short(f) <= 1080).sort((a, b) => short(a) - short(b));
  return sharp[0] ?? mp4.sort((a, b) => short(b) - short(a))[0];
}

/** Searches Pexels for clips at least minSeconds long, best matches first, skipping ids already used. */
export async function searchStockVideos(query: string, orientation: Orientation, minSeconds: number, skip: ReadonlySet<number> = new Set()): Promise<PexelsVideo[]> {
  const key = process.env.PEXELS_API_KEY;
  if (!key) throw new Error("Stock footage is not configured.");
  const url = `${API}?${new URLSearchParams({ query, orientation, per_page: "20", size: "medium" })}`;
  const res = await fetch(url, { headers: { Authorization: key }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Stock search failed (${res.status}).`);
  const body = (await res.json()) as { videos?: PexelsVideo[] };
  const videos = (body.videos ?? []).filter((v) => !skip.has(v.id) && pickFile(v.video_files));
  const long = videos.filter((v) => v.duration >= minSeconds);
  return long.length ? long : videos.sort((a, b) => b.duration - a.duration);
}

/** Copies a Pexels clip to the CDN (once; the key is stable per clip and size) and describes it. */
export async function importStockVideo(video: PexelsVideo): Promise<StockClip> {
  const file = pickFile(video.video_files);
  if (!file) throw new Error("This stock clip has no usable file.");
  const key = `stock/pexels/${video.id}-${file.width}x${file.height}.mp4`;
  const src = publicUrlFor(key);
  if (!(await existsInR2(key))) {
    const res = await fetch(file.link, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`Stock download failed (${res.status}).`);
    const size = Number(res.headers.get("content-length") ?? 0);
    if (size > MAX_BYTES) throw new Error("This stock clip is too large.");
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength > MAX_BYTES) throw new Error("This stock clip is too large.");
    await putToR2(key, bytes, "video/mp4");
  }
  return {
    id: video.id,
    src,
    width: file.width!,
    height: file.height!,
    durationMs: Math.round(video.duration * 1000),
    creator: video.user?.name?.slice(0, 80) || "Pexels creator",
    pageUrl: video.url,
  };
}
