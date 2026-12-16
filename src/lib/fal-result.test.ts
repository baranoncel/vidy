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
