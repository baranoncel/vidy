import { describe, expect, it } from "vitest";
import { acquireStreamSlot, openStreams } from "./stream-slots";

describe("acquireStreamSlot", () => {
  it("caps open streams per user and frees a slot on release", () => {
    const releases = Array.from({ length: 3 }, () => acquireStreamSlot("u1", 3));
    expect(releases.every(Boolean)).toBe(true);
    expect(acquireStreamSlot("u1", 3)).toBeNull();
    expect(acquireStreamSlot("u2", 3)).not.toBeNull();
    releases[0]!();
    expect(openStreams("u1")).toBe(2);
    expect(acquireStreamSlot("u1", 3)).not.toBeNull();
  });

  it("ignores a second release of the same slot", () => {
    const release = acquireStreamSlot("u3", 2)!;
    acquireStreamSlot("u3", 2);
    release();
    release();
    expect(openStreams("u3")).toBe(1);
  });
});
