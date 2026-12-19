import "server-only";
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const accountId = process.env.R2_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const bucket = process.env.R2_BUCKET_NAME;
const publicUrl = process.env.R2_PUBLIC_URL;

const configured = !!(accountId && accessKeyId && secretAccessKey && bucket);

const client = configured
  ? new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: accessKeyId!, secretAccessKey: secretAccessKey! },
      // Without this the SDK adds a CRC32 of an empty body to presigned URLs.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    })
  : null;

function assertConfigured() {
  if (!client || !bucket) {
    throw new Error("R2 is not configured. Set R2_* env vars.");
  }
}

export async function putToR2(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string,
  cacheControl = "public, max-age=31536000",
): Promise<void> {
  assertConfigured();
  await client!.send(
    new PutObjectCommand({
      Bucket: bucket!,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: cacheControl,
    }),
  );
}

/**
 * Presigned PUT. The signature covers the content type, and the size when
 * contentLength is given, so the URL can't store HTML or a bigger file.
 */
export async function presignPut(key: string, contentType: string, expiresIn = 3600, contentLength?: number): Promise<string> {
  assertConfigured();
  const command = new PutObjectCommand({ Bucket: bucket!, Key: key, ContentType: contentType, ContentLength: contentLength });
  return getSignedUrl(client!, command, { expiresIn, signableHeaders: new Set(["content-type"]) });
}

export async function presignGet(key: string, expiresIn = 3600): Promise<string> {
  assertConfigured();
  const command = new GetObjectCommand({ Bucket: bucket!, Key: key });
  return getSignedUrl(client!, command, { expiresIn });
}

/**
 * Whether an object is already stored. Asks the bucket, never the public CDN URL:
 * a CDN miss is cached as a 404 and would hide the object once it is uploaded.
 */
export async function existsInR2(key: string): Promise<boolean> {
  assertConfigured();
  try {
    await client!.send(new HeadObjectCommand({ Bucket: bucket!, Key: key }));
    return true;
  } catch (err: unknown) {
    const status = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
    if (status === 404) return false;
    throw err;
  }
}

export function publicUrlFor(key: string): string {
  if (!publicUrl) throw new Error("R2_PUBLIC_URL not set");
  return `${publicUrl.replace(/\/$/, "")}/${key.replace(/^\//, "")}`;
}

/**
 * Largest generated file copied into R2. Results are buffered in the
 * function's memory, so this stays well under it; a bigger file keeps its fal
 * CDN url instead (see completeJobFromFal). Model outputs are far smaller.
 */
export const MAX_DOWNLOAD_BYTES = 512 * 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 120_000;

export class DownloadTooLargeError extends Error {
  constructor(readonly limit: number) {
    super(`Download is larger than ${limit} bytes`);
    this.name = "DownloadTooLargeError";
  }
}

/**
 * Fetch a file into memory, refusing it past maxBytes: up front when the
 * server states a Content-Length, and while streaming when it does not (or lies).
 */
export async function downloadToBuffer(
  url: string,
  opts: { maxBytes?: number; timeoutMs?: number; fetcher?: typeof fetch } = {},
): Promise<{ buffer: Buffer; contentType: string }> {
  const maxBytes = opts.maxBytes ?? MAX_DOWNLOAD_BYTES;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? DOWNLOAD_TIMEOUT_MS);
  try {
    const res = await (opts.fetcher ?? fetch)(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Failed to download ${url}: ${res.status}`);
    const declared = Number(res.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > maxBytes) {
      controller.abort();
      throw new DownloadTooLargeError(maxBytes);
    }
    const chunks: Uint8Array[] = [];
    let total = 0;
    if (res.body) {
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          controller.abort();
          throw new DownloadTooLargeError(maxBytes);
        }
        chunks.push(value);
      }
    }
    return {
      buffer: Buffer.concat(chunks, total),
      contentType: res.headers.get("content-type") || "application/octet-stream",
    };
  } finally {
    clearTimeout(timer);
  }
}

const USER_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

/**
 * Deletes every file stored for one user (uploads, results, agent steps),
 * all of which live under users/<id>/. The id is checked first, so a bad
 * value can never widen the prefix to other users' files.
 */
export async function deleteUserFiles(userId: string): Promise<number> {
  if (!USER_ID_RE.test(userId)) throw new Error("Refusing to delete files for an invalid user id");
  assertConfigured();
  const prefix = `users/${userId}/`;
  let deleted = 0;
  let token: string | undefined;
  do {
    const page = await client!.send(new ListObjectsV2Command({ Bucket: bucket!, Prefix: prefix, ContinuationToken: token, MaxKeys: 1000 }));
    const keys = (page.Contents ?? []).flatMap((o) => (o.Key?.startsWith(prefix) ? [{ Key: o.Key }] : []));
    if (keys.length) {
      const result = await client!.send(new DeleteObjectsCommand({ Bucket: bucket!, Delete: { Objects: keys, Quiet: true } }));
      // Quiet mode lists only the failures; any failure means files are still online.
      const failed = result.Errors?.length ?? 0;
      if (failed) throw new Error(`Could not delete ${failed} of ${keys.length} files under ${prefix}`);
      deleted += keys.length;
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return deleted;
}

export function jobOutputKey(userId: string, jobId: string, ext: string): string {
  return `users/${userId}/jobs/${jobId}/output.${ext}`;
}

export function userUploadKey(userId: string, uploadId: string, ext: string): string {
  return `users/${userId}/uploads/${uploadId}.${ext}`;
}

export function agentOutputKey(userId: string, agentRunId: string, stepIndex: number, ext: string): string {
  return `users/${userId}/agents/${agentRunId}/step-${stepIndex}.${ext}`;
}

export function inferExtFromContentType(ct: string): string {
  const map: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
    "audio/aac": "aac",
    "audio/ogg": "ogg",
    "audio/flac": "flac",
    "video/quicktime": "mov",
    "model/gltf-binary": "glb",
    "application/octet-stream": "bin",
  };
  // "audio/mp4; codecs=mp4a.40.2" names the same type as "audio/mp4".
  return map[ct.split(";")[0].trim().toLowerCase()] || "bin";
}
