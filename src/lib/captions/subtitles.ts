/** Word-timed transcripts to subtitle cues and files (SRT, WebVTT, plain text). */

export interface TimedWord {
  text: string;
  startMs: number;
  endMs: number;
  speaker?: string;
}

export interface Cue {
  startMs: number;
  endMs: number;
  text: string;
  words: TimedWord[];
}

interface ElevenLabsWord {
  text: string;
  start?: number | null;
  end?: number | null;
  type?: string;
  speaker_id?: string | null;
}

export function fromElevenLabsWords(words: ElevenLabsWord[]): TimedWord[] {
  return words.flatMap((x) => {
    if (x.type && x.type !== "word") return [];
    if (typeof x.start !== "number" || typeof x.end !== "number") return [];
    const text = x.text.trim();
    if (!text) return [];
    const out: TimedWord = { text, startMs: Math.round(x.start * 1000), endMs: Math.round(x.end * 1000) };
    if (x.speaker_id) out.speaker = x.speaker_id;
    return [out];
  });
}

export interface CueOptions {
  maxChars?: number;
  maxDurationMs?: number;
  pauseMs?: number;
}

const textOf = (words: TimedWord[]) => words.map((x) => x.text).join(" ");

/** Phrases end where the speech does: sentence ends, pauses and speaker changes. */
function phrases(words: TimedWord[], pauseMs: number): TimedWord[][] {
  const out: TimedWord[][] = [];
  let current: TimedWord[] = [];
  for (const word of words) {
    const prev = current[current.length - 1];
    if (prev && (/[.!?]["')\]]?$/.test(prev.text) || word.startMs - prev.endMs > pauseMs || word.speaker !== prev.speaker)) {
      out.push(current);
      current = [];
    }
    current.push(word);
  }
  if (current.length) out.push(current);
  return out;
}

/** Short words that read badly at the end of a subtitle line; a cut moves to before them. */
const WEAK_END = new Set(["a", "an", "the", "of", "to", "in", "on", "at", "for", "and", "or", "but", "with", "my", "your", "our", "their", "his", "her", "its"]);

/** Split a phrase into `parts` runs of about equal length, cutting after a comma when one is close. */
function splitBalanced(words: TimedWord[], parts: number): TimedWord[][] {
  const total = textOf(words).length;
  const out: TimedWord[][] = [];
  let current: TimedWord[] = [];
  let used = 0;
  words.forEach((word, i) => {
    current.push(word);
    used += word.text.length + 1;
    const left = parts - out.length - 1;
    const wordsLeft = words.length - i - 1;
    if (left === 0 || wordsLeft < left) return;
    const target = ((out.length + 1) * total) / parts;
    const atComma = /[,;:]$/.test(word.text) && used >= target * 0.6;
    if (used < target && !atComma && wordsLeft !== left) return;
    if (!atComma && current.length > 1 && WEAK_END.has(word.text.toLowerCase())) {
      out.push(current.slice(0, -1));
      current = [word];
      return;
    }
    out.push(current);
    current = [];
  });
  if (current.length) out.push(current);
  return out;
}

const fits = (run: TimedWord[], maxChars: number, maxDurationMs: number) =>
  run.length === 1 || (textOf(run).length <= maxChars && run[run.length - 1].endMs - run[0].startMs <= maxDurationMs);

/**
 * Group words into subtitle cues. A phrase that is too long or too slow for
 * one cue is split into the fewest balanced parts that fit, so no cue is left
 * holding a single stray word.
 */
export function buildCues(words: TimedWord[], { maxChars = 42, maxDurationMs = 6000, pauseMs = 700 }: CueOptions = {}): Cue[] {
  return phrases(words, pauseMs).flatMap((phrase) => {
    let runs = [phrase];
    for (let parts = 2; !runs.every((r) => fits(r, maxChars, maxDurationMs)) && parts <= phrase.length; parts++) {
      runs = splitBalanced(phrase, parts);
    }
    return runs.map((run) => ({ startMs: run[0].startMs, endMs: run[run.length - 1].endMs, text: textOf(run), words: run }));
  });
}

function stamp(ms: number, sep: "," | "."): string {
  const total = Math.max(0, Math.round(ms));
  const h = Math.floor(total / 3_600_000);
  const m = Math.floor((total % 3_600_000) / 60_000);
  const s = Math.floor((total % 60_000) / 1000);
  const milli = total % 1000;
  const p = (n: number, len = 2) => String(n).padStart(len, "0");
  return `${p(h)}:${p(m)}:${p(s)}${sep}${p(milli, 3)}`;
}

export function toSrt(cues: Cue[]): string {
  return cues.map((c, i) => `${i + 1}\n${stamp(c.startMs, ",")} --> ${stamp(c.endMs, ",")}\n${c.text}\n`).join("\n");
}

export function toVtt(cues: Cue[]): string {
  return `WEBVTT\n\n${cues.map((c) => `${stamp(c.startMs, ".")} --> ${stamp(c.endMs, ".")}\n${c.text}\n`).join("\n")}`;
}

/** One paragraph per speaker turn. */
export function toTxt(words: TimedWord[]): string {
  const paragraphs: string[][] = [];
  let speaker: string | undefined = undefined;
  for (const word of words) {
    if (!paragraphs.length || word.speaker !== speaker) {
      paragraphs.push([]);
      speaker = word.speaker;
    }
    paragraphs[paragraphs.length - 1].push(word.text);
  }
  return paragraphs.map((p) => p.join(" ")).join("\n\n") + (paragraphs.length ? "\n" : "");
}
