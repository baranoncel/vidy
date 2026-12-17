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

export async function downloadToBuffer(url: string): Promise<{ buffer: Buffer; contentType: string }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download ${url}: ${res.status}`);
  const arrayBuffer = await res.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType: res.headers.get("content-type") || "application/octet-stream",
  };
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
    "model/gltf-binary": "glb",
    "application/octet-stream": "bin",
  };
  return map[ct.toLowerCase()] || "bin";
}
