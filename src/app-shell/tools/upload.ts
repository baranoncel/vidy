"use client";

import type { MediaFrame } from "@/lib/tools/fal-tools";
import { MAX_UPLOAD_BYTES, uploadExtFor } from "@/lib/upload-types";

export interface UploadResult {
  url: string;
  key: string;
}

/** Upload a file straight to R2 with a presigned PUT, reporting progress from 0 to 1. */
export async function uploadFile(file: File, onProgress: (fraction: number) => void, signal?: AbortSignal): Promise<UploadResult> {
  const ext = uploadExtFor(file);
  if (!ext) throw new Error("Upload an image, video or audio file.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("Files can be up to 2 GB.");
  const presign = await fetch("/api/uploads/presign", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ext, size: file.size }),
    signal,
  });
  if (presign.status === 401) throw new Error("Your session ended. Sign in again.");
  if (!presign.ok) {
    const body = (await presign.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "Could not start the upload.");
  }
  const { uploadUrl, publicUrl, key, contentType } = (await presign.json()) as { uploadUrl: string; publicUrl: string; key: string; contentType: string };

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("content-type", contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status}).`)));
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection."));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
  onProgress(1);
  return { url: publicUrl, key };
}

/** Read a local media file's duration in seconds (for the price preview only; the server measures again). */
export interface LocalMediaInfo {
  seconds: number | null;
  frame: MediaFrame | null;
}

function imageFrame(file: File): Promise<MediaFrame | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const src = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(src);
      resolve(img.naturalWidth && img.naturalHeight ? { width: img.naturalWidth, height: img.naturalHeight, fps: null } : null);
    };
    img.onerror = () => {
      URL.revokeObjectURL(src);
      resolve(null);
    };
    img.src = src;
  });
}

/**
 * Duration, size and frame rate read in the browser, for the price preview
 * only. The server measures the uploaded file again before it charges.
 */
export async function localMediaInfo(file: File): Promise<LocalMediaInfo> {
  if (file.type.startsWith("image/")) return { seconds: null, frame: await imageFrame(file) };
  if (!file.type.startsWith("video/") && !file.type.startsWith("audio/")) return { seconds: null, frame: null };
  try {
    const { probeMedia } = await import("@/lib/media-probe");
    const info = await probeMedia(file);
    const frame = info.width && info.height ? { width: info.width, height: info.height, fps: info.fps } : null;
    return { seconds: info.durationSeconds, frame };
  } catch {
    return { seconds: null, frame: null };
  }
}
