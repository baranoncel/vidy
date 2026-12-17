/**
 * Transcript helpers for the AI video editor. Words are in the asset's SOURCE
 * time (ms from the start of the uploaded file), as stored on Asset.transcript.
 * Everything here is pure, so the agent's cuts can be tested exactly.
 */
import type { CaptionWord } from "@/editor/model";
import type { TimeRange } from "@/editor/model/types";
import { quietestPoint, SNAP_REACH_MS } from "./envelope";

/** Hesitation sounds removed by "remove filler words". Real words such as "like" or "so" are left alone. */
export const FILLER_WORDS = new Set(["um", "umm", "uh", "uhh", "uhm", "erm", "er", "ah", "ahh", "eh", "hmm", "hm", "mm", "mmm", "mhm"]);

/** Never cut closer than this to a neighbouring word, so no syllable is clipped. */
export const WORD_GUARD_MS = 40;

/** Default pause kept on each side of a removed silence, so speech does not sound glued together. */
export const SILENCE_KEEP_MS = 150;

export function normalizeWord(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}']+/gu, "")
    .trim();
}

export function isFiller(word: CaptionWord): boolean {
  return FILLER_WORDS.has(normalizeWord(word.text));
}

/** Only real words: whitespace and empty tokens from the speech model are dropped. */
export function spokenWords(words: readonly CaptionWord[]): CaptionWord[] {
  return words.filter((w) => normalizeWord(w.text).length > 0 && w.endMs > w.startMs);
}

/** What a cut can use beyond the words: the source length and its loudness (see envelope.ts). */
export interface CutContext {
  durationMs?: number;
  envelope?: Uint8Array | null;
}

/**
 * Where to cut between two neighbouring words (source ms). With a loudness
 * envelope it is the quietest moment from a little before the earlier word
 * ends to a little after the later one starts (word timings are only that
 * accurate); otherwise halfway into the pause but at least WORD_GUARD_MS
 * clear of the word that is kept.
 */
export function boundaryBetween(before: CaptionWord, after: CaptionWord, keep: "before" | "after", envelope?: Uint8Array | null): number {
  const mid = (before.endMs + after.startMs) / 2;
  if (envelope?.length) {
    const from = Math.max(before.startMs + (before.endMs - before.startMs) / 2, before.endMs - SNAP_REACH_MS);
    const to = Math.min(after.startMs + (after.endMs - after.startMs) / 2, after.startMs + SNAP_REACH_MS);
    return quietestPoint(envelope, from, to, mid);
  }
  return keep === "before" ? Math.max(before.endMs + WORD_GUARD_MS, mid) : Math.min(after.startMs - WORD_GUARD_MS, mid);
}

/**
 * The source span to remove for words[from..to] (inclusive, indices into
 * spokenWords). Each end lands between words (see boundaryBetween). Cutting
 * the first or last word takes the lead-in or tail with it when the source
 * length is known, so no stray breath or noise is left at the edge.
 */
export function wordSpan(words: readonly CaptionWord[], from: number, to: number, ctx: CutContext = {}): TimeRange {
  const first = words[from];
  const last = words[to];
  const prev = words[from - 1];
  const next = words[to + 1];
  const startMs = prev ? boundaryBetween(prev, first, "before", ctx.envelope) : ctx.durationMs !== undefined ? 0 : first.startMs;
  const endMs = next ? boundaryBetween(last, next, "after", ctx.envelope) : ctx.durationMs !== undefined ? ctx.durationMs : last.endMs;
  const lo = prev ? prev.startMs + (prev.endMs - prev.startMs) / 2 : 0;
  const hi = next ? next.startMs + (next.endMs - next.startMs) / 2 : Infinity;
  // Never past the middle of a kept neighbour. Without loudness, also never inside the words being
  // removed; with it, the measured silence is more exact than the speech model's word edges.
  const measured = !!ctx.envelope?.length;
  const a = measured ? startMs : Math.min(startMs, first.startMs);
  const b = measured ? endMs : Math.max(endMs, last.endMs);
  return { startMs: Math.round(Math.max(lo, a)), endMs: Math.round(Math.min(hi, b)) };
}

/**
 * The source spans to remove so only words[from..to] remain (inclusive,
 * indices into spokenWords): everything before and after, cut between words.
 */
