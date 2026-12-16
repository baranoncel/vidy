import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({ prisma: {} }));
const { falRejection } = await import("./jobs");

describe("falRejection", () => {
  it("reads the 422 fal returned for a video sent to speech-to-text (2026-12-16)", () => {
    const err = Object.assign(new Error("ValidationError"), {
      status: 422,
      body: { detail: [{ loc: ["body", "audio_url"], msg: "Unsupported audio format. Supported formats are .mp3, .wav, .m4a, .ogg, .flac, .aac.", type: "unsupported_audio_format" }] },
    });
    expect(falRejection(err)).toEqual({ status: 422, detail: "Unsupported audio format. Supported formats are .mp3, .wav, .m4a, .ogg, .flac, .aac." });
  });
  it("reads a plain string detail", () => {
    expect(falRejection({ status: 400, body: { detail: "Bad image" } })).toEqual({ status: 400, detail: "Bad image" });
  });
  it("retries server errors, timeouts and rate limits", () => {
    for (const status of [500, 502, 408, 429]) expect(falRejection({ status, body: {} })).toBeNull();
  });
  it("retries network errors without a status", () => {
    expect(falRejection(new TypeError("fetch failed"))).toBeNull();
  });
});
