import { describe, expect, it } from "vitest";
import { FAL_TOOLS } from "./fal-tools";
import { prefillFromQuery, prefillQuery } from "./prefill";

const t2v = FAL_TOOLS["text-to-video"];

describe("prefillFromQuery", () => {
  it("opens the requested model with the prompt and offered options", () => {
    const p = prefillFromQuery(t2v, { model: "minimax/h3/text-to-video", prompt: "  a fox in snow ", aspect: "9:16", resolution: "4K" });
    expect(p).toEqual({ model: "minimax/h3/text-to-video", values: { prompt: "a fox in snow", duration: "5", aspect: "9:16", resolution: "4K" } });
  });

  it("falls back to the first model for an unknown slug", () => {
    expect(prefillFromQuery(t2v, { model: "evil/model", prompt: "x" }).model).toBe(t2v.models[0].slug);
  });

  it("ignores options the model does not offer and keeps its default", () => {
    const p = prefillFromQuery(t2v, { model: "kling/v4/text-to-video", resolution: "8k", duration: "999" });
    expect(p.values).toMatchObject({ resolution: "1080p", duration: "5" });
  });

  it("drops a prompt over the model's limit instead of truncating it", () => {
    const p = prefillFromQuery(t2v, { model: "kling/v4/text-to-video", prompt: "x".repeat(10_000) });
    expect(p.values.prompt ?? "").toBe("");
  });

  it("reads toggles and never takes media from the URL", () => {
    const i2v = FAL_TOOLS["image-to-video"];
    const p = prefillFromQuery(i2v, { model: "bytedance/seedance-2.5/image-to-video", audio: "false", image: "https://evil.example/x.png" });
    expect(p.values.audio).toBe(false);
    expect(p.values).not.toHaveProperty("image");
  });

  it("round-trips with prefillQuery", () => {
    const q = Object.fromEntries(new URLSearchParams(prefillQuery("bytedance/seedance-2.5/flash/text-to-video", { prompt: "rain & neon", audio: false })));
    expect(prefillFromQuery(t2v, q).values).toMatchObject({ prompt: "rain & neon", audio: false });
  });
});
