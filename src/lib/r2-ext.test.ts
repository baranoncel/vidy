import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("inferExtFromContentType", () => {
  it("names AAC audio from fal (Sonilo) as m4a, not bin", async () => {
    const { inferExtFromContentType } = await import("./r2");
    expect(inferExtFromContentType("audio/mp4")).toBe("m4a");
    expect(inferExtFromContentType("audio/mp4; codecs=mp4a.40.2")).toBe("m4a");
    expect(inferExtFromContentType("Audio/MPEG")).toBe("mp3");
    expect(inferExtFromContentType("application/x-unknown")).toBe("bin");
  });
});
