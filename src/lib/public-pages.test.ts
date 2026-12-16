import { describe, expect, it } from "vitest";
import { allPublicPages } from "./public-pages";

describe("public pages", () => {
  const pages = allPublicPages();

  it("lists every path once", () => {
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
  });

  it.each(pages.map((p) => [p.path, p] as const))("%s has a search-sized title and description", (path, p) => {
    const title = path === "/" ? p.title : `${p.title} | Vidy`;
    expect(title.length).toBeLessThanOrEqual(65);
    expect(p.description.length).toBeGreaterThanOrEqual(110);
    expect(p.description.length).toBeLessThanOrEqual(160);
  });
});
