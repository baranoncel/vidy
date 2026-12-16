import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { imageSizeOf } = await import("./image-probe");

const fixture = (name: string) => new Uint8Array(readFileSync(path.join(__dirname, "../test-fixtures", name)));

describe("imageSizeOf", () => {
  it("reads a PNG", () => {
    expect(imageSizeOf(fixture("64x48.png"))).toEqual({ width: 64, height: 48 });
  });

  it("reads a JPEG", () => {
    expect(imageSizeOf(fixture("80x60.jpg"))).toEqual({ width: 80, height: 60 });
  });

  it("reads from a header slice, as the range request returns", () => {
    expect(imageSizeOf(fixture("64x48.png").slice(0, 64))).toEqual({ width: 64, height: 48 });
  });

  it("rejects bytes that are not an image", () => {
    expect(() => imageSizeOf(new TextEncoder().encode("not an image"))).toThrow();
  });
});
