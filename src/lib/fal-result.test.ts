import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { extractOutputUrl, unwrapFalResult } = await import("./fal");

// The exact shape fal's queue client returned for a real bria job on 2026-12-16.
const queued = {
  data: { image: { url: "https://v3b.fal.media/files/b/0ab6a2f3/out.png", width: 512, height: 512, content_type: "image/png" } },
  requestId: "01a27e3d-4032-7542-849f-912cb458875d",
};

describe("unwrapFalResult", () => {
  it("returns the model output from a queue result", () => {
    expect(unwrapFalResult(queued)).toBe(queued.data);
  });
  it("lets the output URL be found, as it is for webhook payloads", () => {
    expect(extractOutputUrl(queued)).toBeNull();
    expect(extractOutputUrl(unwrapFalResult(queued))).toBe(queued.data.image.url);
  });
  it("leaves an already unwrapped payload alone", () => {
    expect(unwrapFalResult(queued.data)).toBe(queued.data);
  });
  it("keeps a transcript whose model output has its own data key", () => {
    const payload = { text: "", words: [], data: "x" };
    expect(unwrapFalResult(payload)).toBe(payload);
  });
});

describe("extractOutputUrl", () => {
  // Shapes from the stored output schemas of each endpoint (src/lib/tools/fal-schemas).
  const kling = { video: { url: "https://f/dubbed.mp4" }, audio: { url: "https://f/sound.mp3" } };

  it("takes the video first by default", () => {
    expect(extractOutputUrl(kling)).toBe("https://f/dubbed.mp4");
  });
  it("takes the audio when the tool shows audio (Kling video to audio returns both)", () => {
    expect(extractOutputUrl(kling, "audio")).toBe("https://f/sound.mp3");
  });
  it("reads a list of audio files (Mirelo SFX 2.0)", () => {
    expect(extractOutputUrl({ audio: [{ url: "https://f/1.mp3" }, { url: "https://f/2.mp3" }], model: "sfx-2.0" }, "audio")).toBe("https://f/1.mp3");
  });
  it("falls back to another kind when the preferred one is missing", () => {
    expect(extractOutputUrl({ video: { url: "https://f/v.mp4" }, audio: null }, "audio")).toBe("https://f/v.mp4");
  });
  it("still reads images, image lists and frames", () => {
    expect(extractOutputUrl({ images: [{ url: "https://f/a.png" }] })).toBe("https://f/a.png");
    expect(extractOutputUrl({ frames: [{ url: "https://f/f.png" }] })).toBe("https://f/f.png");
  });
});

describe("providerRefusal", async () => {
  const { providerRefusal } = await import("./fal");
  it("flags fal refusing the account", () => {
    for (const status of [401, 402, 403, 429]) expect(providerRefusal({ status, body: { detail: "User is locked. Reason: Exhausted balance." } })).toBe(status);
  });
  it("leaves request errors and unknown errors alone", () => {
    expect(providerRefusal({ status: 422, body: { detail: "bad input" } })).toBeNull();
    expect(providerRefusal(new Error("network"))).toBeNull();
    expect(providerRefusal(null)).toBeNull();
  });
});
