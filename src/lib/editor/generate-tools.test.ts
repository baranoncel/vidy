import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/tools/run-tool", () => ({ submitToolJob: vi.fn(), ToolInputError: class extends Error {} }));

const clips = [
  { id: 101, duration: 12 },
  { id: 102, duration: 3 },
  { id: 103, duration: 9 },
];
vi.mock("@/lib/stock/pexels", () => ({
  stockConfigured: () => true,
  searchStockVideos: vi.fn(async (_q: string, _o: string, _min: number, skip: Set<number>) => clips.filter((c) => !skip.has(c.id))),
  importStockVideo: vi.fn(async (v: { id: number; duration: number }) => ({
    id: v.id,
    src: `https://cdn.example.com/stock/pexels/${v.id}.mp4`,
    width: 720,
    height: 1280,
    durationMs: v.duration * 1000,
    creator: "Test Creator",
    pageUrl: `https://www.pexels.com/video/${v.id}/`,
  })),
}));

const { createEmptyProject, addAsset, addItem, newMediaItem } = await import("@/editor/model");
const { runGenerateTool } = await import("./generate-tools");
const pexels = await import("@/lib/stock/pexels");

const vertical = () => createEmptyProject({ id: "p1", name: "Test", aspect: "9:16" });
const ctx = () => ({ userId: "u1", started: 0 });

describe("add_stock_video", () => {
  it("places stock clips back to back on the main video track, muted and free", async () => {
    const c = ctx();
    let project = vertical();
    for (const start of [0, 4]) {
      const r = await runGenerateTool(project, "add_stock_video", { query: "morning coffee", start_seconds: start, seconds: 4 }, c);
      expect(r.coins).toBe(0);
      project = r.project;
    }
    const videoTracks = project.tracks.filter((t) => t.kind === "video" && t.items.length);
    expect(videoTracks).toHaveLength(1);
    expect(videoTracks[0].items.map((i) => [i.start, i.duration])).toEqual([
      [0, 4000],
      [4000, 3000],
    ]);
    expect(project.tracks.some((t) => t.kind === "overlay" && t.items.length)).toBe(false);
    expect(Object.keys(project.assets)).toEqual(["stock-101", "stock-102"]);
    expect(videoTracks[0].items.every((i) => "muted" in i && i.muted)).toBe(true);
  });

  it("searches in the canvas orientation and never repeats a clip in one turn", async () => {
    const c = ctx();
    const first = await runGenerateTool(vertical(), "add_stock_video", { query: "city at night", start_seconds: 0, seconds: 3 }, c);
    const second = await runGenerateTool(first.project, "add_stock_video", { query: "city at night", start_seconds: 3, seconds: 3 }, c);
    expect(vi.mocked(pexels.searchStockVideos).mock.lastCall?.[1]).toBe("portrait");
    expect(Object.keys(second.project.assets)).toEqual(["stock-101", "stock-102"]);
  });

  it("covers the user's own footage from an overlay track", async () => {
    let project = addAsset(vertical(), { asset: { id: "upload-1", kind: "video", name: "talk.mp4", src: "https://cdn.example.com/talk.mp4", width: 1080, height: 1920, durationMs: 20_000, hasAudio: true } });
    project = addItem(project, { item: newMediaItem({ assetId: "upload-1", start: 0, duration: 20_000 }) });
    expect(project.tracks.find((t) => t.kind === "video")?.items).toHaveLength(1);
    const r = await runGenerateTool(project, "add_stock_video", { query: "laptop typing", start_seconds: 5, seconds: 3 }, ctx());
    const overlay = r.project.tracks.find((t) => t.kind === "overlay" && t.items.length);
    expect(overlay?.items).toHaveLength(1);
    expect(overlay?.items[0].start).toBe(5000);
  });

  it("rejects an empty search phrase", async () => {
    await expect(runGenerateTool(vertical(), "add_stock_video", { query: "", start_seconds: 0, seconds: 3 }, ctx())).rejects.toThrow();
  });
});
