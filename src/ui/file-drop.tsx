"use client";

import { FileAudio, FileImage, FileVideo, Upload } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent as ReactDragEvent } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");

/**
 * True while files from the computer are dragged anywhere over the window, so
 * every drop zone on the page can light up and show where files can go.
 * With `onDrop`, a drop anywhere on the page (outside a zone that handles it
 * itself) is handed over instead of the browser opening the file.
 */
export function useWindowFileDrag(onDrop?: (files: File[]) => void): boolean {
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const dropRef = useRef(onDrop);
  useEffect(() => {
    dropRef.current = onDrop;
  }, [onDrop]);

  useEffect(() => {
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current += 1;
      setDragging(true);
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    };
    const over = (e: DragEvent) => {
      // Without this the browser would open a file dropped outside a zone.
      if (hasFiles(e)) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      depth.current = 0;
      setDragging(false);
      if (!hasFiles(e)) return;
      e.preventDefault();
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (files.length && dropRef.current && !(e as DragEvent & { vidyHandled?: boolean }).vidyHandled) dropRef.current(files);
    };
    const end = () => {
      depth.current = 0;
      setDragging(false);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    window.addEventListener("dragend", end);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
      window.removeEventListener("dragend", end);
    };
  }, []);

  return dragging;
}

/** Call from a drop zone's own onDrop so a page-wide handler does not add the same files again. */
export function markDropHandled(e: { nativeEvent: Event }) {
  (e.nativeEvent as Event & { vidyHandled?: boolean }).vidyHandled = true;
}

interface DropZone {
  /** Files are over this zone right now. */
  over: boolean;
  handlers: {
    onDragEnter: (e: ReactDragEvent) => void;
    onDragOver: (e: ReactDragEvent) => void;
    onDragLeave: (e: ReactDragEvent) => void;
    onDrop: (e: ReactDragEvent) => void;
  };
}

/**
 * One drop target: `over` stays true while the pointer moves across the
 * zone's children (a counter, not the flickering dragleave of each child),
 * and a drop here is marked handled so a page-wide handler skips it.
 */
export function useDropZone(onFiles: (files: File[]) => void, disabled = false): DropZone {
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const files = (e: ReactDragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
  return {
    over: over && !disabled,
    handlers: {
      onDragEnter: (e) => {
        if (!files(e)) return;
        depth.current += 1;
        setOver(true);
      },
      onDragOver: (e) => {
        if (!files(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = disabled ? "none" : "copy";
      },
      onDragLeave: (e) => {
        if (!files(e)) return;
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setOver(false);
      },
      onDrop: (e) => {
        if (!files(e)) return;
        e.preventDefault();
        markDropHandled(e);
        depth.current = 0;
        setOver(false);
        if (!disabled) onFiles(Array.from(e.dataTransfer.files));
      },
    },
  };
}

type Kind = "video" | "audio" | "image";

const KIND_ICON = { video: FileVideo, audio: FileAudio, image: FileImage } as const;
const KIND_LABEL = { video: "Video", audio: "Audio", image: "Images" } as const;

interface DropOverlayProps {
  show: boolean;
  title: string;
  /** Accepted formats and limits, in plain words. */
  hint: string;
  kinds: Kind[];
}

/**
 * The full-window drop target: appears while files are dragged over the page
 * and says exactly what will happen and what is accepted. It does not catch
 * events itself; the page-wide handler from useWindowFileDrag takes the drop.
 */
export function DropOverlay({ show, title, hint, kinds }: DropOverlayProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    // Portals need the document, which exists only after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);
  if (!mounted) return null;
  return createPortal(
    <div
      aria-hidden={!show}
      className={cn(
        "pointer-events-none fixed inset-0 z-[90] grid place-items-center bg-paper/70 p-4 backdrop-blur-md transition-opacity duration-200",
        show ? "opacity-100" : "opacity-0",
      )}
    >
      <div className={cn("drop-frame relative grid size-full place-items-center rounded-[28px] transition-transform duration-300", show ? "scale-100" : "scale-[0.98]")}>
        <svg className="absolute inset-[1.5px] h-[calc(100%-3px)] w-[calc(100%-3px)] overflow-visible" aria-hidden="true">
          <rect width="100%" height="100%" rx="26" className="drop-dash fill-signal/[0.04] stroke-signal" strokeWidth="2.5" strokeDasharray="14 10" />
        </svg>
        <div className="relative grid max-w-md justify-items-center gap-5 text-center">
          <div className="relative flex items-end gap-3">
            {kinds.map((k, i) => {
              const Icon = KIND_ICON[k];
              return (
                <span
                  key={k}
                  className="drop-float grid size-16 place-items-center rounded-[18px] border border-line-strong bg-surface text-ink-2 shadow-3"
                  style={{ animationDelay: `${i * 140}ms`, rotate: `${(i - (kinds.length - 1) / 2) * 8}deg` }}
                >
                  <Icon className="size-7" />
                </span>
              );
            })}
            <span className="absolute -bottom-4 left-1/2 grid size-10 -translate-x-1/2 place-items-center rounded-full bg-signal text-signal-ink shadow-[0_10px_30px_-6px_var(--signal)]">
              <Upload className="size-5" />
            </span>
          </div>
          <p className="display mt-4 text-[clamp(1.8rem,1.2rem+2vw,2.8rem)] leading-none">{title}</p>
          <div className="flex flex-wrap justify-center gap-1.5">
            {kinds.map((k) => (
              <span key={k} className="rounded-full border border-line bg-surface px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-ink-2">
                {KIND_LABEL[k]}
              </span>
            ))}
          </div>
          <p className="text-sm text-ink-3">{hint}</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Classes for a drop zone while a file is dragged over the window: it pulses so it is clear where to drop. */
export const DROP_ZONE_ACTIVE = "drop-zone-active border-signal bg-signal/[0.06] text-ink";
