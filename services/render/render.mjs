// Cloud Run job entry: renders one editor project to an H.264 MP4.
//
// Env (Cloud Run sets RENDER_ID and RENDER_INPUT_KEY per execution through
// containerOverrides; the rest are on the job):
//   RENDER_ID              the EditorRender row id
//   RENDER_INPUT_KEY       R2 key of the input JSON the app wrote
//   APP_URL                the app's origin, for the signed callback
//   RENDER_CALLBACK_SECRET HMAC key shared with the app (32+ chars)
//   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME
// Local mode, for testing without R2 or the app:
//   RENDER_LOCAL_DIR       read input.json from and write output.mp4 to this folder;
//                          the callback is skipped when APP_URL is unset.
// Args `--id <renderId> --input <key>` override the two per-run env vars.
import { createHmac } from "node:crypto";
import { readFile, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { renderMedia, selectComposition } from "@remotion/renderer";

const COMPOSITION_ID = "vidy";
const SIGNATURE_HEADER = "x-vidy-signature";
/** Send progress at most every 10 points: the app writes a row per callback. */
const PROGRESS_STEP = 0.1;
/** Longest one frame may wait on a cold CDN fetch. */
const FRAME_TIMEOUT_MS = 120_000;
const CALLBACK_TIMEOUT_MS = 15_000;
const CALLBACK_ATTEMPTS = 3;

const argValue = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};

const env = process.env;
const renderId = argValue("id") ?? env.RENDER_ID;
const inputKey = argValue("input") ?? env.RENDER_INPUT_KEY;
const localDir = env.RENDER_LOCAL_DIR;
const serveUrl = env.RENDER_BUNDLE_DIR ?? path.join(import.meta.dirname, "bundle");

const log = (message, extra = {}) => process.stdout.write(`${JSON.stringify({ severity: "INFO", renderId, message, ...extra })}\n`);
const logError = (message, extra = {}) => process.stderr.write(`${JSON.stringify({ severity: "ERROR", renderId, message, ...extra })}\n`);

function r2Client() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME } = env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) throw new Error("R2 is not configured");
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  });
  return { client, bucket: R2_BUCKET_NAME };
}

async function readInput() {
  if (localDir) return JSON.parse(await readFile(path.join(localDir, "input.json"), "utf8"));
  if (!inputKey) throw new Error("RENDER_INPUT_KEY is not set");
  const { client, bucket } = r2Client();
  const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: inputKey }));
  const input = JSON.parse(await res.Body.transformToString("utf8"));
  // The bucket is served publicly behind the CDN: the project should not stay there once it has been read.
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: inputKey })).catch((err) => logError("input delete failed", { error: String(err) }));
  return input;
}

async function writeOutput(file, outputKey) {
  const { size } = await stat(file);
  if (localDir) {
    await writeFile(path.join(localDir, "output.mp4"), await readFile(file));
    return size;
  }
  const { client, bucket } = r2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: outputKey,
      Body: await readFile(file),
      ContentType: "video/mp4",
      ContentDisposition: 'attachment; filename="vidy-video.mp4"',
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return size;
}

/** Signed POST to the app; retried, and never fatal: the app marks stale renders failed. */
async function callback(report) {
  if (!env.APP_URL) {
    log("callback skipped (no APP_URL)", { report });
    return;
  }
  const secret = env.RENDER_CALLBACK_SECRET;
  if (!secret) throw new Error("RENDER_CALLBACK_SECRET is not set");
  const body = JSON.stringify({ ...report, renderId, ts: Date.now() });
  const signature = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
  const url = new URL("/api/editor/renders/callback", env.APP_URL);
  for (let attempt = 1; attempt <= CALLBACK_ATTEMPTS; attempt += 1) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", [SIGNATURE_HEADER]: signature },
        body,
        signal: AbortSignal.timeout(CALLBACK_TIMEOUT_MS),
      });
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
        if (!res.ok) logError("callback rejected", { status: res.status, report: report.status });
        return;
      }
      logError("callback failed", { status: res.status, attempt });
    } catch (err) {
      logError("callback error", { error: String(err), attempt });
    }
    await new Promise((r) => setTimeout(r, attempt * 2000));
  }
}

function progressReporter() {
  let sent = 0;
  let inFlight = Promise.resolve();
  return {
    onProgress: ({ progress }) => {
      if (progress - sent < PROGRESS_STEP || progress >= 1) return;
      sent = Math.floor(progress / PROGRESS_STEP) * PROGRESS_STEP;
      const value = Number(sent.toFixed(2));
      inFlight = inFlight.then(() => callback({ status: "rendering", progress: value }));
    },
    flush: () => inFlight,
  };
}

async function main() {
  if (!renderId) throw new Error("RENDER_ID is not set");
  const input = await readInput();
  if (input.renderId !== renderId) throw new Error("The input belongs to another render");
  const scale = Number(input.scale);
  if (!Number.isFinite(scale) || scale <= 0 || scale > 4) throw new Error("Invalid scale in input");
  const inputProps = { project: input.project, watermark: input.watermark === true };

  log("render started", { scale, watermark: inputProps.watermark });
  const composition = await selectComposition({ serveUrl, id: COMPOSITION_ID, inputProps, timeoutInMilliseconds: FRAME_TIMEOUT_MS });
  const outputLocation = path.join(os.tmpdir(), `${renderId}.mp4`);
  const progress = progressReporter();
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    inputProps,
    scale,
    outputLocation,
    concurrency: 1,
    timeoutInMilliseconds: FRAME_TIMEOUT_MS,
    chromiumOptions: { gl: "swangle" },
    onProgress: progress.onProgress,
  });
  await progress.flush();

  const bytes = await writeOutput(outputLocation, input.outputKey);
  log("render done", { bytes, width: Math.round(composition.width * scale), height: Math.round(composition.height * scale) });
  await callback({ status: "done", outputKey: input.outputKey, bytes });
}

try {
  await main();
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  logError("render failed", { error: message, stack: err instanceof Error ? err.stack : undefined });
  // The user sees this text: the details, which can hold file URLs, stay in the job's log.
  await callback({ status: "failed", error: "The render failed. Try again, or export in the browser." }).catch(() => {});
  process.exitCode = 1;
}
