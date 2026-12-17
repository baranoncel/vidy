"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { ImagePlus, Library as LibraryIcon, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { DROP_ZONE_ACTIVE, useDropZone, useWindowFileDrag } from "@/ui/file-drop";
import { useAuthGate } from "@/auth/AuthGate";
import type { ElementKind } from "@/content/elements";
import { cn } from "@/lib/utils";
import { localMediaInfo, uploadFile } from "../tools/upload";
import type { Library, Pic, SlotKind } from "./types";

const IMAGE_TYPES = "image/png,image/jpeg,image/webp";

/** Starts an upload and reports progress through patch; returns the new picture. */
export function startUpload(file: File, patch: (p: Partial<Pic>) => void): Pic {
  const pic: Pic = { id: crypto.randomUUID(), previewUrl: URL.createObjectURL(file), url: null, progress: 0, error: null, frame: null };
  if (!file.type.startsWith("image/")) return { ...pic, error: "Use a PNG, JPG or WebP image." };
  void localMediaInfo(file).then((info) => patch({ frame: info.frame }));
  uploadFile(file, (progress) => patch({ progress }))
    .then(({ url }) => patch({ url, progress: 1 }))
    .catch((err: unknown) => patch({ error: err instanceof Error ? err.message : "Upload failed." }));
  return pic;
}

export function libraryPic(p: Library[number]): Pic {
  return { id: crypto.randomUUID(), previewUrl: p.thumb, url: p.url, progress: 1, error: null, frame: { width: p.width, height: p.height, fps: null }, libraryId: p.id };
}

interface LibraryPickerProps {
  library: Library;
  initialTab: ElementKind;
  onPick: (p: Library[number]) => void;
  disabled?: boolean;
  /** The trigger's look: a small text button or a full tile. */
  children: React.ReactNode;
  triggerClassName?: string;
  triggerLabel: string;
}

/** Ready-made characters and products, our own generated pictures. */
export function LibraryPicker({ library, initialTab, onPick, disabled, children, triggerClassName, triggerLabel }: LibraryPickerProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<ElementKind>(initialTab);
  const shown = library.filter((p) => p.kind === tab);
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={(o) => (setOpen(o), o && setTab(initialTab))}>
      <PopoverPrimitive.Trigger type="button" disabled={disabled} aria-label={triggerLabel} className={triggerClassName}>
        {children}
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 grid w-[min(25rem,calc(100vw-1.5rem))] gap-3 rounded-feature border border-line bg-surface p-3 shadow-3 data-[state=open]:animate-in data-[state=open]:fade-in-0"
        >
          <div className="flex items-center justify-between gap-2">
            <div role="tablist" aria-label="Library" className="flex gap-1 rounded-control bg-surface-2 p-1">
              {(["character", "product"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={cn("h-8 rounded-[8px] px-3 text-[13px] font-medium transition-colors", tab === k ? "bg-surface text-ink shadow-1" : "text-ink-3 hover:text-ink")}
                >
                  {k === "character" ? "Characters" : "Products"}
                </button>
              ))}
            </div>
            <span className="text-[12px] text-ink-3">{shown.length} ready to use</span>
          </div>
          <div role="tabpanel" className="grid max-h-[22rem] grid-cols-4 gap-2 overflow-y-auto pr-1">
            {shown.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onPick(p);
                  setOpen(false);
                }}
                className="group grid gap-1 rounded-[10px] text-left focus-visible:outline-2 focus-visible:outline-signal"
              >
                <span className="relative block aspect-[3/4] overflow-hidden rounded-[10px] bg-surface-3 ring-1 ring-line transition group-hover:ring-2 group-hover:ring-signal">
                  {/* eslint-disable-next-line @next/next/no-img-element -- CDN thumbnail */}
                  <img src={p.thumb} alt={p.label} loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-105" />
                </span>
                <span className="truncate text-[11.5px] font-medium text-ink-2">@{p.name}</span>
              </button>
            ))}
          </div>
          <p className="text-[12px] leading-snug text-ink-3">AI-generated people and products made by Vidy. Use them freely, or upload your own.</p>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

interface PictureSlotProps {
  label: string;
  kind: SlotKind;
  pic: Pic | null;
  library: Library;
  onUpload: (file: File) => void;
  onLibrary: (p: Library[number]) => void;
  onRemove: () => void;
  disabled?: boolean;
  error?: boolean;
  /** Shown under the picture: an editable @name or a fixed caption. */
  footer?: React.ReactNode;
  /** Tailwind aspect class for the tile. */
  aspect?: string;
}

