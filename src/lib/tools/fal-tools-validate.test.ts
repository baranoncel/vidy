import { describe, expect, it } from "vitest";
import { FAL_TOOLS, validateValues } from "./fal-tools";

const kling = FAL_TOOLS["text-to-video"].models[0];
const edit = FAL_TOOLS["ai-image-editor"].models[0];

describe("validateValues", () => {
  it("accepts a complete form and fills defaults", () => {
    const { values, errors } = validateValues(kling, { prompt: "  a cat  " });
    expect(errors).toEqual({});
    expect(values).toEqual({ prompt: "a cat", duration: "5", aspect: "16:9", audio: true });
  });

  it("requires the prompt", () => {
    expect(validateValues(kling, { prompt: "   " }).errors.prompt).toMatch(/required/);
  });

  it("rejects options that are not offered", () => {
    expect(validateValues(kling, { prompt: "x", duration: "99" }).errors.duration).toBeTruthy();
  });

  it("drops unknown keys", () => {
    expect(validateValues(kling, { prompt: "x", evil: "y" }).values).not.toHaveProperty("evil");
  });

  it("checks media urls and counts", () => {
    expect(validateValues(edit, { prompt: "x" }).errors.images).toMatch(/Add/);
    expect(validateValues(edit, { prompt: "x", images: ["http://insecure/a.png"] }).errors.images).toBeTruthy();
    expect(validateValues(edit, { prompt: "x", images: Array(5).fill("https://a/b.png") }).errors.images).toMatch(/Up to 4/);
    expect(validateValues(edit, { prompt: "x", images: ["https://a/b.png"] }).values.images).toEqual(["https://a/b.png"]);
  });

  it("range-checks and snaps numbers to the step", () => {
    const tts = FAL_TOOLS["text-to-speech"].models[0];
    expect(validateValues(tts, { text: "hi", speed: 2 }).errors.speed).toMatch(/between/);
    expect(validateValues(tts, { text: "hi", speed: "1.1" }).values.speed).toBe(1.1);
    expect(validateValues(tts, { text: "hi", speed: 1.07 }).values.speed).toBe(1.05);
  });
});
