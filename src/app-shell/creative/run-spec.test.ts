import { describe, expect, it } from "vitest";
import type { CreativeItem } from "@/lib/creative/planner";
import { getFalTool, getToolModel, validateValues } from "@/lib/tools/fal-tools";
import { CREATIVE_MODELS } from "@/lib/creative/models";
import { itemAspect, itemCoins, itemSignature, runSpecFor } from "./run-spec";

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

  it("every model the agent can choose makes a valid run, with and without references", () => {
    for (const m of CREATIVE_MODELS) {
      if (m.kind === "image") {
        for (const aspect of ["1:1", "4:5", "9:16", "16:9"] as const) {
          expect(validates(runSpecFor({ ...image, aspect, model: m.id }, [])).errors, `${m.id} ${aspect}`).toEqual({});
          expect(validates(runSpecFor({ ...image, aspect, model: m.id }, [REF])).errors, `${m.id} edit ${aspect}`).toEqual({});
        }
      } else {
        expect(validates(runSpecFor({ ...video, model: m.id }, [], OUT)).errors, m.id).toEqual({});
      }
    }
  });

  it("uses the model the agent chose", () => {
    expect(runSpecFor({ ...image, model: "ideogram" }, [])).toMatchObject({ model: "ideogram/v4.6" });
    expect(runSpecFor({ ...video, model: "veo-fast" }, [], OUT)).toMatchObject({ model: "fal-ai/veo3.1/fast/image-to-video" });
  });

  it("falls back to the default for a missing or wrong-kind model", () => {
    expect(runSpecFor({ ...image, model: undefined }, []).model).toBe("fal-ai/nano-banana-pro");
    expect(runSpecFor({ ...image, model: "kling" }, []).model).toBe("fal-ai/nano-banana-pro");
    expect(runSpecFor({ ...video, model: "ideogram" }, [], OUT).model).toBe("kling/v4/flash/image-to-video");
  });

  it("uses Nano Banana Pro Edit with references when the chosen model has no edit model", () => {
    expect(runSpecFor({ ...image, model: "flux" }, [REF])).toMatchObject({ toolId: "ai-image-editor", model: "fal-ai/nano-banana-pro/edit" });
  });

  it("snaps the shape to the nearest one the model offers", () => {
    expect(itemAspect({ ...image, aspect: "4:5", model: "ideogram" }, [])).toBe("3:4");
    expect(itemAspect({ ...image, aspect: "4:5", model: "nano-banana-pro" }, [])).toBe("4:5");
  });

  it("the signature changes with the model", () => {
    expect(itemSignature({ ...image, model: "flux" }, [])).not.toBe(itemSignature({ ...image, model: "krea" }, []));
  });

  it("uses the model and settings set on the card, and they change the price", () => {
    const override = { model: "fal-ai/veo3.1/fast/image-to-video", values: { duration: "4s", audio: false } };
    const spec = runSpecFor({ ...video, override }, [], OUT);
    expect(spec).toMatchObject({ model: "fal-ai/veo3.1/fast/image-to-video", values: { duration: "4s", audio: false, image: OUT, prompt: video.prompt } });
    expect(validates(spec).errors).toEqual({});
    const prices = { image: [], edit: [], video: [{ slug: "fal-ai/veo3.1/fast/image-to-video", unit: "per_second", unitPriceUsd: 0.1 }] };
    const short = itemCoins({ ...video, override }, [], prices)!;
    const long = itemCoins({ ...video, override: { ...override, values: { duration: "8s", audio: false } } }, [], prices)!;
    expect(long).toBeGreaterThan(short);
  });

  it("ignores card settings for a model the item's tool does not have", () => {
    expect(runSpecFor({ ...image, override: { model: "fal-ai/veo3.1/fast/image-to-video", values: {} } }, []).model).toBe("fal-ai/nano-banana-pro");
  });
});
