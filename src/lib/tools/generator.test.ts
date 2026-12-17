import { describe, expect, it } from "vitest";
import { isLibraryUrl, libraryPictures, LIBRARY } from "@/content/elements";
import { ALL_MEDIA } from "@/content/showcase";
import { FAL_TOOLS } from "./fal-tools";
import {
  END_FIELD,
  REFERENCE_FIELD,
  START_FIELD,
  carrySettings,
  cleanReferenceName,
  familyOf,
  generatorToolIds,
  memberFor,
  modelFamilies,
  promptMentions,
  referenceLimit,
  referenceToken,
  resolveMentions,
  resolveMode,
  unknownMentions,
} from "./generator";

const KINDS = ["video", "image"] as const;

describe("model families", () => {
  it("covers every model of every generator tool exactly once", () => {
    for (const kind of KINDS) {
      const listed = modelFamilies(kind).flatMap((f) => f.members.map((m) => `${m.toolId}|${m.model.slug}`));
      const expected = generatorToolIds(kind).flatMap((id) => FAL_TOOLS[id].models.map((m) => `${id}|${m.slug}`));
      expect(listed.sort()).toEqual(expected.sort());
    }
  });

  it("gives each family at most one endpoint per input mode", () => {
    for (const kind of KINDS) {
      for (const f of modelFamilies(kind)) {
        const modes = f.members.map((m) => m.mode);
        expect(new Set(modes).size, f.label).toBe(modes.length);
      }
    }
  });

  it("uses the shared media field names, so one form fills every endpoint", () => {
    const allowed: Record<string, string[]> = { text: [], image: [START_FIELD], frames: [START_FIELD, END_FIELD], reference: [REFERENCE_FIELD] };
    for (const kind of KINDS) {
      for (const f of modelFamilies(kind)) {
        for (const m of f.members) {
          const names = m.model.fields.filter((x) => x.kind === "media").map((x) => x.name);
          expect(names, `${m.toolId} ${m.model.slug}`).toEqual(allowed[m.mode]);
        }
      }
    }
  });

  it("joins the endpoints of one family", () => {
    const kling = modelFamilies("video").find((f) => f.label === "Kling 4.0")!;
    expect(kling.members.map((m) => m.mode).sort()).toEqual(["frames", "image", "reference", "text"]);
    const nano = modelFamilies("image").find((f) => f.label === "Nano Banana")!;
    expect(nano.members.map((m) => m.model.slug)).toEqual(["fal-ai/nano-banana", "fal-ai/nano-banana/edit"]);
    expect(familyOf("video", "image-to-video", "fal-ai/veo3.1/lite/image-to-video")?.label).toBe("Veo 3.1 Lite");
  });

  it("finds the reference limit from the reference endpoint", () => {
    const veo = modelFamilies("video").find((f) => f.label === "Veo 3.1")!;
    expect(referenceLimit(veo)).toBe(3);
    const hailuo = modelFamilies("video").find((f) => f.label === "Hailuo 2.3")!;
    expect(referenceLimit(hailuo)).toBe(0);
  });
});

describe("resolveMode", () => {
  const kling = modelFamilies("video").find((f) => f.label === "Kling 4.0")!;
  const hailuo = modelFamilies("video").find((f) => f.label === "Hailuo 2.3")!;
  const vidu = modelFamilies("video").find((f) => f.label === "Vidu Q4")!;

  it("picks the endpoint from the inputs", () => {
    expect(resolveMode(kling, { start: false, end: false, references: 0 })).toBe("text");
    expect(resolveMode(kling, { start: true, end: false, references: 0 })).toBe("image");
    expect(resolveMode(kling, { start: true, end: true, references: 0 })).toBe("frames");
    expect(resolveMode(kling, { start: false, end: false, references: 2 })).toBe("reference");
  });

  it("refuses combinations the family has no endpoint for", () => {
    expect(resolveMode(hailuo, { start: false, end: false, references: 1 })).toBeNull();
    expect(resolveMode(hailuo, { start: true, end: true, references: 0 })).toBeNull();
    expect(resolveMode(vidu, { start: false, end: false, references: 0 })).toBeNull();
  });
});

describe("reference names", () => {
  it("has a token for every reference endpoint, matching the model's own hint", () => {
    for (const kind of KINDS) {
      for (const f of modelFamilies(kind)) {
        const m = memberFor(f, "reference");
        if (!m) continue;
        const field = m.model.fields.find((x) => x.kind === "media");
        const hint = field?.kind === "media" ? (field.hint ?? "") : "";
        if (!/Refer to them/.test(hint)) continue;
        expect(hint, m.model.slug).toContain(referenceToken(m.model.slug, 0));
      }
    }
  });

  it("swaps @names for the model's tokens and leaves unknown ones", () => {
    const names = ["product", "creator"];
    const prompt = "@creator unboxes @product, then @Creator smiles at @nobody";
    expect(resolveMentions(prompt, names, "kling/v4/reference-to-video")).toBe("@Image2 unboxes @Image1, then @Image2 smiles at @nobody");
    expect(resolveMentions(prompt, names, "xai/grok-imagine-video/v1.5/reference-to-video")).toBe("<IMAGE_1> unboxes <IMAGE_0>, then <IMAGE_1> smiles at @nobody");
    expect(resolveMentions("@product on a table", names, "fal-ai/nano-banana/edit")).toBe("image 1 on a table");
    expect(unknownMentions(prompt, names)).toEqual(["nobody"]);
    expect(promptMentions("@a @b @A")).toEqual(["a", "b"]);
  });

  it("cleans typed names", () => {
    expect(cleanReferenceName("My Product!")).toBe("myproduct");
    expect(cleanReferenceName("12abc")).toBe("abc");
  });
});

describe("carrySettings", () => {
  it("keeps values the next endpoint accepts and defaults the rest", () => {
    const kling = modelFamilies("video").find((f) => f.label === "Kling 4.0")!;
    const ref = memberFor(kling, "reference")!.model;
    const out = carrySettings(ref, { duration: "10", aspect: "9:16", resolution: "8k", prompt: "x" });
    expect(out).toEqual({ duration: "10", aspect: "9:16", resolution: "1080p" });
  });
});

describe("library", () => {
  it("only lists pictures we published, as JPEG copies", () => {
    for (const e of LIBRARY) expect(ALL_MEDIA.some((m) => m.id === e.id && m.kind === "image"), e.id).toBe(true);
    for (const p of libraryPictures()) {
      expect(p.url).toMatch(/^https:\/\/cdn\.vidy\.ai\/library\/.+\.jpg$/);
      expect(isLibraryUrl(p.url)).toBe(true);
    }
    expect(isLibraryUrl("https://cdn.vidy.ai/library/../users/x.jpg")).toBe(false);
    expect(new Set(LIBRARY.map((e) => e.name)).size).toBe(LIBRARY.length);
  });
});
