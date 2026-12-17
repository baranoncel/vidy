import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { plainText, turnBudgetUsd } = await import("./agent");

describe("editor agent turn budget", () => {
  it("leaves half of a small balance for the generations the turn starts", () => {
    expect(turnBudgetUsd(0.4, 0.05, 0.2)).toBeCloseTo(0.1);
  });
  it("uses the full turn maximum when the balance is large", () => {
    expect(turnBudgetUsd(0.4, 0.05, 50)).toBeCloseTo(0.4);
  });
  it("still allows one round when half the balance is less than a round", () => {
    expect(turnBudgetUsd(0.4, 0.05, 0.08)).toBeCloseTo(0.05);
  });
  it("refuses when the balance cannot pay one round", () => {
    expect(turnBudgetUsd(0.4, 0.05, 0.04)).toBeNull();
  });
});

describe("agent replies", () => {
  it("strips markdown marks the chat would show raw", () => {
    expect(plainText(" Add credits in **Billing** or use `fade`. ")).toBe("Add credits in Billing or use fade.");
  });
});

describe("out of credits", async () => {
  const { outOfCreditsMessage } = await import("./generate-tools");
  it("steers a video beat to an image and states the numbers", () => {
    const m = outOfCreditsMessage("video", { required: 2350, balance: 149 });
    expect(m).toMatch(/2350/);
    expect(m).toMatch(/149/);
    expect(m).toMatch(/generate_image/);
  });
  it("tells the agent to finish when audio is unaffordable", () => {
    expect(outOfCreditsMessage("music", { required: 300, balance: 20 })).toMatch(/Finish with what is already on the timeline/);
  });
});
