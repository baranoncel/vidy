"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

export interface MediaState {
  playing: boolean;
  /** Seconds played. Updated every frame while playing, so the bar moves smoothly. */
  current: number;
  duration: number;
  /** Seconds buffered ahead of the start. */
  buffered: number;
  muted: boolean;
  /** The file failed to load. */
  failed: boolean;
}

const INITIAL: MediaState = { playing: false, current: 0, duration: 0, buffered: 0, muted: false, failed: false };

function bufferedEnd(el: HTMLMediaElement): number {
  const ranges = el.buffered;
  for (let i = 0; i < ranges.length; i += 1) {
    if (ranges.start(i) <= el.currentTime && el.currentTime <= ranges.end(i)) return ranges.end(i);
  }
  return ranges.length ? ranges.end(ranges.length - 1) : 0;
}

/** Follows a media element: play state, time, buffer and mute, plus the actions the controls need. */
export function useMediaState(ref: RefObject<HTMLMediaElement | null>) {
  const [state, setState] = useState<MediaState>(INITIAL);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const read = () =>
      setState({
        playing: !el.paused && !el.ended,
        current: el.currentTime,
        duration: Number.isFinite(el.duration) ? el.duration : 0,
        buffered: bufferedEnd(el),
        muted: el.muted || el.volume === 0,
        failed: Boolean(el.error),
      });
    const tick = () => {
      read();
      frame = requestAnimationFrame(tick);
    };
    const onPlay = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    };
    const onStop = () => {
      cancelAnimationFrame(frame);
      read();
    };
    const events = ["loadedmetadata", "durationchange", "progress", "volumechange", "seeked", "error", "emptied"] as const;
    events.forEach((e) => el.addEventListener(e, read));
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onStop);
    el.addEventListener("ended", onStop);
    read();
    if (!el.paused) onPlay();
    return () => {
      cancelAnimationFrame(frame);
      events.forEach((e) => el.removeEventListener(e, read));
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onStop);
      el.removeEventListener("ended", onStop);
    };
  }, [ref]);

  const toggle = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (el.paused || el.ended) void el.play().catch(() => undefined); // a refused play leaves it paused, which the UI shows
    else el.pause();
  }, [ref]);

  const seek = useCallback(
    (seconds: number) => {
      const el = ref.current;
      if (!el || !Number.isFinite(el.duration)) return;
      el.currentTime = Math.min(Math.max(seconds, 0), el.duration);
    },
    [ref],
  );

  const toggleMute = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.muted = !el.muted;
    if (!el.muted && el.volume === 0) el.volume = 1;
  }, [ref]);

  return { state, toggle, seek, toggleMute };
}

/** 75 -> "1:15", 3725 -> "1:02:05". */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
