import { describe, expect, it } from "vitest";
import { addAsset, addItem, createEmptyProject, newMediaItem, parseProject, type Project } from "@/editor/model";
import { applyEditorStyle, defaultHook, EDITOR_STYLES, getEditorStyle, styleMedia } from "./styles";

const word = (text: string, startMs: number, endMs: number) => ({ text, startMs, endMs, timestampMs: startMs, confidence: null });

function talk(words = [word(" So,", 0, 300), word(" um,", 400, 700), word(" I", 900, 1000), word(" used", 1000, 1300), word(" to", 1300, 1400), word(" edit.", 1400, 1900), word(" Now", 2600, 2900), word(" I", 2900, 3000), word(" just", 3000, 3300), word(" ask.", 3300, 3800)]): Project {
  let p = createEmptyProject({ id: "p", name: "Talk" });
  p = addAsset(p, {
    asset: { id: "vid", kind: "video", name: "talk.mp4", src: "https://cdn.example.com/talk.mp4", durationMs: 12_000, width: 1920, height: 1080, hasAudio: true, transcript: { language: "en", words } },
  });
  return addItem(p, { item: newMediaItem({ assetId: "vid", duration: 12_000, id: "clip" }) });
}

describe("editor styles", () => {
  it("builds the hook from the first sentence without fillers or weak openers", () => {
    expect(defaultHook(talk())).toBe("I used to edit");
  });

  it("caps the hook at five words and returns null without speech", () => {
    const long = talk(["a", "b", "c", "d", "e", "f", "g", "h", "i"].map((t, i) => word(` ${t}`, i * 300, i * 300 + 200)));
    expect(defaultHook(long)?.split(" ")).toHaveLength(5);
    expect(defaultHook(createEmptyProject({ id: "e", name: "Empty" }))).toBeNull();
  });

  it("every style applies to a talking video and leaves a valid project", () => {
    for (const style of EDITOR_STYLES) {
      const { project, steps } = applyEditorStyle(talk(), style);
      expect(steps.length, style.id).toBeGreaterThan(1);
      expect(() => parseProject(project), style.id).not.toThrow();
      const items = project.tracks.flatMap((t) => t.items);
      expect(items.filter((i) => i.type === "caption").length, style.id).toBeGreaterThan(0);
      const hook = items.find((i) => i.type === "text");
      expect(Boolean(hook), style.id).toBe(style.hook);
    }
  });

  it("sets the canvas to the style's shape", () => {
    const { project } = applyEditorStyle(talk(), getEditorStyle("podcast-square")!);
    expect(project.width).toBe(project.height);
  });

  it("does nothing to a project without media", () => {
    const empty = createEmptyProject({ id: "e", name: "Empty" });
    const r = applyEditorStyle(empty, EDITOR_STYLES[0]);
    expect(r.steps).toHaveLength(0);
    expect(r.project).toBe(empty);
  });

  it("has unique ids and a preview in each style's shape", () => {
    expect(new Set(EDITOR_STYLES.map((s) => s.id)).size).toBe(EDITOR_STYLES.length);
    for (const s of EDITOR_STYLES) {
      const m = styleMedia(s);
      expect(m.video).toBe(`https://cdn.vidy.ai/site/editor-styles/${s.id}.mp4`);
      const [w, h] = s.aspect.split(":").map(Number);
      expect(m.width / m.height).toBeCloseTo(w / h, 2);
    }
  });
});
