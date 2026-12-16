import type { CaptionWord, MediaItem, TextItem } from "../model/schema";

/** Length of text in/out animations, shortened for items under twice this length. */
export const TEXT_ANIMATION_MS = 400;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
export const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

/**
 * Gain for a media clip at item-local `ms`, including fades. If fadeIn + fadeOut
 * exceed the clip, both are scaled down proportionally so they never overlap.
 */
export function mediaGain(item: Pick<MediaItem, "volume" | "fadeInMs" | "fadeOutMs" | "duration">, ms: number): number {
  const total = item.fadeInMs + item.fadeOutMs;
  const k = total > item.duration ? item.duration / total : 1;
  const fadeIn = item.fadeInMs * k;
  const fadeOut = item.fadeOutMs * k;
  const inGain = fadeIn > 0 ? clamp01(ms / fadeIn) : 1;
  const outGain = fadeOut > 0 ? clamp01((item.duration - ms) / fadeOut) : 1;
  return item.volume * Math.min(inGain, outGain);
}

export interface Motion {
  opacity: number;
  scale: number;
  /** Fraction of canvas width. */
  offsetX: number;
  /** Fraction of canvas height. */
  offsetY: number;
  /** Fraction of the element hidden from the right edge (wipe). */
  wipe: number;
  /** Fraction of characters shown (typewriter). */
  reveal: number;
}

export const STILL: Motion = { opacity: 1, scale: 1, offsetX: 0, offsetY: 0, wipe: 0, reveal: 1 };

/** Incoming transition ramp at item-local `ms`. */
export function transitionMotion(transition: MediaItem["transitionIn"], ms: number): Motion {
  if (!transition) return STILL;
  const p = clamp01(ms / transition.durationMs);
  const e = easeOutCubic(p);
  switch (transition.kind) {
    case "fade":
      return { ...STILL, opacity: p };
    case "slide":
      return { ...STILL, offsetX: 1 - e };
    case "wipe":
      return { ...STILL, wipe: 1 - e };
    case "zoom":
      return { ...STILL, opacity: p, scale: 1.25 - 0.25 * e };
  }
}

function animationMotion(kind: TextItem["animationIn"], p: number): Motion {
  switch (kind) {
    case "fade":
      return { ...STILL, opacity: p };
    case "pop":
      return { ...STILL, opacity: clamp01(p * 2), scale: 0.6 + 0.4 * easeOutBack(p) };
    case "slide-up":
      return { ...STILL, opacity: p, offsetY: 0.08 * (1 - easeOutCubic(p)) };
    case "typewriter":
      return { ...STILL, reveal: p };
    default:
      return STILL;
  }
}

/** Combined in/out animation state for a text item at item-local `ms`. */
export function textMotion(item: Pick<TextItem, "animationIn" | "animationOut" | "duration">, ms: number): Motion {
  const span = Math.min(TEXT_ANIMATION_MS, item.duration / 2);
  const a = animationMotion(item.animationIn, clamp01(ms / span));
  const b = animationMotion(item.animationOut, clamp01((item.duration - ms) / span));
  return {
    opacity: a.opacity * b.opacity,
    scale: a.scale * b.scale,
    offsetX: 0,
    offsetY: a.offsetY - b.offsetY,
    wipe: 0,
    reveal: Math.min(a.reveal, b.reveal),
  };
}

export function revealText(text: string, reveal: number): string {
  if (reveal >= 1) return text;
  const chars = Array.from(text);
  return chars.slice(0, Math.round(chars.length * reveal)).join("");
}

export interface CaptionLine {
  words: CaptionWord[];
  /** Index within `words` of the current word, or -1 before the first word starts. */
  activeIndex: number;
}

/**
 * Splits a segment's words into lines of at most `maxWords` (also breaking on
 * pageBreakAfter) and returns the line holding the most recently started word.
 */
export function captionLineAt(words: readonly CaptionWord[], ms: number, maxWords: number): CaptionLine {
  const lines: CaptionWord[][] = [];
  let current: CaptionWord[] = [];
  for (const w of words) {
    current.push(w);
    if (current.length >= maxWords || w.pageBreakAfter) {
      lines.push(current);
      current = [];
    }
  }
  if (current.length > 0) lines.push(current);
  if (lines.length === 0) return { words: [], activeIndex: -1 };
  let lineIndex = 0;
  let activeIndex = -1;
  lines.forEach((line, li) => {
    line.forEach((w, wi) => {
      if (w.startMs <= ms) {
        lineIndex = li;
        activeIndex = wi;
      }
    });
  });
  return { words: lines[lineIndex], activeIndex };
}
