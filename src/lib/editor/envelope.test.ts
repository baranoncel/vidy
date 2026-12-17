import { describe, expect, it } from "vitest";
import { decodeEnvelope, encodeEnvelope, ENVELOPE_FRAME_MS, envelopeFromSamples, quietestPoint } from "./envelope";
import { keepSpanCuts, wordSpan } from "./transcript";

const w = (text: string, startMs: number, endMs: number) => ({ text, startMs, endMs, timestampMs: null, confidence: null });

/** Envelope with speech (loud) over the given spans and silence elsewhere. */
function speech(totalMs: number, loud: [number, number][], level = 200): Uint8Array {
  const env = new Uint8Array(Math.ceil(totalMs / ENVELOPE_FRAME_MS));
  for (const [a, b] of loud) for (let f = Math.floor(a / ENVELOPE_FRAME_MS); f < Math.ceil(b / ENVELOPE_FRAME_MS); f++) env[f] = level;
  return env;
}

describe("loudness envelope", () => {
  it("is silent for zeros and loud for a full-scale tone, one byte per 10 ms", () => {
    const rate = 16_000;
    const samples = new Float32Array(rate);
    for (let i = rate / 2; i < rate; i++) samples[i] = Math.sin(i / 3);
    const env = envelopeFromSamples(samples, rate);
    expect(env.length).toBe(100);
    expect(env[10]).toBe(0);
    expect(env[80]).toBeGreaterThan(220);
  });

  it("round-trips through base64", () => {
    const env = Uint8Array.from([0, 1, 127, 255, 42]);
    expect(Array.from(decodeEnvelope(encodeEnvelope(env))!)).toEqual([0, 1, 127, 255, 42]);
    expect(decodeEnvelope("%%%")).toBeNull();
  });

  it("finds the silent gap even when the transcript says the words touch", () => {
    // The speech model says "a" ends at 500 and "b" starts at 500, but the real gap is 540-600.
    const env = speech(1200, [[0, 540], [600, 1200]]);
    const point = quietestPoint(env, 410, 590, 500);
    expect(point).toBeGreaterThanOrEqual(540);
    expect(point).toBeLessThanOrEqual(600);
  });
});

describe("clean speech cuts", () => {
  const words = [w("one", 0, 400), w("two", 400, 900), w("three", 900, 1400), w("four", 1400, 1900)];
  // Real speech: one 0-430, two 470-880, three 940-1380, four 1450-1900; source is 2300 ms with a breath at 2100-2200.
  const env = speech(2300, [[0, 430], [470, 880], [940, 1380], [1450, 1900], [2100, 2200]], 180);

  it("cuts a word in the silence on both sides, not at the transcript edges", () => {
    const span = wordSpan(words, 1, 1, { durationMs: 2300, envelope: env });
    expect(span.startMs).toBeGreaterThanOrEqual(430);
    expect(span.startMs).toBeLessThanOrEqual(470);
    expect(span.endMs).toBeGreaterThanOrEqual(880);
    expect(span.endMs).toBeLessThanOrEqual(940);
  });

  it("takes the tail with the last word, so no breath or noise is left after it", () => {
    expect(wordSpan(words, 3, 3, { durationMs: 2300, envelope: env }).endMs).toBe(2300);
    expect(wordSpan(words, 0, 0, { durationMs: 2300, envelope: env }).startMs).toBe(0);
  });

  it("keeps one continuous span, cutting before and after it in silence", () => {
    const cuts = keepSpanCuts(words, 1, 2, { durationMs: 2300, envelope: env });
    expect(cuts).toHaveLength(2);
    expect(cuts[0].startMs).toBe(0);
    expect(cuts[0].endMs).toBeGreaterThanOrEqual(430);
    expect(cuts[0].endMs).toBeLessThanOrEqual(470);
    expect(cuts[1].startMs).toBeGreaterThanOrEqual(1380);
    expect(cuts[1].startMs).toBeLessThanOrEqual(1450);
    expect(cuts[1].endMs).toBe(2300);
  });

  it("keeps a little air at the edges of the source when the span reaches them", () => {
    const cuts = keepSpanCuts(words, 0, 3, { durationMs: 2300, envelope: env });
    expect(cuts).toEqual([{ startMs: 2100, endMs: 2300 }]);
  });
});
