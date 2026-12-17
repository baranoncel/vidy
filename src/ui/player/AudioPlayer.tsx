"use client";

import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useRef } from "react";
import { cn } from "@/lib/utils";
import { Scrubber } from "./Scrubber";
import { formatTime, useMediaState } from "./useMediaState";

interface AudioPlayerProps {
  src: string;
  /** What the audio is, shown above the bar and read to screen readers. */
  label: string;
  /** Hide the visible title (when the card around it already names it). */
  hideTitle?: boolean;
  preload?: "none" | "metadata" | "auto";
  className?: string;
  /** Gets the audio element, for callers that read or drive it. */
  mediaRef?: (el: HTMLAudioElement | null) => void;
}

/** Vidy's audio player: a bold round play button, the title, a seek bar and the time. */
export function AudioPlayer({ src, label, hideTitle = false, preload = "metadata", className, mediaRef }: AudioPlayerProps) {
  const audio = useRef<HTMLAudioElement>(null);
  const { state, toggle, seek, toggleMute } = useMediaState(audio);

  return (
    <div role="group" aria-label={`Audio player: ${label}`} className={cn("flex items-center gap-3 rounded-panel border border-line bg-surface-2 p-2.5 pr-3", className)}>
      <audio
        ref={(el) => {
          audio.current = el;
          mediaRef?.(el);
        }}
        src={src}
        preload={preload}
        aria-label={label}
      />
      <button
        type="button"
        onClick={toggle}
        disabled={state.failed}
        aria-label={state.playing ? `Pause ${label}` : `Play ${label}`}
        className="grid size-11 shrink-0 place-items-center rounded-full bg-signal text-signal-ink shadow-1 transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-40"
      >
        {state.playing ? <Pause className="size-[18px] fill-current" aria-hidden="true" /> : <Play className="size-[18px] translate-x-px fill-current" aria-hidden="true" />}
      </button>
      <div className="grid min-w-0 flex-1 gap-0.5">
        <div className="flex items-baseline justify-between gap-3">
          {hideTitle ? <span /> : <span className="truncate text-[13px] font-medium">{label}</span>}
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-3">
            {state.failed ? "Could not load" : `${formatTime(state.current)} / ${formatTime(state.duration)}`}
          </span>
        </div>
        <Scrubber current={state.current} duration={state.duration} buffered={state.buffered} onSeek={seek} label={`Seek ${label}`} tone="surface" />
      </div>
      <button
        type="button"
        onClick={toggleMute}
        aria-label={state.muted ? "Unmute" : "Mute"}
        className="grid size-8 shrink-0 place-items-center rounded-full text-ink-3 transition-colors hover:bg-ink/8 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
      >
        {state.muted ? <VolumeX className="size-4" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}
      </button>
    </div>
  );
}
