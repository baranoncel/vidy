import { describe, expect, it } from "vitest";
import { INFLUENCER_GROUPS, influencerPrompt } from "./influencer";

const defaults = () => Object.fromEntries(INFLUENCER_GROUPS.map((g) => [g.id, g.options[0].value]));

describe("influencerPrompt", () => {
  it("builds a photoreal prompt from the default choices", () => {
    const p = influencerPrompt(defaults());
    expect(p).toMatch(/^photorealistic portrait of an original social media influencer character: a woman in their mid 20s/);
    expect(p).toContain("85mm lens");
    expect(p).toContain("no text, no logos");
  });

  it("uses every chosen option's wording", () => {
    const p = influencerPrompt({ ...defaults(), gender: "man", hair: "buzz", style: "business", detail: "beard", setting: "gym", shot: "selfie" });
    for (const words of ["a man", "a bleached buzz cut", "with a neatly trimmed beard", "a sharp navy suit", "in a bright modern gym", "phone selfie"]) {
      expect(p).toContain(words);
    }
  });

  it("leaves out the detail when None is chosen and never doubles spaces or commas", () => {
    const p = influencerPrompt({ ...defaults(), detail: "none" });
    expect(p).not.toMatch(/ {2}|, ,/);
  });

  it("uses the right article and never repeats wearing", () => {
    const p = influencerPrompt({ ...defaults(), gender: "androgynous", detail: "glasses" });
    expect(p).toContain("an androgynous person");
    expect(p.match(/wearing/g)).toHaveLength(1);
  });

  it("describes a mascot without human attributes", () => {
    const p = influencerPrompt({ ...defaults(), type: "mascot" });
    expect(p).toContain("anthropomorphic capybara mascot");
    expect(p).not.toContain("skin");
    expect(p).not.toContain("85mm");
  });

  it("falls back to the first option for unknown values", () => {
    expect(influencerPrompt({ type: "nope", hair: "<script>" })).toBe(influencerPrompt(defaults()));
  });

  it("keeps option values unique within each group", () => {
    for (const g of INFLUENCER_GROUPS) {
      expect(new Set(g.options.map((o) => o.value)).size).toBe(g.options.length);
    }
  });
});
