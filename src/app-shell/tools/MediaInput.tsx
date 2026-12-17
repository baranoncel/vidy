"use client";

import { FileAudio, FileVideo, ImageIcon, Upload, X } from "lucide-react";
import { useId, useRef } from "react";
import { cn } from "@/lib/utils";
import type { MediaKind } from "@/lib/tools/fal-tools";
import { Progress } from "@/ui/feedback";
import { DROP_ZONE_ACTIVE, useDropZone, useWindowFileDrag } from "@/ui/file-drop";
import type { MediaFrame } from "@/lib/tools/fal-tools";
import { extractAudio, NoAudioError } from "./extract-audio";
import { useAuthGate } from "@/auth/AuthGate";
import { localMediaInfo, uploadFile } from "./upload";

export interface MediaItem {
  id: string;
  name: string;
  kind: MediaKind;
  previewUrl: string;
  progress: number;
  /** preparing: the sound is being taken out of a video; uploading: the file is on its way. */
  stage: "preparing" | "uploading";
  url: string | null;
  seconds: number | null;
  frame: MediaFrame | null;
  error: string | null;
}

const ACCEPT: Record<MediaKind, string> = {
  image: "image/png,image/jpeg,image/webp",
  video: "video/mp4,video/quicktime,video/webm",
  audio: "audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,audio/aac,audio/ogg",
};
const LABEL: Record<MediaKind, string> = { image: "PNG, JPG or WebP", video: "MP4, MOV or WebM", audio: "MP3, WAV or M4A" };
const MAX_BYTES = 2 * 1024 * 1024 * 1024;

function kindOf(file: File): MediaKind | null {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  return null;
}

interface MediaInputProps {
  label: string;
  accept: MediaKind[];
  max: number;
  items: MediaItem[];
  onChange: (update: (items: MediaItem[]) => MediaItem[]) => void;
  error?: string;
  disabled?: boolean;
  /** Turn a picked video into an audio file before upload, for audio-only models. */
  extractAudio?: boolean;
}

/** Upload the file, first taking the sound out of a video when the model reads audio only. */
async function prepareAndUpload(file: File, kind: MediaKind, extract: boolean, patch: (p: Partial<MediaItem>) => void): Promise<string> {
  let toUpload = file;
  if (extract && kind === "video") {
    patch({ stage: "preparing", progress: 0 });
    try {
      toUpload = await extractAudio(file, file.name, (progress) => patch({ progress }));
    } catch (err) {
      throw err instanceof NoAudioError ? err : new Error("We could not read the sound in this video. Try an MP4 or MOV file.");
    }
    patch({ stage: "uploading", progress: 0, kind: "audio" });
    // The server bills the extracted audio, so the preview measures that file.
    void localMediaInfo(toUpload).then((info) => patch(info));
  }
  const { url } = await uploadFile(toUpload, (progress) => patch({ progress }));
  return url;
}