export function keepSpanCuts(words: readonly CaptionWord[], from: number, to: number, ctx: CutContext & { durationMs: number }): TimeRange[] {
  const out: TimeRange[] = [];
  const prev = words[from - 1];
  const next = words[to + 1];
  // Before the first kept word: a little air stays, but no part of the word before it.
  const start = prev ? boundaryBetween(prev, words[from], "after", ctx.envelope) : Math.max(0, words[from].startMs - EDGE_AIR_MS);
  const end = next ? boundaryBetween(words[to], next, "before", ctx.envelope) : Math.min(ctx.durationMs, words[to].endMs + EDGE_AIR_MS);
  if (start > 0) out.push({ startMs: 0, endMs: Math.round(start) });
  if (end < ctx.durationMs) out.push({ startMs: Math.round(end), endMs: ctx.durationMs });
  return out;
}

/** Air kept before the first and after the last word of a kept span when nothing is spoken there. */
const EDGE_AIR_MS = 200;

/** Source spans for every filler word. */
export function fillerRanges(words: readonly CaptionWord[], ctx: CutContext = {}): TimeRange[] {
  const spoken = spokenWords(words);
  const out: TimeRange[] = [];
  spoken.forEach((w, i) => {
    if (isFiller(w)) out.push(wordSpan(spoken, i, i, ctx));
  });
  return out;
}

/**
 * Source spans of pauses longer than minGapMs, keeping keepMs of air next to
 * the speech on each side. The lead-in before the first word and the tail
 * after the last word count as pauses too when durationMs is known.
 */
export function silenceRanges(words: readonly CaptionWord[], minGapMs: number, keepMs = SILENCE_KEEP_MS, durationMs?: number): TimeRange[] {
  const spoken = spokenWords(words);
  if (spoken.length === 0) return [];
  const out: TimeRange[] = [];
  const push = (a: number, b: number) => {
    if (b - a > 0) out.push({ startMs: Math.round(a), endMs: Math.round(b) });
  };
  if (spoken[0].startMs > minGapMs) push(0, spoken[0].startMs - keepMs);
  for (let i = 1; i < spoken.length; i++) {
    const gap = spoken[i].startMs - spoken[i - 1].endMs;
    if (gap > minGapMs) push(spoken[i - 1].endMs + keepMs, spoken[i].startMs - keepMs);
  }
  const lastEnd = spoken[spoken.length - 1].endMs;
  if (durationMs !== undefined && durationMs - lastEnd > minGapMs) push(lastEnd + keepMs, durationMs);
  return out;
}

const fmt = (ms: number) => (ms / 1000).toFixed(2);

/**
 * The transcript as the agent reads it: numbered words in lines of up to
 * `perLine`, each line with its source time span, so the agent can cut by
 * word index instead of guessing milliseconds.
 */
export function transcriptForPrompt(words: readonly CaptionWord[], perLine = 12): string {
  const spoken = spokenWords(words);
  const lines: string[] = [];
  for (let i = 0; i < spoken.length; i += perLine) {
    const chunk = spoken.slice(i, i + perLine);
    const text = chunk.map((w, k) => `${i + k}:${w.text.trim()}`).join(" ");
    lines.push(`[${fmt(chunk[0].startMs)}s-${fmt(chunk[chunk.length - 1].endMs)}s] ${text}`);
  }
  return lines.join("\n");
}

/** ElevenLabs Scribe output (seconds) to caption words (ms). Spacing tokens are dropped. */
export function wordsFromScribe(payload: unknown): CaptionWord[] {
  const words = (payload as { words?: unknown })?.words;
  if (!Array.isArray(words)) return [];
  const out: CaptionWord[] = [];
  for (const raw of words) {
    const w = raw as { text?: unknown; start?: unknown; end?: unknown; type?: unknown };
    if (typeof w.text !== "string" || typeof w.start !== "number" || typeof w.end !== "number") continue;
    // Scribe also returns "spacing" and "audio_event" entries, e.g. "(laughs)"; only words are kept.
    if ((w.type !== undefined && w.type !== "word") || w.text.trim() === "") continue;
    const startMs = Math.max(0, Math.round(w.start * 1000));
    const endMs = Math.max(startMs, Math.round(w.end * 1000));
    // Captions read better with the space carried on the word, as @remotion/captions expects.
    out.push({ text: ` ${w.text.trim()}`, startMs, endMs, timestampMs: startMs, confidence: null });
  }
  return out;
}
