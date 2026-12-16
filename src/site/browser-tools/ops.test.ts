import { describe, expect, it } from "vitest";
import { FREE_TOOLS } from "@/content/tools/free-tools";
import { codecName, discardMessage, explainError, missingWebCodecs, ToolError, UNSUPPORTED_FILE } from "./errors";
import { gifTimestamps } from "./gif";
import { MAX_GIF_SECONDS, MAX_IMAGE_BYTES, MAX_INPUT_BYTES, OPS, initialOptions, isOpId, maxBytesFor, optionsFor, validate, type SourceInfo } from "./ops";
import { NOT_SMALLER, requiredApis, withCompressionCheck } from "./run";

const VIDEO: SourceInfo = {
  name: "clip.mp4",
  bytes: 1000,
  container: "mp4",
  duration: 10,
  video: { width: 1280, height: 720, codec: "avc", frameRate: 30 },
  audio: { codec: "aac", sampleRate: 48_000, channels: 2 },
};

describe("op registry", () => {
  it("recognises op ids", () => {
    expect(isOpId("trim")).toBe(true);
    expect(isOpId("toString")).toBe(false);
    expect(isOpId("nope")).toBe(false);
  });

  it("backs every free tool page with a known op", () => {
    for (const tool of FREE_TOOLS) {
      expect(tool.runner.kind).toBe("browser");
      if (tool.runner.kind === "browser") expect(isOpId(tool.runner.op), tool.slug).toBe(true);
    }
  });

  it("applies op defaults", () => {
    expect(initialOptions("to-webm").container).toBe("webm");
    expect(initialOptions("extract-audio").audioFormat).toBe("m4a");
    expect(initialOptions("image-convert").imageFormat).toBe("jpg");
  });

  it("limits images and media differently", () => {
    expect(maxBytesFor("image-convert")).toBe(MAX_IMAGE_BYTES);
    expect(maxBytesFor("compress")).toBe(MAX_INPUT_BYTES);
  });

  it("asks only for the WebCodecs pieces each engine uses", () => {
    expect(requiredApis("image-convert")).toEqual([]);
    expect(requiredApis("to-gif")).toEqual(["VideoDecoder"]);
    expect(requiredApis("to-mp3")).toEqual(["AudioDecoder"]);
    expect(requiredApis("trim")).toEqual(["VideoDecoder", "VideoEncoder"]);
    expect(Object.keys(OPS)).toHaveLength(17);
  });
});

describe("optionsFor", () => {
  it("fits time ranges to the new file and keeps other choices", () => {
    const prev = { ...initialOptions("to-gif"), gifWidth: 320 as const, gifStart: 8, start: 4 };
    const next = optionsFor("to-gif", { ...VIDEO, duration: 2.37 }, prev);
    expect(next).toMatchObject({ gifWidth: 320, gifStart: 0, gifLength: 2.3, start: 0, end: null, frameTime: 0 });
  });

  it("caps the default GIF length at 5 seconds", () => {
    expect(optionsFor("to-gif", VIDEO).gifLength).toBe(5);
  });
});

describe("validate", () => {
  const o = initialOptions("trim");

  it("accepts a valid trim and rejects bad ranges", () => {
    expect(validate("trim", { ...o, start: 1, end: 4 }, VIDEO)).toBeNull();
    expect(validate("trim", { ...o, start: 4, end: 4.1 }, VIDEO)).toMatch(/after the start/);
    expect(validate("trim", { ...o, start: 11 }, VIDEO)).toMatch(/inside the video/);
    expect(validate("trim", { ...o, end: 12 }, VIDEO)).toMatch(/after the end of the video/);
  });

  it("rejects audio tools on silent videos and video tools on audio files", () => {
    const silent = { ...VIDEO, audio: null };
    expect(validate("mute", o, silent)).toMatch(/already has no sound/);
    expect(validate("to-mp3", o, silent)).toMatch(/no sound/);
    expect(validate("audio-convert", o, silent)).toMatch(/no sound/);
    expect(validate("crop", o, { ...VIDEO, video: null })).toMatch(/no video track/);
  });

  it("limits GIF length and frame times", () => {
    const g = initialOptions("to-gif");
    expect(validate("to-gif", { ...g, gifLength: MAX_GIF_SECONDS + 1 }, VIDEO)).toMatch(/up to 15 seconds/);
    expect(validate("to-gif", { ...g, gifStart: 10 }, VIDEO)).toMatch(/start inside/);
    expect(validate("frame", { ...g, frameTime: 11 }, VIDEO)).toMatch(/inside the video/);
  });
});

describe("gifTimestamps", () => {
  it("spaces frames evenly at the frame rate", () => {
    expect(gifTimestamps(1, 0.5, 10, 10)).toEqual([1, 1.1, 1.2, 1.3, 1.4]);
    expect(gifTimestamps(1, 3, 10, 10)).toHaveLength(30);
  });

  it("stops at the end of the video and always returns a frame", () => {
    expect(gifTimestamps(9, 5, 10, 10)).toHaveLength(10);
    expect(gifTimestamps(9.99, 5, 10, 10)).toHaveLength(1);
  });
});

describe("errors", () => {
  it("names codecs in plain words", () => {
    expect(codecName("avc")).toBe("H.264");
    expect(codecName("hevc")).toBe("H.265 (HEVC)");
    expect(codecName(null)).toBe("an unknown codec");
  });

  it("explains discarded tracks", () => {
    expect(discardMessage("video", "undecodable_source_codec", "hevc", null)).toMatch(/cannot decode the video .*H\.265/);
    expect(discardMessage("audio", "no_encodable_target_codec", "opus", "aac")).toMatch(/cannot encode AAC sound/);
  });

  it("passes tool errors through and maps library errors", () => {
    expect(explainError(new ToolError("Exact message."))).toBe("Exact message.");
    const unsupported = Object.assign(new Error("x"), { name: "UnsupportedInputFormatError" });
    expect(explainError(unsupported)).toBe(UNSUPPORTED_FILE);
    expect(explainError(new RangeError("Array buffer allocation failed"))).toMatch(/too large/);
    expect(explainError("weird")).toMatch(/Something went wrong/);
  });

  it("detects missing WebCodecs classes", () => {
    const full = { VideoDecoder: class {}, VideoEncoder: class {}, AudioDecoder: class {} };
    expect(missingWebCodecs(full, ["VideoDecoder", "VideoEncoder"])).toBe(false);
    expect(missingWebCodecs({ VideoDecoder: class {} }, ["VideoDecoder", "VideoEncoder"])).toBe(true);
    expect(missingWebCodecs({}, [])).toBe(false);
  });
});

describe("withCompressionCheck", () => {
  const result = (size: number) => ({ blob: new Blob([new Uint8Array(size)]), filename: "x.mp4", kind: "video" as const, info: {}, warnings: [] });

  it("warns when a compressed file is not smaller", () => {
    expect(withCompressionCheck("compress", result(1200), VIDEO).warnings).toEqual([NOT_SMALLER]);
    expect(withCompressionCheck("compress", result(400), VIDEO).warnings).toEqual([]);
  });

  it("leaves other ops alone", () => {
    expect(withCompressionCheck("trim", result(5000), VIDEO).warnings).toEqual([]);
  });
});
