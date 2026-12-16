import { describe, expect, it } from "vitest";
import { buildCues, fromElevenLabsWords, toSrt, toTxt, toVtt, type TimedWord } from "./subtitles";

const w = (text: string, start: number, end: number, speaker?: string): TimedWord => ({ text, startMs: start, endMs: end, speaker });

describe("fromElevenLabsWords", () => {
  it("keeps words, drops spacing and audio events, converts seconds to ms", () => {
    const words = fromElevenLabsWords([
      { text: "Hello", start: 0.1, end: 0.5, type: "word", speaker_id: "speaker_0" },
      { text: " ", start: 0.5, end: 0.6, type: "spacing" },
      { text: "(laughs)", start: 0.6, end: 1, type: "audio_event" },
      { text: "world.", start: 1.0, end: 1.42, type: "word", speaker_id: "speaker_0" },
      { text: "broken", start: null, end: null, type: "word" },
    ]);
    expect(words).toEqual([w("Hello", 100, 500, "speaker_0"), w("world.", 1000, 1420, "speaker_0")]);
  });
});

describe("buildCues", () => {
  it("breaks after sentence punctuation", () => {
    const cues = buildCues([w("Hi", 0, 300), w("there.", 300, 700), w("Next", 800, 1100), w("one", 1100, 1400)]);
    expect(cues.map((c) => c.text)).toEqual(["Hi there.", "Next one"]);
  });

  it("breaks on long pauses", () => {
    const cues = buildCues([w("before", 0, 400), w("after", 2000, 2400)]);
    expect(cues).toHaveLength(2);
  });

  it("breaks when the line gets too long", () => {
    const words = Array.from({ length: 20 }, (_, i) => w(`word${i}`, i * 300, i * 300 + 280));
    const cues = buildCues(words, { maxChars: 32 });
    for (const c of cues) expect(c.text.length).toBeLessThanOrEqual(32);
    expect(cues.map((c) => c.text).join(" ")).toBe(words.map((x) => x.text).join(" "));
  });

  it("splits a long sentence into balanced cues instead of leaving one word behind", () => {
    // Word times from a real ElevenLabs Scribe result (2026-12-16).
    const said = "This is a short test of the transcription tool.".split(" ");
    const times = [[1140, 1300], [1300, 1400], [1400, 1460], [1460, 1800], [1800, 2100], [2100, 2200], [2200, 2340], [2340, 3160], [3220, 3500]];
    const words = said.map((text, i) => ({ text, startMs: times[i][0], endMs: times[i][1], speaker: "speaker_0" }));
    const cues = buildCues(words);
    expect(cues.map((c) => c.text)).toEqual(["This is a short test", "of the transcription tool."]);
    for (const c of cues) expect(c.text.length).toBeLessThanOrEqual(42);
  });

  it("prefers to cut after a comma", () => {
    const text = "When the light turns green, walk across the street slowly and carefully";
    const words = text.split(" ").map((t, i) => ({ text: t, startMs: i * 300, endMs: i * 300 + 250, speaker: undefined }));
    expect(buildCues(words)[0].text).toBe("When the light turns green,");
  });

  it("splits by duration as well as length", () => {
    const words = Array.from({ length: 6 }, (_, i) => ({ text: "go", startMs: i * 2000, endMs: i * 2000 + 500, speaker: undefined }));
    const cues = buildCues(words, { maxDurationMs: 6000, pauseMs: 5000 });
    for (const c of cues) expect(c.endMs - c.startMs).toBeLessThanOrEqual(6000);
    expect(cues.flatMap((c) => c.words)).toHaveLength(6);
  });

  it("keeps every word once, in order, and every multi-word cue within limits (random input)", () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const vocab = ["a", "the", "of", "camera", "slowly", "moves,", "toward", "extraordinary", "light.", "and", "we", "see", "it", "again?", "unbelievably"];
    for (let run = 0; run < 300; run++) {
      let t = 0;
      const words = Array.from({ length: 1 + Math.floor(rand() * 60) }, () => {
        const startMs = t + Math.floor(rand() * 900);
        const endMs = startMs + 80 + Math.floor(rand() * 900);
        t = endMs;
        return { text: vocab[Math.floor(rand() * vocab.length)], startMs, endMs, speaker: rand() < 0.05 ? "s1" : "s0" };
      });
      const cues = buildCues(words);
      expect(cues.flatMap((c) => c.words)).toEqual(words);
      for (const c of cues) {
        if (c.words.length > 1) {
          expect(c.text.length).toBeLessThanOrEqual(42);
          expect(c.endMs - c.startMs).toBeLessThanOrEqual(6000);
        }
      }
    }
  });

  it("breaks when the speaker changes", () => {
    const cues = buildCues([w("Yes", 0, 300, "a"), w("No", 350, 600, "b")]);
    expect(cues).toHaveLength(2);
  });

  it("uses the first and last word times", () => {
    const [cue] = buildCues([w("a", 120, 300), w("b", 300, 980)]);
    expect([cue.startMs, cue.endMs]).toEqual([120, 980]);
  });
});

describe("formats", () => {
  const cues = buildCues([w("Hello", 0, 500), w("world.", 500, 1234), w("Again", 3_723_004, 3_723_900)]);

  it("writes SRT with comma millis and 1-based indexes", () => {
    expect(toSrt(cues)).toBe("1\n00:00:00,000 --> 00:00:01,234\nHello world.\n\n2\n01:02:03,004 --> 01:02:03,900\nAgain\n");
  });

  it("writes WebVTT with a header and dot millis", () => {
    expect(toVtt(cues)).toBe("WEBVTT\n\n00:00:00.000 --> 00:00:01.234\nHello world.\n\n01:02:03.004 --> 01:02:03.900\nAgain\n");
  });

  it("writes plain text paragraphs per speaker turn", () => {
    expect(toTxt([w("Hi.", 0, 100, "a"), w("Hello", 200, 300, "b"), w("there.", 300, 400, "b")])).toBe("Hi.\n\nHello there.\n");
  });
});
