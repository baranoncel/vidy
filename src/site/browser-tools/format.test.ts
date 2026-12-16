import { describe, expect, it } from "vitest";
import { formatBytes, formatTime, outputFilename, sizeChange } from "./format";

describe("formatBytes", () => {
  it("formats bytes, kilobytes, megabytes and gigabytes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(1100)).toBe("1.07 KB");
    expect(formatBytes(25_418_026)).toBe("24.2 MB");
    expect(formatBytes(2 * 1024 ** 3)).toBe("2 GB");
  });

  it("treats invalid input as zero", () => {
    expect(formatBytes(-1)).toBe("0 B");
    expect(formatBytes(Number.NaN)).toBe("0 B");
  });
});

describe("formatTime", () => {
  it("formats minutes, seconds and tenths", () => {
    expect(formatTime(0)).toBe("0:00.0");
    expect(formatTime(5.04)).toBe("0:05.0");
    expect(formatTime(65.25)).toBe("1:05.2");
  });

  it("adds hours for long media", () => {
    expect(formatTime(3725)).toBe("1:02:05.0");
  });
});

describe("sizeChange", () => {
  it("describes a smaller output as a percentage", () => {
    expect(sizeChange(1000, 380)).toBe("62% smaller");
  });

  it("describes a larger output", () => {
    expect(sizeChange(1000, 1400)).toBe("40% larger");
    expect(sizeChange(1000, 3500)).toBe("3.5x larger");
  });

  it("says when the size barely changed, and nothing for empty input", () => {
    expect(sizeChange(1000, 1005)).toBe("about the same size");
    expect(sizeChange(0, 10)).toBe("");
  });
});

describe("outputFilename", () => {
  it("replaces the extension and adds the suffix", () => {
    expect(outputFilename("My Clip (1).mov", "trimmed", "mp4")).toBe("My Clip (1)-trimmed.mp4");
    expect(outputFilename("clip.webm", "", "mp4")).toBe("clip.mp4");
  });

  it("strips path separators and reserved characters", () => {
    expect(outputFilename('../a/b:c*d?"e<f>g|.mp4', "", "gif")).toBe("..abcdefg.gif");
  });

  it("falls back to a default name and caps the length", () => {
    expect(outputFilename(".mp4", "audio", "m4a")).toBe("vidy-audio.m4a");
    expect(outputFilename(`${"x".repeat(200)}.mp4`, "", "mp4")).toHaveLength(84);
  });
});
