import "server-only";
import { submitPreparedJob, type SubmitJobResult } from "../jobs";
import { probeImage } from "../image-probe";
import { probeMedia } from "../media-probe";
import { isLibraryUrl } from "@/content/elements";
import { getFalTool, getToolModel, mediaFields, validateValues, type MediaFrame, type MediaKind, type Measured } from "./fal-tools";

/** Longest input any AI tool accepts, so one upload can't run up a huge bill. */
export const MAX_TOOL_MEDIA_SECONDS = 30 * 60;

export class ToolInputError extends Error {
  constructor(public fieldErrors: Record<string, string>) {
    super(Object.values(fieldErrors)[0] ?? "Invalid input");
    this.name = "ToolInputError";
  }
}

/** Media inputs must be the user's own files in our bucket (uploads or earlier outputs). */
export function isOwnedMediaUrl(url: string, userId: string): boolean {
  const base = process.env.R2_PUBLIC_URL?.replace(/\/$/, "");
  if (!base) return false;
  const prefix = `${base}/users/${userId}/`;
  if (!url.startsWith(prefix)) return false;
  const rest = url.slice(prefix.length);
  return !rest.includes("..") && !rest.includes("?") && !rest.includes("#");
}

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif)$/i;

interface MeasuredFile {
  kind: MediaKind;
  seconds: number;
  frame: MediaFrame | null;
}

async function measure(url: string, accept: MediaKind[], field: string): Promise<MeasuredFile> {
  if (accept.includes("image") && IMAGE_EXT.test(url)) {
    try {
      const { width, height } = await probeImage(url);
      return { kind: "image", seconds: 0, frame: { width, height, fps: null } };
    } catch {
      throw new ToolInputError({ [field]: "We could not read this image. Try a PNG, JPG or WebP file." });
    }
  }
  let info;
  try {
    info = await probeMedia(url);
  } catch {
    throw new ToolInputError({ [field]: "We could not read this file. Try an MP4, MOV, WebM, MP3, WAV or M4A file." });
  }
  const kind: MediaKind = info.hasVideo ? "video" : "audio";
  if (!accept.includes(kind)) {
    throw new ToolInputError({ [field]: `This needs ${accept.join(" or ")}, but the file is ${kind}.` });
  }
  if (info.durationSeconds > MAX_TOOL_MEDIA_SECONDS) {
    throw new ToolInputError({ [field]: `Files can be up to ${MAX_TOOL_MEDIA_SECONDS / 60} minutes long.` });
  }
  const frame = info.width && info.height ? { width: info.width, height: info.height, fps: info.fps } : null;
  return { kind, seconds: info.durationSeconds, frame };
}

export async function submitToolJob(opts: {
  userId: string;
  toolId: string;
  modelSlug?: string | null;
  values: Record<string, unknown>;
}): Promise<SubmitJobResult> {
  const tool = getFalTool(opts.toolId);
  if (!tool) throw new ToolInputError({ tool: "Unknown tool." });
  const model = getToolModel(tool, opts.modelSlug);
  if (opts.modelSlug && model.slug !== opts.modelSlug) throw new ToolInputError({ model: "Unknown model for this tool." });

  const { values, errors } = validateValues(model, opts.values);
  if (Object.keys(errors).length) throw new ToolInputError(errors);

  const measured: Measured = { mediaSeconds: {}, mediaKinds: {}, mediaFrames: {} };
  for (const f of mediaFields(model)) {
    const v = values[f.name];
    const urls = Array.isArray(v) ? v : typeof v === "string" ? [v] : [];
    if (urls.some((u) => !isOwnedMediaUrl(u, opts.userId) && !(f.accept.includes("image") && isLibraryUrl(u)))) {
      throw new ToolInputError({ [f.name]: "Upload the file again." });
    }
    const results = await Promise.all(urls.map((u) => measure(u, f.accept, f.name)));
    if (results.length) {
      measured.mediaKinds[f.name] = results[0].kind;
      measured.mediaSeconds[f.name] = results.reduce((sum, r) => sum + r.seconds, 0);
      if (results[0].frame) measured.mediaFrames![f.name] = results[0].frame;
    }
  }

  const limits = model.check?.(values, measured) ?? {};
  if (Object.keys(limits).length) throw new ToolInputError(limits);

  return submitPreparedJob({
    userId: opts.userId,
    feature: `tool:${tool.id}`,
    modelSlug: model.slug,
    input: { toolId: tool.id, values, measured },
    falInput: model.build(values, measured),
    estimate: model.estimate(values, measured),
  });
}
