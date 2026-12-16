/** Still images in the browser: a frame from a video, or an image saved in another format. */

import { ToolError, discardMessage } from "./errors";
import { outputFilename } from "./format";
import { loadMediabunny, type RunHooks, type ToolResult } from "./media";
import { IMAGE_MIME, IMAGE_QUALITY } from "./plan";
import { OPS, type ImageFormat, type SourceInfo, type ToolOptions } from "./ops";

function canvasToBlob(canvas: HTMLCanvasElement, format: ImageFormat): Promise<Blob> {
  const mime = IMAGE_MIME[format];
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new ToolError("The image is too large for this browser to save. Try a smaller image or Chrome on a computer."));
        // Safari silently falls back to PNG when it cannot write a format.
        if (blob.type !== mime) return reject(new ToolError(`This browser cannot save ${format.toUpperCase()} images. Choose another format, or use Chrome, Edge or Firefox.`));
        resolve(blob);
      },
      mime,
      format === "png" ? undefined : IMAGE_QUALITY,
    );
  });
}

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ToolError("This browser could not create an image canvas.");
  return { canvas, ctx };
}

/** Saves the frame shown at o.frameTime, at the video's full display size. */
export async function runFrame(file: Blob, o: ToolOptions, source: SourceInfo, hooks: RunHooks): Promise<ToolResult> {
  const mb = await loadMediabunny();
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new ToolError("This file has no video track.");
    if (!(await track.canDecode())) throw new ToolError(discardMessage("video", "undecodable_source_codec", await track.getCodec(), null));
    hooks.onProgress(0.2);
    const sink = new mb.CanvasSink(track);
    const frame = (await sink.getCanvas(o.frameTime)) ?? (await sink.getCanvas(await track.getFirstTimestamp()));
    if (!frame) throw new ToolError("No frame was found at that time.");
    hooks.onProgress(0.7);
    const { canvas, ctx } = canvasOf(frame.canvas.width, frame.canvas.height);
    ctx.drawImage(frame.canvas, 0, 0);
    const blob = await canvasToBlob(canvas, o.imageFormat);
    const stamp = `${o.frameTime.toFixed(1).replace(".", "_")}s`;
    return {
      blob,
      filename: outputFilename(source.name, `${OPS.frame.suffix}-${stamp}`, o.imageFormat),
      kind: "image",
      info: { width: canvas.width, height: canvas.height },
      warnings: [],
    };
  } finally {
    input.dispose();
  }
}

/** Reads an image's size; throws a ToolError when the browser cannot open it. */
export async function probeImage(file: File): Promise<SourceInfo> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ToolError("This browser cannot open this image. Use a PNG, JPG, WebP, GIF, BMP or AVIF file.");
  }
  const info = { width: bitmap.width, height: bitmap.height, codec: null, frameRate: null };
  bitmap.close();
  return { name: file.name, bytes: file.size, container: null, duration: 0, video: info, audio: null };
}

/** Redraws the image and saves it in the chosen format. JPG has no transparency, so it gets a white background. */
export async function runImage(file: Blob, o: ToolOptions, source: SourceInfo, hooks: RunHooks): Promise<ToolResult> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new ToolError("This browser cannot open this image.");
  });
  try {
    hooks.onProgress(0.3);
    const { canvas, ctx } = canvasOf(bitmap.width, bitmap.height);
    if (o.imageFormat === "jpg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap, 0, 0);
    const blob = await canvasToBlob(canvas, o.imageFormat);
    return { blob, filename: outputFilename(source.name, "", o.imageFormat), kind: "image", info: { width: canvas.width, height: canvas.height }, warnings: [] };
  } finally {
    bitmap.close();
  }
}