export function MediaInput({ label, accept, max, items, onChange, error, disabled, extractAudio: extract = false }: MediaInputProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const { requireAuth } = useAuthGate();

  const add = async (picked: FileList | File[]) => {
    // Copy first: the input is cleared after a pick, which empties a live FileList.
    const files = Array.from(picked);
    if (!(await requireAuth("Create a free account to upload your files. It comes with 500 computational credits."))) return;
    const room = max - items.length;
    for (const file of Array.from(files).slice(0, Math.max(0, room))) {
      const kind = kindOf(file);
      const id = crypto.randomUUID();
      const base: MediaItem = { id, name: file.name, kind: kind ?? "image", previewUrl: URL.createObjectURL(file), progress: 0, stage: "uploading", url: null, seconds: null, frame: null, error: null };
      if (!kind || !accept.includes(kind)) {
        onChange((list) => [...list, { ...base, error: `Use ${accept.map((k) => LABEL[k]).join(", or ")}.` }]);
        continue;
      }
      if (file.size > MAX_BYTES) {
        onChange((list) => [...list, { ...base, error: "Files can be up to 2 GB." }]);
        continue;
      }
      onChange((list) => [...list, base]);
      const patch = (p: Partial<MediaItem>) => onChange((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it)));
      if (!(extract && kind === "video")) void localMediaInfo(file).then((info) => patch(info));
      prepareAndUpload(file, kind, extract, patch)
        .then((url) => patch({ url, progress: 1 }))
        .catch((err: unknown) => patch({ error: err instanceof Error ? err.message : "Upload failed." }));
    }
  };

  const full = items.length >= max;
  const zone = useDropZone((files) => void add(files), disabled || full);
  // Files dragged anywhere on the page: every free zone lights up to show where they can go.
  const pageDrag = useWindowFileDrag() && !disabled && !full;
  const noun = accept.length === 1 ? (accept[0] === "image" ? "an image" : accept[0] === "video" ? "a video" : "an audio file") : "a file";

  const remove = (id: string) =>
    onChange((list) => {
      const it = list.find((x) => x.id === id);
      if (it) URL.revokeObjectURL(it.previewUrl);
      return list.filter((x) => x.id !== id);
    });

  const Icon = accept[0] === "video" ? FileVideo : accept[0] === "audio" ? FileAudio : ImageIcon;

  return (
    <div className="grid gap-2">
      <label htmlFor={inputId} className="text-[13px] font-medium text-ink-2">
        {label}
      </label>
      {items.map((it) => (
        <div key={it.id} className="flex items-center gap-3 rounded-panel border border-line bg-surface p-2.5">
          <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-[9px] bg-surface-3 text-ink-3">
            {it.kind === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob preview
              <img src={it.previewUrl} alt="" className="size-full object-cover" />
            ) : it.kind === "video" ? (
              <video src={it.previewUrl} muted className="size-full object-cover" />
            ) : (
              <FileAudio className="size-5" />
            )}
          </div>
          <div className="grid min-w-0 flex-1 gap-1.5">
            <p className="truncate text-sm font-medium">{it.name}</p>
            {it.error ? (
              <p className="text-[13px] text-danger">{it.error}</p>
            ) : it.url ? (
              <p className="text-[13px] text-ink-3">
                Uploaded{it.seconds ? `, ${Math.round(it.seconds)} s` : ""}
              </p>
            ) : (
              <div className="grid gap-1">
                <Progress value={it.progress} label={it.stage === "preparing" ? `Taking the sound out of ${it.name}` : `Uploading ${it.name}`} />
                {it.stage === "preparing" ? <p className="text-[12px] text-ink-3">Taking the sound out of the video</p> : null}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => remove(it.id)}
            disabled={disabled}
            className="grid size-8 place-items-center rounded-[8px] text-ink-3 hover:bg-surface-2 hover:text-ink"
            aria-label={`Remove ${it.name}`}
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
      {items.length < max ? (
        <div
          {...zone.handlers}
          className={cn(
            "relative grid place-items-center gap-2 rounded-panel border-2 border-dashed px-4 py-7 text-center transition-[border-color,background-color,transform] duration-200",
            zone.over ? "scale-[1.015] border-signal bg-signal/[0.12]" : pageDrag ? DROP_ZONE_ACTIVE : "border-line-strong bg-surface-2/60 hover:border-ink-3",
            error && !zone.over && !pageDrag && "border-danger",
          )}
        >
          <span
            className={cn(
              "grid size-10 place-items-center rounded-[11px] shadow-1 transition-[background-color,color,transform] duration-200",
              zone.over ? "-translate-y-1 bg-signal text-signal-ink" : pageDrag ? "bg-signal/20 text-signal-text" : "bg-surface text-ink-2",
            )}
          >
            {zone.over ? <Upload className="size-5" aria-hidden="true" /> : <Icon className="size-5" aria-hidden="true" />}
          </span>
          {zone.over || pageDrag ? (
            <span className="text-sm font-semibold" aria-live="polite">
              {zone.over ? "Release to add" : `Drop ${noun} here`}
            </span>
          ) : (
            <span className="text-sm">
              <span className="font-medium">Drop {noun}</span> <span className="text-ink-3">or</span>{" "}
              <button type="button" onClick={() => inputRef.current?.click()} disabled={disabled} className="inline-flex items-center gap-1 font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                <Upload className="size-3.5" aria-hidden="true" /> browse
              </button>
            </span>
          )}
          <span className="text-[13px] text-ink-3">
            {accept.map((k) => LABEL[k]).join(", ")}
            {max > 1 ? `, up to ${max - items.length} more` : ""}
          </span>
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            className="sr-only"
            accept={accept.map((k) => ACCEPT[k]).join(",")}
            multiple={max > 1}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            onChange={(e) => {
              if (e.target.files) void add(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
