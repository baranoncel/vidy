"use client";

import { Upload } from "lucide-react";
import { useId, useState, type DragEvent } from "react";
import { cn } from "@/lib/utils";
import type { InputKind } from "./ops";

const ACCEPT: Record<InputKind, string> = {
  video: "video/*,.mp4,.m4v,.mov,.webm,.mkv",
  media: "video/*,audio/*,.mp4,.m4v,.mov,.webm,.mkv,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac",
  image: "image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif,.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif",
};

const COPY: Record<InputKind, { title: string; formats: string }> = {
  video: { title: "Drop a video here", formats: "MP4, MOV, WebM or MKV" },
  media: { title: "Drop an audio or video file", formats: "MP3, WAV, M4A, OGG, FLAC, MP4, MOV, WebM" },
  image: { title: "Drop an image here", formats: "PNG, JPG, WebP, GIF, BMP or AVIF" },
};

interface DropZoneProps {
  input: InputKind;
  maxLabel: string;
  onFile: (file: File) => void;
  compact?: boolean;
}

/** Viewfinder-style drop target. The real file input stays in the tab order, so keyboard and screen readers get a native control. */
export function DropZone({ input, maxLabel, onFile, compact = false }: DropZoneProps) {
  const id = useId();
  const [over, setOver] = useState(false);
  const copy = COPY[input];

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFile(file);
  }

  if (compact) {
    return (
      <div className="relative">
        <input
          id={id}
          type="file"
          accept={ACCEPT[input]}
          className="peer sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onFile(file);
          }}
        />
        <label
          htmlFor={id}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] border border-line-strong px-3 text-[13px] font-medium text-ink-2 transition-colors hover:border-ink-3 hover:text-ink peer-focus-visible:shadow-[0_0_0_3px_var(--signal)]"
        >
          Replace file
        </label>
      </div>
    );
  }

  return (
    <div
      className="relative"
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      <input
        id={id}
        type="file"
        accept={ACCEPT[input]}
        className="peer sr-only"
        aria-describedby={`${id}-hint`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
      <label
        htmlFor={id}
        className={cn(
          "group relative grid min-h-[17rem] cursor-pointer place-items-center overflow-hidden rounded-panel border border-dashed px-6 py-10 text-center",
          "transition-[background-color,border-color] duration-200 peer-focus-visible:border-signal peer-focus-visible:shadow-[0_0_0_4px_oklch(94.2%_0.21_117/0.35)]",
          over ? "border-signal bg-signal/[0.07]" : "border-line-strong bg-paper/60 hover:border-ink-3 hover:bg-surface-2/60",
        )}
      >
        <Corners active={over} />
        <span className="grid justify-items-center gap-4">
          <span
            className={cn(
              "grid size-14 place-items-center rounded-full bg-signal text-signal-ink shadow-[0_0_0_8px_oklch(94.2%_0.21_117/0.12)] transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover:-translate-y-1",
              over && "-translate-y-1 scale-105",
            )}
          >
            <Upload className="size-6" aria-hidden="true" />
          </span>
          <span className="grid gap-1.5">
            <span className="text-xl font-semibold tracking-tight text-ink">{copy.title}</span>
            <span className="text-[15px] text-ink-2">
              or <span className="font-medium text-signal-text underline decoration-signal-text/40 underline-offset-4">choose a file</span> from this device
            </span>
          </span>
          <span id={`${id}-hint`} className="tabular text-[12px] uppercase tracking-[0.06em] text-ink-3">
            {copy.formats} &middot; up to {maxLabel}
          </span>
        </span>
      </label>
    </div>
  );
}

/** Four viewfinder corners that tighten when a file is dragged over. */
function Corners({ active }: { active: boolean }) {
  const base = "pointer-events-none absolute size-6 border-signal transition-transform duration-300 ease-[var(--ease-out-expo)]";
  const inset = active ? "scale-110" : "scale-100 group-hover:scale-110";
  return (
    <span aria-hidden="true">
      <span className={cn(base, inset, "left-3 top-3 origin-top-left rounded-tl-[6px] border-l-2 border-t-2")} />
      <span className={cn(base, inset, "right-3 top-3 origin-top-right rounded-tr-[6px] border-r-2 border-t-2")} />
      <span className={cn(base, inset, "bottom-3 left-3 origin-bottom-left rounded-bl-[6px] border-b-2 border-l-2")} />
      <span className={cn(base, inset, "bottom-3 right-3 origin-bottom-right rounded-br-[6px] border-b-2 border-r-2")} />
    </span>
  );
}
