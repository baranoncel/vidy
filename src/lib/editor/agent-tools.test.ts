import { describe, expect, it } from "vitest";
import { addAsset, addItem, createEmptyProject, newMediaItem, parseProject, projectDurationMs, type Project } from "@/editor/model";
import { describeProject, EDITOR_TOOLS, runEditorTool } from "./agent-tools";

const word = (text: string, startMs: number, endMs: number) => ({ text, startMs, endMs, timestampMs: startMs, confidence: null });

function talk(): Project {
  let p = createEmptyProject({ id: "p", name: "Talk" });
  p = addAsset(p, {
    asset: {
      id: "vid",
      kind: "video",
      name: "talk.mp4",
      src: "https://cdn.example.com/talk.mp4",
      durationMs: 10_000,
      width: 1920,
      height: 1080,
      hasAudio: true,
      transcript: { language: "en", words: [word(" Hi", 0, 400), word(" um", 600, 800), word(" welcome", 1000, 1500), word(" back.", 3500, 4000)] },
    },
  });
  return addItem(p, { item: newMediaItem({ assetId: "vid", duration: 10_000, id: "clip" }) });
}

describe("editor agent tools", () => {
  it("every tool has a strict object schema the Responses API accepts", () => {
    for (const t of EDITOR_TOOLS) {
      expect(t.parameters).toMatchObject({ type: "object", additionalProperties: false });
      const props = Object.keys((t.parameters as { properties: object }).properties);
      expect(new Set((t.parameters as { required: string[] }).required)).toEqual(new Set(props));
    }
  });

  it("removes filler words and shortens the video by their span", () => {
    const { project, summary } = runEditorTool(talk(), "remove_filler_words", {});
    expect(summary).toMatch(/^Removed 1 filler word/);
    expect(projectDurationMs(project)).toBe(10_000 - 400);
    expect(() => parseProject(project)).not.toThrow();
  });

  it("cuts words by number", () => {
    const { project } = runEditorTool(talk(), "cut_words", { assetId: "vid", ranges: [{ fromWord: 2, toWord: 3 }] });
    expect(projectDurationMs(project)).toBeLessThan(10_000);
    expect(() => runEditorTool(talk(), "cut_words", { assetId: "vid", ranges: [{ fromWord: 3, toWord: 9 }] })).toThrow(/outside/);
  });

  it("removes long pauses and the silent tail", () => {
    const { project, summary } = runEditorTool(talk(), "remove_silences", { minGapMs: 700, keepMs: 150 });
    expect(summary).toMatch(/^Removed 2 pauses/);
    expect(projectDurationMs(project)).toBe(10_000 - (3350 - 1650) - (10_000 - 4150));
  });

  it("adds word-timed captions with a style and replaces earlier ones", () => {
    const args = { preset: "karaoke", position: "bottom", maxWordsPerLine: 3, color: "#ffffff", highlightColor: "#DFFF1A", fontSize: 60 };
    const once = runEditorTool(talk(), "add_captions", args).project;
    const twice = runEditorTool(once, "add_captions", { ...args, preset: "boxed" }).project;
    const captionTracks = twice.tracks.filter((t) => t.kind === "caption");
    expect(captionTracks).toHaveLength(1);
    expect(captionTracks[0].captionStyle?.preset).toBe("boxed");
    expect(captionTracks[0].items.flatMap((i) => (i.type === "caption" ? i.words : [])).map((x) => x.text.trim())).toEqual(["Hi", "um", "welcome", "back."]);
  });

  it("changes the shape and fills the frame", () => {
    const { project } = runEditorTool(talk(), "set_aspect_ratio", { aspect: "9:16", fit: "cover" });
    expect([project.width, project.height]).toEqual([1080, 1920]);
    expect(project.tracks[0].items[0]).toMatchObject({ fit: "cover" });
  });

  it("adds punch-in zooms by splitting the clip", () => {
    const { project, summary } = runEditorTool(talk(), "zoom_segments", { ranges: [{ startMs: 1000, endMs: 2500, scale: 1.2 }] });
    expect(summary).toBe("Added 1 punch-in zoom");
    const items = project.tracks[0].items;
    expect(items.map((i) => [i.start, i.duration])).toEqual([
      [0, 1000],
      [1000, 1500],
      [2500, 7500],
    ]);
    expect(items[1]).toMatchObject({ transform: { scale: 1.2 } });
    expect(projectDurationMs(project)).toBe(10_000);
  });

  it("re-lays clips at a new speed without overlaps", () => {
    const { project } = runEditorTool(talk(), "set_speed", { speed: 2 });
    expect(projectDurationMs(project)).toBe(5_000);
  });

  it("adds a text overlay and describes the timeline", () => {
    const { project } = runEditorTool(talk(), "add_text", {
      text: "3 tips",
      startMs: 0,
      durationMs: 2000,
      position: "top",
      size: "large",
      color: "#ffffff",
      backgroundColor: null,
      animation: "pop",
    });
    expect(describeProject(project)).toContain('text ');
    expect(describeProject(project)).toContain('"3 tips"');
  });

  it("rejects unknown tools", () => {
    expect(() => runEditorTool(talk(), "nope", {})).toThrow(/Unknown tool/);
  });
});

describe("add_text", () => {
  const text = (value: string, startMs: number, position = "bottom", durationMs = 2500) => ({ text: value, startMs, durationMs, position, size: "medium", color: "#fff", backgroundColor: null, animation: "pop" });

  it("keeps overlapping text at its time on another text track", () => {
    let p = createEmptyProject({ id: "p", name: "t", aspect: "9:16" });
    for (const [value, start] of [["1. a", 0], ["2. b", 2500], ["3. c", 5000], ["4. d", 7500]] as const) p = runEditorTool(p, "add_text", text(value, start)).project;
    p = runEditorTool(p, "add_text", text("Title", 0, "top")).project;
    p = runEditorTool(p, "add_text", text("Save this", 8000, "top", 2000)).project;
    const texts = p.tracks.filter((t) => t.kind === "text").flatMap((t) => t.items);
    const at = (value: string) => texts.find((i) => i.type === "text" && i.text === value)?.start;
    expect(at("Title")).toBe(0);
    expect(at("Save this")).toBe(8000);
    expect(p.tracks.filter((t) => t.kind === "text")).toHaveLength(2);
    expect(projectDurationMs(p)).toBe(10_000);
  });
});
