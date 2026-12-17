/**
 * Publishes real generations as web-ready showcase media on the CDN.
 *
 *   tsx scripts/publish-showcase.ts <items.json> [--apply]
 *
 * items.json: [{ "id": "kling4-neon-street", "source": "https://cdn.vidy.ai/users/.../output.mp4" }, ...]
 *
 * For a video it writes, under showcase/<id>/:
 *   video.mp4    H.264, at most 1280 px wide, AAC audio, faststart (for players)
 *   preview.mp4  silent 640 px loop, small enough to autoplay in grids
 *   poster.jpg   the first second, for posters and og:image
 * For an image: image.webp (at most 1600 px) and thumb.webp (640 px).
 * Prints the width, height, duration and URLs to paste into src/content/showcase.ts.
 * With --out=<file> the results are also written there as JSON.
 * Needs ffmpeg, ffprobe and cwebp on PATH and the R2_* variables.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

interface Item {
  id: string;
  source: string;
}

const [file, ...flags] = process.argv.slice(2);
const apply = flags.includes("--apply");
/** --out=<file> also writes the results as JSON, for scripts/build-template-catalog.ts. */
const outFile = flags.find((f) => f.startsWith("--out="))?.slice(6);
if (!file) throw new Error("usage: publish-showcase.ts <items.json> [--apply]");

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is not set`);
  return v;
};
const bucket = env("R2_BUCKET_NAME");
const publicUrl = env("R2_PUBLIC_URL").replace(/\/$/, "");
const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${env("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: env("R2_ACCESS_KEY_ID"), secretAccessKey: env("R2_SECRET_ACCESS_KEY") },
  requestChecksumCalculation: "WHEN_REQUIRED",
});

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ffmpeg = (...args: string[]) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args]);
function probe(f: string) {
  const out = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", f]).toString());
  const v = out.streams.find((s: { codec_type: string }) => s.codec_type === "video");
  return {
    width: Number(v.width),
    height: Number(v.height),
    seconds: out.format?.duration ? Math.round(Number(out.format.duration) * 10) / 10 : null,
    hasAudio: out.streams.some((s: { codec_type: string }) => s.codec_type === "audio"),
  };
}

/** Peak volume in dB, or null with no audio stream; above -60 dB counts as audible. */
function maxVolume(f: string): number | null {
  const run = spawnSync("ffmpeg", ["-hide_banner", "-i", f, "-af", "volumedetect", "-vn", "-f", "null", "-"], { encoding: "utf8" });
  const m = `${run.stderr ?? ""}`.match(/max_volume: (-?[\d.]+) dB/);
  return m ? Number(m[1]) : null;
}

async function put(key: string, local: string, contentType: string) {
  if (!apply) return console.log(`  would upload ${key} (${readFileSync(local).length.toLocaleString()} bytes)`);
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: readFileSync(local), ContentType: contentType, CacheControl: "public, max-age=31536000, immutable" }));
  console.log(`  uploaded ${key}`);
}

async function main() {
  const items: Item[] = JSON.parse(readFileSync(file, "utf8"));
  const work = mkdtempSync(path.join(tmpdir(), "showcase-"));
  const results: unknown[] = [];
  const record = (r: unknown) => {
    results.push(r);
    if (outFile) writeFileSync(outFile, JSON.stringify(results, null, 2));
  };
  for (const item of items) {
    if (!ID.test(item.id)) throw new Error(`bad id ${item.id}`);
    if (!item.source.startsWith(`${publicUrl}/`)) throw new Error(`${item.id}: source must be on ${publicUrl}`);
    const res = await fetch(item.source);
    if (!res.ok) throw new Error(`${item.id}: ${res.status} fetching source`);
    const ext = path.extname(new URL(item.source).pathname) || ".bin";
    const src = path.join(work, `${item.id}${ext}`);
    writeFileSync(src, Buffer.from(await res.arrayBuffer()));
    const base = `showcase/${item.id}`;
    console.log(item.id);

    if (/\.(mp4|mov|webm)$/i.test(ext)) {
      const info = probe(src);
      const video = path.join(work, `${item.id}-video.mp4`);
      const preview = path.join(work, `${item.id}-preview.mp4`);
      const poster = path.join(work, `${item.id}-poster.jpg`);
      const scale = "scale='min(1280,iw)':-2";
      ffmpeg("-i", src, "-vf", scale, "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "23", "-pix_fmt", "yuv420p", ...(info.hasAudio ? ["-c:a", "aac", "-b:a", "128k"] : ["-an"]), "-movflags", "+faststart", video);
      ffmpeg("-i", src, "-vf", "scale='min(640,iw)':-2", "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart", preview);
      ffmpeg("-ss", "1", "-i", src, "-frames:v", "1", "-vf", scale, "-q:v", "3", poster);
      await put(`${base}/video.mp4`, video, "video/mp4");
      await put(`${base}/preview.mp4`, preview, "video/mp4");
      await put(`${base}/poster.jpg`, poster, "image/jpeg");
      const peak = info.hasAudio ? maxVolume(video) : null;
      record({ id: item.id, kind: "video", ...probe(video), sound: peak !== null && peak > -60, video: `${publicUrl}/${base}/video.mp4`, preview: `${publicUrl}/${base}/preview.mp4`, poster: `${publicUrl}/${base}/poster.jpg` });
    } else {
      const image = path.join(work, `${item.id}-image.webp`);
      const thumb = path.join(work, `${item.id}-thumb.webp`);
      const srcWidth = probe(src).width;
    const webp = (maxWidth: number, quality: number, out: string) =>
      execFileSync("cwebp", ["-quiet", "-q", String(quality), "-metadata", "none", ...(srcWidth > maxWidth ? ["-resize", String(maxWidth), "0"] : []), src, "-o", out]); // keeps alpha
    webp(1600, 86, image);
    webp(640, 80, thumb);
    await put(`${base}/image.webp`, image, "image/webp");
      await put(`${base}/thumb.webp`, thumb, "image/webp");
      const { width, height } = probe(image);
      record({ id: item.id, kind: "image", width, height, image: `${publicUrl}/${base}/image.webp`, thumb: `${publicUrl}/${base}/thumb.webp` });
    }
  }
  console.log(JSON.stringify(results, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
