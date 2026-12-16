import { describe, expect, it } from "vitest";
import type { CaptionWord } from "@/editor/model";
import { fillerRanges, silenceRanges, spokenWords, transcriptForPrompt, wordSpan, wordsFromScribe, WORD_GUARD_MS } from "./transcript";

const w = (text: string, startMs: number, endMs: number): CaptionWord => ({ text, startMs, endMs, timestampMs: startMs, confidence: null });
const WORDS = [w(" So", 0, 300), w(" um,", 500, 700), w(" today", 1000, 1400), w(" uh", 3000, 3200), w(" we", 3300, 3500), w(" ship.", 3600, 4000)];

describe("transcript helpers", () => {
  it("drops empty tokens and zero-length words", () => {
    expect(spokenWords([w(" ", 0, 10), w("hi", 10, 10), w("ok", 20, 40)]).map((x) => x.text)).toEqual(["ok"]);
  });

  it("cuts a word into the middle of the pauses around it, never touching the neighbours", () => {
    const span = wordSpan(WORDS, 1, 1);
    expect(span).toEqual({ startMs: 400, endMs: 850 });
    expect(span.startMs).toBeGreaterThanOrEqual(WORDS[0].endMs + WORD_GUARD_MS);
    expect(span.endMs).toBeLessThanOrEqual(WORDS[2].startMs - WORD_GUARD_MS);
  });

  it("keeps the guard when words nearly touch", () => {
    const tight = [w("a", 0, 500), w("b", 510, 900), w("c", 920, 1200)];
    expect(wordSpan(tight, 1, 1)).toEqual({ startMs: 510, endMs: 900 });
  });

  it("finds hesitation sounds but not real words", () => {
    expect(fillerRanges(WORDS)).toEqual([wordSpan(WORDS, 1, 1), wordSpan(WORDS, 3, 3)]);
    expect(fillerRanges([w(" like", 0, 200), w(" so", 300, 500)])).toEqual([]);
  });

  it("finds long pauses, keeping air on both sides, including lead-in and tail", () => {
    expect(silenceRanges(WORDS, 700, 150, 6000)).toEqual([
      { startMs: 1550, endMs: 2850 },
      { startMs: 4150, endMs: 6000 },
    ]);
    expect(silenceRanges([w("hi", 2000, 2300)], 700, 150)).toEqual([{ startMs: 0, endMs: 1850 }]);
  });

  it("numbers words for the agent with their time span", () => {
    expect(transcriptForPrompt(WORDS, 3)).toBe("[0.00s-1.40s] 0:So 1:um, 2:today\n[3.00s-4.00s] 3:uh 4:we 5:ship.");
  });

  it("reads ElevenLabs Scribe words and skips spacing and sound events", () => {
    const words = wordsFromScribe({
      words: [
        { text: "Hello", start: 0.12, end: 0.5, type: "word" },
        { text: " ", start: 0.5, end: 0.55, type: "spacing" },
        { text: "(laughs)", start: 0.6, end: 1, type: "audio_event" },
        { text: "there", start: 1.1, end: 1.4 },
      ],
    });
    expect(words).toEqual([
      { text: " Hello", startMs: 120, endMs: 500, timestampMs: 120, confidence: null },
      { text: " there", startMs: 1100, endMs: 1400, timestampMs: 1100, confidence: null },
    ]);
    expect(wordsFromScribe(null)).toEqual([]);
  });
});