/** One picture: empty with upload and library buttons, or filled with a remove button. */
export function PictureSlot({ label, kind, pic, library, onUpload, onLibrary, onRemove, disabled, error, footer, aspect = "aspect-[4/5]" }: PictureSlotProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const { requireAuth } = useAuthGate();
  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!(await requireAuth("Create a free account to upload your files. It comes with 500 computational credits."))) return;
    onUpload(file);
  };
  const zone = useDropZone((files) => void pick(files[0]), disabled || !!pic);
  const pageDrag = useWindowFileDrag() && !disabled && !pic;

  return (
    <div className="grid content-start gap-1.5">
      <div
        {...zone.handlers}
        className={cn(
          "group relative overflow-hidden rounded-panel border transition-[border-color,background-color,transform] duration-200",
          aspect,
          pic ? "border-line bg-surface-3" : "border-dashed border-line-strong bg-surface-2/60 hover:border-ink-3",
          pageDrag && !zone.over && DROP_ZONE_ACTIVE,
          zone.over && "scale-[1.02] border-2 border-signal bg-signal/[0.12]",
          error && !pic && !pageDrag && "border-danger",
        )}
      >
        {pic ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview or CDN thumbnail */}
            <img src={pic.previewUrl} alt={label} className={cn("size-full object-cover", pic.error && "opacity-40")} />
            {!pic.url && !pic.error ? (
              <span className="absolute inset-x-2 bottom-2 h-1 overflow-hidden rounded-full bg-black/40">
                <span className="block h-full bg-signal transition-[width]" style={{ width: `${Math.round(pic.progress * 100)}%` }} />
              </span>
            ) : null}
            {pic.error ? <span className="absolute inset-x-2 bottom-2 rounded-[8px] bg-danger px-2 py-1 text-[11px] text-white">{pic.error}</span> : null}
            <button
              type="button"
              onClick={onRemove}
              disabled={disabled}
              aria-label={`Remove ${label}`}
              className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-black/60 text-white opacity-90 backdrop-blur transition hover:bg-black/80"
            >
              <X className="size-3.5" />
            </button>
          </>
        ) : pageDrag ? (
          <div className="pointer-events-none grid size-full content-center justify-items-center gap-2 p-2 text-center" aria-live="polite">
            <span className={cn("grid size-9 place-items-center rounded-full transition-[background-color,transform] duration-200", zone.over ? "-translate-y-1 bg-signal text-signal-ink" : "bg-signal/20 text-signal-text")}>
              <Upload className="size-4" aria-hidden="true" />
            </span>
            <span className="text-[12.5px] font-semibold leading-tight">{zone.over ? "Release to add" : "Drop image here"}</span>
            <span className="text-[11.5px] leading-tight text-ink-3">{label}</span>
          </div>
        ) : (
          <div className="grid size-full content-center justify-items-center gap-2 p-2 text-center">
            <ImagePlus className="size-5 text-ink-3" aria-hidden="true" />
            <span className="text-[12.5px] font-medium leading-tight text-ink-2">{label}</span>
            <div className="flex flex-wrap justify-center gap-1">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={disabled}
                className="inline-flex h-7 items-center gap-1 rounded-[8px] bg-surface px-2 text-[12px] font-medium text-ink shadow-1 hover:bg-surface-2"
              >
                <Upload className="size-3" aria-hidden="true" /> Upload
              </button>
              {library.length ? (
                <LibraryPicker
                  library={library}
                  initialTab={kind === "product" ? "product" : "character"}
                  onPick={onLibrary}
                  disabled={disabled}
                  triggerLabel={`Choose ${label} from the library`}
                  triggerClassName="inline-flex h-7 items-center gap-1 rounded-[8px] bg-surface px-2 text-[12px] font-medium text-ink shadow-1 hover:bg-surface-2"
                >
                  <LibraryIcon className="size-3" aria-hidden="true" /> Library
                </LibraryPicker>
              ) : null}
            </div>
            <input ref={fileRef} type="file" accept={IMAGE_TYPES} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => (void pick(e.target.files?.[0]), (e.target.value = ""))} />
          </div>
        )}
      </div>
      {footer}
    </div>
  );
}
