"use client";

import type { PlayerRef } from "@remotion/player";
import { createRef } from "react";
import { msToFrames } from "@/editor/model";

/** The one preview player of the editor page; the timeline and transcript seek through it. */
export const playerRef = createRef<PlayerRef>() as { current: PlayerRef | null };

export function seekTo(ms: number, fps: number) {
  playerRef.current?.seekTo(msToFrames(Math.max(0, ms), fps));
}

export function togglePlay() {
  playerRef.current?.toggle();
}
