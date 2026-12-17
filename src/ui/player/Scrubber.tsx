"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/utils";
import { formatTime } from "./useMediaState";

interface ScrubberProps {
  current: number;
  duration: number;
  buffered: number;
  onSeek: (seconds: number) => void;
  label: string;
  /** "light" for the bar over a video, "surface" for the audio player on a page surface. */
  tone?: "light" | "surface";
  className?: string;
}

const KEY_STEP = 5;

/** The seek bar: buffered and played track, a thumb that grows on hover, drag to seek, arrows to step. */
export function Scrubber({ current, duration, buffered, onSeek, label, tone = "light", className }: ScrubberProps) {
  const track = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const shown = drag ?? current;
  const pct = (v: number) => (duration ? `${Math.min(100, (v / duration) * 100)}%` : "0%");

  const at = (e: PointerEvent) => {
    const box = track.current?.getBoundingClientRect();
    if (!box || !duration) return 0;
    return Math.min(Math.max((e.clientX - box.left) / box.width, 0), 1) * duration;
  };

  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? KEY_STEP : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -KEY_STEP : 0;
    if (e.key === "Home") onSeek(0);
    else if (e.key === "End") onSeek(duration);
    else if (step) onSeek(current + step);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      ref={track}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(shown)}
      aria-valuetext={`${formatTime(shown)} of ${formatTime(duration)}`}
      onKeyDown={onKey}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag(at(e));
      }}
      onPointerMove={(e) => {
        if (drag !== null) setDrag(at(e));
      }}
      onPointerUp={(e) => {
        if (drag === null) return;
        onSeek(at(e));
        setDrag(null);
      }}
      onPointerCancel={() => setDrag(null)}
      className={cn("group/scrub relative flex h-5 cursor-pointer touch-none items-center outline-none", className)}
    >
      <div className={cn("relative h-1 w-full overflow-hidden rounded-full transition-[height] duration-150 group-hover/scrub:h-1.5 group-focus-visible/scrub:h-1.5", tone === "light" ? "bg-white/20" : "bg-ink/12")}>
        <div className={cn("absolute inset-y-0 left-0", tone === "light" ? "bg-white/35" : "bg-ink/20")} style={{ width: pct(buffered) }} />
        <div className="absolute inset-y-0 left-0 bg-signal" style={{ width: pct(shown) }} />
      </div>
      <div
        className="pointer-events-none absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full bg-signal shadow-[0_0_0_4px_rgb(0_0_0/0.25)] transition-transform duration-150 group-hover/scrub:scale-100 group-focus-visible/scrub:scale-100"
        style={{ left: pct(shown), ...(drag !== null ? { transform: "translate(-50%, -50%) scale(1)" } : {}) }}
      />
    </div>
  );
}
