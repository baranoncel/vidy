import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
const { costLabel } = await import("./ToolRunner");

describe("costLabel", () => {
  it("never shows a zero price before the file is measured", () => {
    expect(costLabel(0, true)).toBe("Priced by the length of your file");
  });
  it("shows a minimum while files are pending and the price once measured", () => {
    expect(costLabel(1500, true)).toBe("From 1,500 computational credits");
    expect(costLabel(1500, false)).toBe("1,500 computational credits");
  });
  it("says unavailable without a price row", () => {
    expect(costLabel(null, false)).toBe("Unavailable");
  });
});
