import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/r2", () => ({ existsInR2: vi.fn(), putToR2: vi.fn(), publicUrlFor: (k: string) => `https://cdn.example.com/${k}` }));
const { creatorName } = await import("./pexels");

describe("creatorName", () => {
  it("drops emoji and flags", () => {
    expect(creatorName("Anna Zviahina \u{1F1FA}\u{1F1E6}")).toBe("Anna Zviahina");
    expect(creatorName("Mike ❤️ Smith")).toBe("Mike Smith");
  });
  it("falls back when nothing is left", () => {
    expect(creatorName("\u{1F3A5}")).toBe("Pexels creator");
    expect(creatorName(undefined)).toBe("Pexels creator");
  });
});

describe("rankByDescription", async () => {
  const { rankByDescription } = await import("./pexels");
  const v = (slug: string) => ({ url: `https://www.pexels.com/video/${slug}/` });

  it("puts clips that show the searched subject first", () => {
    const ranked = rankByDescription([v("a-person-holding-a-lollipop-8964151"), v("honey-bee-on-a-yellow-flower-123"), v("bees-in-a-hive-456")], "bee on flower");
    expect(ranked.map((x) => x.url.split("/")[4])).toEqual(["honey-bee-on-a-yellow-flower-123", "bees-in-a-hive-456", "a-person-holding-a-lollipop-8964151"]);
  });

  it("keeps Pexels' order when nothing matches", () => {
    const list = [v("one-1"), v("two-2"), v("three-3")];
    expect(rankByDescription(list, "octopus")).toEqual(list);
  });
});
