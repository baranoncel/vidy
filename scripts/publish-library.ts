/**
 * Publishes the character and product library (src/content/elements.ts) as
 * JPEG files under library/ in R2, because not every fal endpoint reads WebP.
 * Only adds new keys; showcase/ files are never touched. Needs ffmpeg and the
 * R2_* variables. Usage: pnpm tsx scripts/publish-library.ts
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { LIBRARY, libraryKey } from "../src/content/elements";
import { showcaseItem, showcaseMedia } from "../src/content/showcase";

const env = (k: string): string => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing ${k}`);
  return v;
};
const bucket = env("R2_BUCKET_NAME");
const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${env("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: env("R2_ACCESS_KEY_ID"), secretAccessKey: env("R2_SECRET_ACCESS_KEY") },
});

async function exists(key: string): Promise<boolean> {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const dir = mkdtempSync(join(tmpdir(), "vidy-library-"));
  for (const e of LIBRARY) {
    const key = libraryKey(e.id);
    if (await exists(key)) {
      console.log("skip", key);
      continue;
    }
    const src = showcaseMedia(showcaseItem(e.id)).image!;
    const res = await fetch(src);
    if (!res.ok) throw new Error(`${src}: ${res.status}`);
    const webp = join(dir, `${e.id}.webp`);
    const jpg = join(dir, `${e.id}.jpg`);
    writeFileSync(webp, Buffer.from(await res.arrayBuffer()));
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", webp, "-q:v", "2", jpg]);
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: readFileSync(jpg), ContentType: "image/jpeg", CacheControl: "public, max-age=31536000, immutable" }));
    console.log("put", key);
  }
}

void main();
