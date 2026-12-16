import { describe, expect, it } from "vitest";
import { word } from "../model/__fixtures__/fixtures";
import { DEFAULT_FILTERS, DEFAULT_TEXT_STYLE, DEFAULT_TRANSFORM } from "../model/factory";
import { captionLineAt, mediaGain, revealText, STILL, textMotion, TEXT_ANIMATION_MS, transitionMotion } from "./animation";
import { SUPPORTED_EFFECTS } from "./effects";
import { cropClipPath, filterCss, mediaBox, offsetPx, textStyleCss, transformCss } from "./layout";

const canvas = { width: 1080, height: 1920 };

describe("layout", () => {
  it("sizes media for contain, cover, fill and unknown dimensions", () => {
    expect(mediaBox(canvas, { width: 1920, height: 1080 }, "contain")).toEqual({ width: 1080, height: 607.5, exact: true });
    expect(mediaBox(canvas, { width: 1920, height: 1080 }, "cover")).toMatchObject({ height: 1920 });
    expect(mediaBox(canvas, { width: 1920, height: 1080 }, "fill")).toEqual({ ...canvas, exact: true });
    expect(mediaBox(canvas, {}, "contain")).toEqual({ ...canvas, exact: false });
  });

  it("maps center offsets, rotation and scale to CSS", () => {
    const t = { ...DEFAULT_TRANSFORM, x: 1, y: -0.5, rotation: 15, scale: 2 };
    expect(offsetPx(t, canvas)).toEqual({ x: 540, y: -480 });
    expect(transformCss(t, canvas, { dx: 10, dy: 5, scale: 0.5 })).toBe("translate(550px, -475px) rotate(15deg) scale(1)");
    expect(transformCss(DEFAULT_TRANSFORM, canvas)).toBe("translate(0px, 0px) rotate(0deg) scale(1)");
  });

  it("builds crop clip paths and filter chains only when needed", () => {
    expect(cropClipPath(DEFAULT_TRANSFORM.crop)).toBeUndefined();
    expect(cropClipPath({ top: 0.1, right: 0, bottom: 0.25, left: 0.333333 })).toBe("inset(10% 0% 25% 33.3333%)");
    expect(filterCss(DEFAULT_FILTERS)).toBeUndefined();
    expect(filterCss({ brightness: 1.2, contrast: 0.8, saturation: 0, blur: 4, hue: 90 })).toBe(
      "brightness(1.2) contrast(0.8) saturate(0) blur(4px) hue-rotate(90deg)",
    );
  });

  it("converts text style including stroke, shadow and background", () => {
    const css = textStyleCss({
      ...DEFAULT_TEXT_STYLE,
      backgroundColor: "#000000",
      strokeColor: "#ff0000",
      strokeWidth: 3,
      shadow: { color: "#000000", blur: 4, offsetX: 1, offsetY: 2 },
    });
    expect(css).toMatchObject({ WebkitTextStroke: "3px #ff0000", textShadow: "1px 2px 4px #000000", backgroundColor: "#000000" });
    expect(textStyleCss(DEFAULT_TEXT_STYLE).WebkitTextStroke).toBeUndefined();
  });
});

describe("animation", () => {
  it("applies volume and fades, scaling overlapping fades down", () => {
    const clip = { volume: 0.8, fadeInMs: 1000, fadeOutMs: 1000, duration: 4000 };
    expect([0, 500, 2000, 3500, 4000].map((ms) => mediaGain(clip, ms))).toEqual([0, 0.4, 0.8, 0.4, 0]);
    const short = { volume: 1, fadeInMs: 1000, fadeOutMs: 1000, duration: 1000 };
    expect(mediaGain(short, 500)).toBe(1);
    expect(mediaGain(short, 250)).toBe(0.5);
    expect(mediaGain({ volume: 1.5, fadeInMs: 0, fadeOutMs: 0, duration: 100 }, 50)).toBe(1.5);
  });

  it("ramps each transition kind to rest", () => {
    expect(transitionMotion(undefined, 0)).toBe(STILL);
    expect(transitionMotion({ kind: "fade", durationMs: 1000 }, 500).opacity).toBe(0.5);
    expect(transitionMotion({ kind: "slide", durationMs: 1000 }, 0).offsetX).toBe(1);
    expect(transitionMotion({ kind: "wipe", durationMs: 1000 }, 0).wipe).toBe(1);
    expect(transitionMotion({ kind: "zoom", durationMs: 1000 }, 0)).toMatchObject({ scale: 1.25, opacity: 0 });
    for (const kind of ["fade", "slide", "wipe", "zoom"] as const) {
      expect(transitionMotion({ kind, durationMs: 300 }, 300)).toEqual(STILL);
    }
  });

  it("animates text in and out", () => {
    const d = 4000;
    expect(textMotion({ duration: d }, 0)).toEqual(STILL);
    expect(textMotion({ duration: d, animationIn: "fade" }, 200).opacity).toBe(0.5);
    expect(textMotion({ duration: d, animationOut: "fade" }, d - 100).opacity).toBe(0.25);
    expect(textMotion({ duration: d, animationIn: "pop" }, 0).scale).toBeCloseTo(0.6);
    expect(textMotion({ duration: d, animationIn: "slide-up" }, 0).offsetY).toBeCloseTo(0.08);
    expect(textMotion({ duration: d, animationOut: "slide-up" }, d).offsetY).toBeCloseTo(-0.08);
    expect(textMotion({ duration: d, animationIn: "typewriter" }, TEXT_ANIMATION_MS / 2).reveal).toBe(0.5);
    expect(textMotion({ duration: d, animationIn: "none", animationOut: "pop" }, 2000)).toEqual(STILL);
    expect(textMotion({ duration: 200, animationIn: "fade" }, 50).opacity).toBe(0.5);
  });

  it("reveals text by characters", () => {
    expect(revealText("Hello", 1)).toBe("Hello");
    expect(revealText("Hello", 0.4)).toBe("He");
    expect(revealText("Hello", 0)).toBe("");
  });

  it("picks the caption line holding the latest started word", () => {
    const words = [word("a", 0, 100), word("b", 100, 200), word("c", 300, 400), { ...word("d", 400, 500), pageBreakAfter: true }, word("e", 600, 700)];
    expect(captionLineAt(words, -10, 3)).toEqual({ words: words.slice(0, 3), activeIndex: -1 });
    expect(captionLineAt(words, 150, 3).activeIndex).toBe(1);
    expect(captionLineAt(words, 450, 3)).toEqual({ words: [words[3]], activeIndex: 0 });
    expect(captionLineAt(words, 650, 10)).toEqual({ words: [words[4]], activeIndex: 0 });
    expect(captionLineAt([], 0, 3)).toEqual({ words: [], activeIndex: -1 });
  });

  it("declares chroma key as unsupported", () => {
    expect(SUPPORTED_EFFECTS.chromaKey).toBe(false);
  });
});
