import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps relative paths", () => {
    expect(safeNext("/pricing?plan=sub_starter")).toBe("/pricing?plan=sub_starter");
  });
  it.each(["https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)", "", null, undefined, "/x\nSet-Cookie"])("rejects %s", (v) => {
    expect(safeNext(v as string)).toBe("/app");
  });
});
