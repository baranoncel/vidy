import { describe, expect, it } from "vitest";
import { getFalTool } from "@/lib/tools/fal-tools";
import { AUDIO_EXAMPLES } from "./audio-examples";
import { runnerExamples } from "./runner-examples";
import { SHOWCASE_CDN } from "./showcase-cdn";

describe("audio examples", () => {
  it("each names a live model of its tool and only fields that model has", () => {
    for (const e of AUDIO_EXAMPLES) {
      const model = getFalTool(e.toolId)?.models.find((m) => m.slug === e.model);
      expect(model, e.id).toBeDefined();
      const fields = new Set(model!.fields.map((f) => f.name));
      for (const key of Object.keys(e.settings)) expect(fields.has(key), `${e.id}: ${key}`).toBe(true);
      expect(e.src.startsWith(`${SHOWCASE_CDN}/`), e.id).toBe(true);
      expect(e.seconds).toBeGreaterThan(0);
    }
  });

  it("fill the music generator's empty result panel", () => {
    const list = runnerExamples("ai-music-generator");
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((x) => x.kind === "audio")).toBe(true);
  });
});
