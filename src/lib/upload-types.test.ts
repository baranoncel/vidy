import { describe, expect, it } from "vitest";
import { isUploadExt, uploadExtFor, UPLOAD_TYPES } from "./upload-types";

describe("upload types", () => {
  it("only maps to image, video and audio types", () => {
    for (const type of Object.values(UPLOAD_TYPES)) expect(type).toMatch(/^(image|video|audio)\//);
  });
  it("never accepts types a browser would render as a page", () => {
    for (const ext of ["html", "htm", "svg", "xml", "js", "pdf", "bin"]) expect(isUploadExt(ext)).toBe(false);
  });
  it("prefers the MIME type over the name", () => {
    expect(uploadExtFor({ name: "clip.txt", type: "video/mp4" })).toBe("mp4");
  });
  it("falls back to the name when the type is empty", () => {
    expect(uploadExtFor({ name: "Voice.M4A", type: "" })).toBe("m4a");
  });
  it("maps legacy audio MIME types", () => {
    expect(uploadExtFor({ name: "a", type: "audio/x-wav" })).toBe("wav");
  });
  it("rejects anything else", () => {
    expect(uploadExtFor({ name: "page.html", type: "text/html" })).toBeNull();
    expect(uploadExtFor({ name: "icon.svg", type: "image/svg+xml" })).toBeNull();
  });
  it("ignores inherited object keys", () => {
    expect(isUploadExt("constructor")).toBe(false);
  });
});

describe("uploadLimitBytes", async () => {
  const { formatUploadLimit, MAX_UPLOAD_BYTES, uploadLimitBytes } = await import("./upload-types");
  it("is the plan's MiB, capped at the 2 GB ceiling", () => {
    expect(uploadLimitBytes(500)).toBe(500 * 1024 ** 2);
    expect(uploadLimitBytes(10_000)).toBe(MAX_UPLOAD_BYTES);
  });
  it("formats for the error message", () => {
    expect(formatUploadLimit(500 * 1024 ** 2)).toBe("500 MB");
    expect(formatUploadLimit(MAX_UPLOAD_BYTES)).toBe("2 GB");
  });
});
