/** Entry points the BrowserTool component calls: probe the picked file, then run the op on it. */

import { NO_WEBCODECS, ToolError, missingWebCodecs, type WebCodecsApi } from "./errors";
import { runGif } from "./gif";
import { probeMedia, runMediaPlan, type RunHooks, type ToolResult } from "./media";
import { OPS, type OpId, type SourceInfo, type ToolOptions } from "./ops";
import { buildMediaPlan } from "./plan";
import { probeImage, runFrame, runImage } from "./still";

export type { RunHooks, ToolResult } from "./media";

/** The WebCodecs classes an op needs before it can start. */
export function requiredApis(op: OpId): WebCodecsApi[] {
  const spec = OPS[op];
  if (spec.engine === "image") return [];
  if (spec.engine === "gif" || spec.engine === "frame") return ["VideoDecoder"];
  if (op === "extract-audio" || op === "to-mp3" || op === "audio-convert") return ["AudioDecoder"];
  return ["VideoDecoder", "VideoEncoder"];
}

export function assertBrowserSupport(op: OpId): void {
  if (missingWebCodecs(globalThis, requiredApis(op))) throw new ToolError(NO_WEBCODECS);
}

export function probe(op: OpId, file: File): Promise<SourceInfo> {
  return OPS[op].engine === "image" ? probeImage(file) : probeMedia(file, file.name);
}

export function runOp(op: OpId, file: File, options: ToolOptions, source: SourceInfo, hooks: RunHooks): Promise<ToolResult> {
  assertBrowserSupport(op);
  switch (OPS[op].engine) {
    case "gif":
      return runGif(file, options, source, hooks);
    case "frame":
      return runFrame(file, options, source, hooks);
    case "image":
      return runImage(file, options, source, hooks);
    case "media":
      return runMediaPlan(file, buildMediaPlan(op, options, source), source, hooks).then((result) => withCompressionCheck(op, result, source));
  }
}

export const NOT_SMALLER =
  "This video was already compressed more than this setting, so the new file is not smaller. Keep the original, or try Smallest or a lower resolution.";

/** The compressor never pretends: a result that is not smaller says so. */
export function withCompressionCheck(op: OpId, result: ToolResult, source: SourceInfo): ToolResult {
  if (op !== "compress" || result.blob.size < source.bytes) return result;
  return { ...result, warnings: [...result.warnings, NOT_SMALLER] };
}
