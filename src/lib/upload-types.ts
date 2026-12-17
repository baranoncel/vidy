/**
 * The files users can upload, by extension. The server picks the content
 * type from this table and never trusts the client's, so nothing but media
 * (no HTML, no SVG) is ever served from the storage domain.
 */
export const UPLOAD_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
} as const satisfies Record<string, string>;

export type UploadExt = keyof typeof UPLOAD_TYPES;

/** Largest single upload: 2 GB. */
export const MAX_UPLOAD_BYTES = 2 * 1024 ** 3;

export function isUploadExt(ext: string): ext is UploadExt {
  return Object.prototype.hasOwnProperty.call(UPLOAD_TYPES, ext);
}

/** Extension for a file from its MIME type, then its name; null when we do not accept it. */
export function uploadExtFor(file: { name: string; type: string }): UploadExt | null {
  const byType = (Object.keys(UPLOAD_TYPES) as UploadExt[]).find((ext) => UPLOAD_TYPES[ext] === file.type);
  if (byType) return byType;
  if (file.type === "audio/x-wav") return "wav";
  if (file.type === "audio/x-m4a") return "m4a";
  if (file.type === "audio/webm") return "webm";
  const fromName = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";
  return isUploadExt(fromName) ? fromName : null;
}

/** The largest upload a plan allows: its maxUploadMb (MiB), never above MAX_UPLOAD_BYTES. */
export function uploadLimitBytes(maxUploadMb: number): number {
  return Math.min(Math.max(0, maxUploadMb) * 1024 ** 2, MAX_UPLOAD_BYTES);
}

/** "500 MB", "2 GB": the limit as the upload error states it. */
export function formatUploadLimit(bytes: number): string {
  return bytes >= 1024 ** 3 ? `${+(bytes / 1024 ** 3).toFixed(1)} GB` : `${Math.round(bytes / 1024 ** 2)} MB`;
}
