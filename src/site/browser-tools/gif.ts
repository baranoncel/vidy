/**
 * Video to GIF in the browser: frames are decoded with Mediabunny at a fixed
 * rate, each frame gets its own 256-colour palette, and gifenc writes the file.
 */

import { ToolCanceledError, ToolError, discardMessage } from "./errors";
import { outputFilename } from "./format";
import { scaledToWidth } from "./geometry";
import { loadMediabunny, type RunHooks, type ToolResult } from "./media";
import type { SourceInfo, ToolOptions } from "./ops";

const GIF_COLORS = 256;

/** The timestamps to sample for a GIF, evenly spaced at fps, never past the end of the video. */
export function gifTimestamps(start: number, length: number, fps: number, duration: number): number[] {
  const end = Math.min(duration, start + length);
  const count = Math.max(1, Math.floor((end - start) * fps + 1e-6));
  return Array.from({ length: count }, (_, i) => start + i / fps);
}

function nextTask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export async function runGif(file: Blob, o: ToolOptions, source: SourceInfo, hooks: RunHooks): Promise<ToolResult> {
  if (!source.video) throw new ToolError("This file has no video track.");
  const [mb, gifenc] = await Promise.all([loadMediabunny(), import("gifenc")]);
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new ToolError("This file has no video track.");
    if (!(await track.canDecode())) throw new ToolError(discardMessage("video", "undecodable_source_codec", await track.getCodec(), null));

    const size = scaledToWidth(source.video, o.gifWidth);
    const sink = new mb.CanvasSink(track, { width: size.width, height: size.height, fit: "fill", poolSize: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new ToolError("This browser could not create an image canvas.");

    const times = gifTimestamps(o.gifStart, o.gifLength, o.gifFps, source.duration);
    const delay = Math.round(1000 / o.gifFps);
    const gif = gifenc.GIFEncoder();
    let done = 0;
    for await (const frame of sink.canvasesAtTimestamps(times)) {
      if (hooks.signal.aborted) throw new ToolCanceledError();
      // A missing frame (before the first timestamp) repeats the previous one.
      if (frame) ctx.drawImage(frame.canvas, 0, 0, size.width, size.height);
      const { data } = ctx.getImageData(0, 0, size.width, size.height);
      const palette = gifenc.quantize(data, GIF_COLORS);
      gif.writeFrame(gifenc.applyPalette(data, palette), size.width, size.height, { palette, delay, repeat: 0 });
      done += 1;
      hooks.onProgress(done / times.length);
      await nextTask();
    }
    gif.finish();
    const blob = new Blob([gif.bytes()], { type: "image/gif" });
    return {
      blob,
      filename: outputFilename(source.name, "", "gif"),
      kind: "image",
      info: { width: size.width, height: size.height, duration: (times.length * delay) / 1000 },
      warnings: [],
    };
  } finally {
    input.dispose();
  }
}
