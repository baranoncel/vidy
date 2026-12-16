import { describe, expect, it } from "vitest";
import { fixture, media, text, track, without } from "./__fixtures__/fixtures";
import { ASPECT_PRESETS, createEmptyProject, parseProject, ProjectValidationError } from "./schema";
import { itemTrackMismatch, projectIssues } from "./validate";

function expectInvalid(input: unknown, fragment: string) {
  try {
    parseProject(input);
  } catch (err) {
    expect(err).toBeInstanceOf(ProjectValidationError);
    expect((err as Error).message).toContain(fragment);
    return;
  }
  throw new Error("expected parseProject to throw");
}

describe("parseProject", () => {
  it("accepts the fixture and round-trips through JSON", () => {
    const p = fixture();
    expect(parseProject(p)).toEqual(p);
    expect(parseProject(JSON.stringify(p))).toEqual(p);
  });

  it("accepts every aspect preset as an empty project", () => {
    for (const key of Object.keys(ASPECT_PRESETS) as (keyof typeof ASPECT_PRESETS)[]) {
      const p = createEmptyProject({ id: "x", aspect: key });
      expect(parseProject(p)).toEqual(p);
      expect([p.width, p.height]).toEqual([ASPECT_PRESETS[key].width, ASPECT_PRESETS[key].height]);
    }
  });

  it("createEmptyProject uses defaults and the id factory", () => {
    const p = createEmptyProject({ idFactory: () => "gen", width: 640, height: 480, fps: 25 });
    expect(p).toMatchObject({ id: "gen", width: 640, height: 480, fps: 25, durationMode: "auto", tracks: [] });
    expect(createEmptyProject().id).toMatch(/[0-9a-f-]{36}/);
  });

  it("rejects malformed JSON strings", () => {
    expectInvalid("{not json", "not valid JSON");
  });

  it("rejects a wrong schemaVersion, fps or odd canvas", () => {
    expectInvalid({ ...fixture(), schemaVersion: 2 }, "schemaVersion");
    expectInvalid({ ...fixture(), fps: 29 }, "fps");
    expectInvalid({ ...fixture(), width: 1919 }, "even");
  });

  it("rejects unknown keys and unsafe src urls", () => {
    expectInvalid({ ...fixture(), extra: 1 }, "extra");
    const p = fixture();
    expectInvalid({ ...p, assets: { ...p.assets, vid: { ...p.assets.vid, src: "javascript:alert(1)" } } }, "assets.vid.src");
  });

  it("requires durationMs for video and audio assets", () => {
    const p = fixture();
    const noDuration = without(p.assets.aud, "durationMs");
    expectInvalid({ ...p, assets: { ...p.assets, aud: noDuration } }, "durationMs is required");
  });

  it("rejects non-integer or negative times and out-of-range values", () => {
    const p = fixture();
    const bad = (item: object) => ({ ...p, tracks: [track("video", "v", [item as never])] });
    expectInvalid(bad(media("m", 0.5, 1000)), "tracks[0].items[0].start");
    expectInvalid(bad(media("m", -1, 1000)), "start");
    expectInvalid(bad(media("m", 0, 0)), "duration");
    expectInvalid(bad(media("m", 0, 1000, { speed: 5 })), "speed");
    expectInvalid(bad(media("m", 0, 1000, { opacity: 2 })), "opacity");
  });

  it("rejects invalid colors and crops that hide everything", () => {
    const p = fixture();
    const x = text("t", 0, 100);
    const badColor = { ...x, style: { ...(x as { style: object }).style, color: "red; x" } };
    expectInvalid({ ...p, tracks: [track("text", "t1", [badColor as never])] }, "CSS color");
    const crop = { ...x, transform: { x: 0, y: 0, scale: 1, rotation: 0, crop: { top: 0, right: 0.5, bottom: 0, left: 0.5 } } };
    expectInvalid({ ...p, tracks: [track("text", "t1", [crop as never])] }, "visible area");
  });

  it("rejects overlapping items within a track", () => {
    const p = fixture();
    expectInvalid({ ...p, tracks: [track("video", "v", [media("a", 0, 1000), media("b", 999, 1000)])] }, "overlaps");
  });

  it("rejects items on incompatible tracks and unknown assets", () => {
    const p = fixture();
    expectInvalid({ ...p, tracks: [track("text", "t", [media("a", 0, 1000)])] }, "cannot hold");
    expectInvalid({ ...p, tracks: [track("video", "v", [media("a", 0, 1000, { assetId: "nope" })])] }, "unknown asset");
  });

  it("rejects clips that run past their source", () => {
    const p = fixture();
    expectInvalid({ ...p, tracks: [track("video", "v", [media("a", 0, 6000, { trimStart: 5000 })])] }, "only 10000 ms");
  });

  it("checks caption style presence, duplicate ids and asset keys", () => {
    const p = fixture();
    const noStyle = without(p.tracks[3], "captionStyle");
    expectInvalid({ ...p, tracks: [noStyle] }, "require captionStyle");
    expectInvalid({ ...p, tracks: [{ ...p.tracks[0], captionStyle: p.tracks[3].captionStyle }] }, "only caption tracks");
    expectInvalid({ ...p, tracks: [p.tracks[0], p.tracks[0]] }, "duplicate track id");
    expectInvalid({ ...p, assets: { ...p.assets, other: p.assets.vid } }, 'must equal its key "other"');
  });

  it("rejects caption words outside their item", () => {
    const p = fixture();
    const cap = { ...p.tracks[3].items[0], duration: 1000 };
    expectInvalid({ ...p, tracks: [{ ...p.tracks[3], items: [cap] }] }, "outside the caption item");
  });

  it("truncates very long issue lists", () => {
    const err = new ProjectValidationError(Array.from({ length: 10 }, (_, i) => `issue ${i}`));
    expect(err.message).toContain("and 2 more");
    expect(err.issues).toHaveLength(10);
  });
});

describe("itemTrackMismatch", () => {
  it("encodes which items fit which tracks", () => {
    expect(itemTrackMismatch("video", "media", "image")).toBeNull();
    expect(itemTrackMismatch("audio", "media", "video")).toBeNull();
    expect(itemTrackMismatch("audio", "media", "image")).toMatch(/cannot hold a image media item/);
    expect(itemTrackMismatch("overlay", "shape", undefined)).toBeNull();
    expect(itemTrackMismatch("overlay", "caption", undefined)).toMatch(/caption item/);
    expect(itemTrackMismatch("text", "text", undefined)).toBeNull();
    expect(itemTrackMismatch("caption", "caption", undefined)).toBeNull();
  });

  it("projectIssues reports duplicate item ids", () => {
    const p = fixture();
    const dup = { ...p, tracks: [p.tracks[0], { ...p.tracks[1], items: [text("c1", 0, 100)] }] };
    expect(projectIssues(dup).map((i) => i.message)).toContain('duplicate item id "c1"');
  });
});
