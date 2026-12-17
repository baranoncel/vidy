import { describe, expect, it } from "vitest";
import { fitPlanHistory, MAX_HISTORY_AGENT_CHARS, MAX_PLAN_INPUT_CHARS } from "./plan-input";

const parts = (history: { role: "user" | "agent"; text: string }[], currentJson = "[]") => ({ brief: "A launch for a ceramic mug", references: ["mug front"], history, currentJson });

describe("fitPlanHistory", () => {
  it("keeps short history as it is", () => {
    const h = [{ role: "user" as const, text: "Make a campaign" }, { role: "agent" as const, text: "Here are four images." }];
    expect(fitPlanHistory(parts(h))).toEqual(h);
  });

  it("drops the oldest messages so the whole input stays inside the flat fee's budget", () => {
    const h = Array.from({ length: 24 }, (_, i) => ({ role: i % 2 ? ("agent" as const) : ("user" as const), text: `${i}`.padEnd(3000, "x") }));
    const kept = fitPlanHistory(parts(h))!;
    const total = kept.reduce((n, m) => n + m.text.length, 0);
    expect(total).toBeLessThan(MAX_PLAN_INPUT_CHARS);
    expect(kept.at(-1)!.text.startsWith("23")).toBe(true);
    expect(kept.length).toBeLessThanOrEqual(12);
  });

  it("cuts agent messages to the reply length the plan schema allows", () => {
    const kept = fitPlanHistory(parts([{ role: "agent", text: "y".repeat(3000) }]))!;
    expect(kept[0].text.length).toBe(MAX_HISTORY_AGENT_CHARS);
  });

  it("refuses when the brief and the current plan alone are over budget", () => {
    expect(fitPlanHistory(parts([], "z".repeat(MAX_PLAN_INPUT_CHARS)))).toBeNull();
  });

  it("the largest body the route accepts (brief, 6 refs, 6 full items) always leaves room", () => {
    const item = { id: "img1".padEnd(24, "x"), kind: "image", title: "t".repeat(60), prompt: "p".repeat(1800), aspect: "16:9", from: "f".repeat(24), model: "m".repeat(40) };
    const big = { brief: "b".repeat(3000), references: Array(6).fill("r".repeat(120)), history: [], currentJson: JSON.stringify(Array(6).fill(item)) };
    expect(fitPlanHistory(big)).toEqual([]);
  });
});
