import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { enforceLimit, jsonError, requireUser, withErrors } from "@/lib/api";
import { presignPut, publicUrlFor, userUploadKey } from "@/lib/r2";
import { isUploadExt, MAX_UPLOAD_BYTES, UPLOAD_TYPES } from "@/lib/upload-types";
import crypto from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = withErrors(async (req: NextRequest) => {
  const user = await requireUser(req);
  await enforceLimit(req, "upload", user.id);
  const body = (await req.json().catch(() => ({}))) as { ext?: unknown; size?: unknown };
  const ext = typeof body.ext === "string" ? body.ext.toLowerCase() : "";
  if (!isUploadExt(ext)) return jsonError(415, "Upload an image, video or audio file.", "unsupported_type");
  const size = typeof body.size === "number" ? body.size : NaN;
  if (!Number.isSafeInteger(size) || size <= 0) return jsonError(400, "The file size is missing.", "invalid_size");
  if (size > MAX_UPLOAD_BYTES) return jsonError(413, "Files can be up to 2 GB.", "too_large");
  const contentType = UPLOAD_TYPES[ext];
  const uploadId = crypto.randomUUID();
  const key = userUploadKey(user.id, uploadId, ext);
  const url = await presignPut(key, contentType, 3600, size);
  const publicUrl = publicUrlFor(key);
  return NextResponse.json({ uploadUrl: url, key, publicUrl, contentType });
});
