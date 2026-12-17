"use client";

import { Maximize, Minimize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Scrubber } from "./Scrubber";
import { formatTime, useMediaState } from "./useMediaState";

interface VideoPlayerProps {
  src: string;
  poster?: string;
  /** What the video shows, for screen readers. */
  label: string;
  autoPlay?: boolean;
  loop?: boolean;
  muted?: boolean;
  preload?: "none" | "metadata" | "auto";
  /** "contain" shows the whole frame (results, lightbox); "cover" fills a fixed card. */
  fit?: "contain" | "cover";
  /** Smaller controls for cards. */
  compact?: boolean;
  /** Classes for the outer frame, e.g. its size and radius. */
  className?: string;
  /** Classes for the video element, e.g. a max height. */
  videoClassName?: string;
  /** Gets the video element, for callers that read or drive it. */
  mediaRef?: (el: HTMLVideoElement | null) => void;
  /** Extra buttons placed at the right end of the control bar. */
  actions?: ReactNode;
}

const HIDE_AFTER_MS = 2200;
const SEEK_STEP = 5;

/** Vidy's video player: a big play button, a bar that hides while it plays, a seek bar, sound and full screen. */
export function VideoPlayer({ src, poster, label, autoPlay = false, loop = false, muted = false, preload = "metadata", fit = "contain", compact = false, className, videoClassName, mediaRef, actions }: VideoPlayerProps) {
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const { state, toggle, seek, toggleMute } = useMediaState(video);
  const [awake, setAwake] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const wake = () => {
    setAwake(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAwake(false), HIDE_AFTER_MS);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = () => {
    const el = frame.current;
    const v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (el?.requestFullscreen) void el.requestFullscreen().catch(() => undefined);
    else v?.webkitEnterFullscreen?.(); // iPhone Safari only allows the video itself to go full screen
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget && (e.target as HTMLElement).getAttribute("role") === "slider") return;
    const key = e.key.toLowerCase();
    if (key === " " || key === "k") toggle();
    else if (key === "m") toggleMute();
    else if (key === "f") toggleFullscreen();
    else if (key === "arrowright") seek(state.current + SEEK_STEP);
    else if (key === "arrowleft") seek(state.current - SEEK_STEP);
    else return;
    e.preventDefault();
    wake();
  };

  const showBar = !state.playing || awake;
  const icon = compact ? "size-4" : "size-[18px]";
  const button = cn("grid shrink-0 place-items-center rounded-full text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-signal", compact ? "size-7" : "size-9");

  return (
    <div
      ref={frame}
      tabIndex={0}
      role="group"
      aria-label={`Video player: ${label}`}
      onKeyDown={onKey}
      onPointerMove={wake}
      onPointerLeave={() => state.playing && setAwake(false)}
      className={cn("group/player relative isolate overflow-hidden bg-black outline-none focus-visible:ring-2 focus-visible:ring-signal", fullscreen && "grid place-items-center", className)}
    >
      <video
        ref={(el) => {
          video.current = el;
          mediaRef?.(el);
        }}
        src={src}
        poster={poster}
        autoPlay={autoPlay}
        loop={loop}
        muted={muted}
        playsInline
        preload={preload}
        aria-label={label}
        onClick={() => {
          toggle();
          wake();
        }}
        className={cn("block w-full cursor-pointer", fit === "cover" ? "size-full object-cover" : "h-auto object-contain", fullscreen && "max-h-dvh", videoClassName)}
      />

      {!state.playing && !state.failed ? (
        <button
          type="button"
          onClick={toggle}
          aria-label={`Play ${label}`}
          className={cn(
            "absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-signal text-signal-ink shadow-[0_12px_40px_-8px_rgb(0_0_0/0.6)] transition-transform duration-200 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white",
            compact ? "size-12" : "size-16",
          )}
        >
          <Play className={cn("translate-x-[2px] fill-current", compact ? "size-5" : "size-6")} aria-hidden="true" />
        </button>
      ) : null}

      {state.failed ? <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-white/75">This video could not be loaded.</p> : null}

      <div
        className={cn(
          "absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent transition-opacity duration-300",
          compact ? "px-2.5 pb-1.5 pt-8" : "px-4 pb-3 pt-12",
          showBar ? "opacity-100" : "pointer-events-none opacity-0 group-focus-within/player:pointer-events-auto group-focus-within/player:opacity-100",
        )}
      >
        <Scrubber current={state.current} duration={state.duration} buffered={state.buffered} onSeek={seek} label={`Seek ${label}`} />
        <div className="flex items-center gap-1">
          <button type="button" onClick={toggle} aria-label={state.playing ? "Pause" : "Play"} className={button}>
            {state.playing ? <Pause className={cn(icon, "fill-current")} aria-hidden="true" /> : <Play className={cn(icon, "fill-current")} aria-hidden="true" />}
          </button>
          <button type="button" onClick={toggleMute} aria-label={state.muted ? "Unmute" : "Mute"} className={button}>
            {state.muted ? <VolumeX className={icon} aria-hidden="true" /> : <Volume2 className={icon} aria-hidden="true" />}
          </button>
          <span className={cn("ml-1 font-mono tabular-nums text-white/85", compact ? "text-[11px]" : "text-[12px]")}>
            {formatTime(state.current)} <span className="text-white/45">/ {formatTime(state.duration)}</span>
          </span>
          <span className="ml-auto flex items-center gap-1">
            {actions}
            <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Exit full screen" : "Full screen"} className={button}>
              {fullscreen ? <Minimize className={icon} aria-hidden="true" /> : <Maximize className={icon} aria-hidden="true" />}
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
