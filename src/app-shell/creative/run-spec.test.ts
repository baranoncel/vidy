import { describe, expect, it } from "vitest";
import type { CreativeItem } from "@/lib/creative/planner";
import { getFalTool, getToolModel, validateValues } from "@/lib/tools/fal-tools";
import { itemCoins, itemSignature, runSpecFor } from "./run-spec";

const image: CreativeItem = { id: "img1", kind: "image", title: "Hero", prompt: "A red sneaker on wet asphalt at night", aspect: "4:5", from: "" };
const video: CreativeItem = { id: "vid1", kind: "video", title: "Hero motion", prompt: "Slow push in, rain falling", aspect: "4:5", from: "img1" };
const REF = "https://cdn.vidy.ai/users/u1/uploads/a.png";
const OUT = "https://cdn.vidy.ai/users/u1/jobs/j1/out.png";

function validates(spec: ReturnType<typeof runSpecFor>) {
  const tool = getFalTool(spec.toolId)!;
  const model = getToolModel(tool, spec.model);
  expect(model.slug).toBe(spec.model);
  return validateValues(model, spec.values);
}

describe("creative run specs", () => {
  it("makes an image from text without references, and the tool accepts it", () => {
    const spec = runSpecFor(image, []);
    expect(spec).toMatchObject({ toolId: "ai-image-generator", model: "fal-ai/nano-banana-pro" });
    expect(validates(spec).errors).toEqual({});
  });

  it("uses the edit model with the references, keeping the shape", () => {
    const spec = runSpecFor(image, [REF]);
    expect(spec).toMatchObject({ toolId: "ai-image-editor", model: "fal-ai/nano-banana-pro/edit", values: { images: [REF], aspect: "4:5" } });
    expect(validates(spec).errors).toEqual({});
  });

  it("animates the source image with Kling 4.0 Flash", () => {
    const spec = runSpecFor(video, [], OUT);
    expect(spec).toMatchObject({ toolId: "image-to-video", model: "kling/v4/flash/image-to-video", values: { image: OUT, duration: "5" } });
    expect(validates(spec).errors).toEqual({});
  });

  it("a video without its image is not valid yet", () => {
    expect(Object.keys(validates(runSpecFor(video, [])).errors)).toContain("image");
  });

  it("the signature changes with the prompt and the references", () => {
    expect(itemSignature(image, [])).not.toBe(itemSignature({ ...image, prompt: "Blue" }, []));
    expect(itemSignature(image, [])).not.toBe(itemSignature(image, [REF]));
    expect(itemSignature(video, [])).toBe(itemSignature(video, [REF]));
  });

  it("prices an item from the price rows", () => {
    const prices = {
      image: [{ slug: "fal-ai/nano-banana-pro", unit: "per_usd", unitPriceUsd: 1 }],
      edit: [],
      video: [{ slug: "kling/v4/flash/image-to-video", unit: "per_usd", unitPriceUsd: 1 }],
    };
    expect(itemCoins(image, [], prices)).toBeGreaterThan(0);
    expect(itemCoins(video, [], prices)).toBeGreaterThan(itemCoins(image, [], prices)!);
    expect(itemCoins(image, [REF], prices)).toBeNull();
  });
});
