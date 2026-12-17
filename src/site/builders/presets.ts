/**
 * Every guided prompt builder: its choices, the prompt they make and the
 * tool link that opens with that prompt. Nothing here runs or charges.
 */
import { AD_GROUPS, AD_MODEL, adDuration, adPrompt } from "./ad";
import { INFLUENCER_GROUPS, INFLUENCER_MODEL, influencerPrompt } from "./influencer";
import type { BuilderChoice, BuilderGroup } from "./types";

export type BuilderPresetId = "influencer" | "ad";

export interface BuilderPreset {
  groups: BuilderGroup[];
  prompt: (choice: BuilderChoice) => string;
  /** The app link that opens the tool prefilled with these choices. */
  href: (choice: BuilderChoice) => string;
  cta: string;
  note: string;
  /** Short facts shown in the tool page hero. */
  badges: string[];
}

const toolLink = (tool: string, query: Record<string, string>) => `/app/tools/${tool}?${new URLSearchParams(query)}`;

export const BUILDER_PRESETS: Record<BuilderPresetId, BuilderPreset> = {
  influencer: {
    groups: INFLUENCER_GROUPS,
    prompt: influencerPrompt,
    href: (c) => toolLink("ai-image-generator", { model: INFLUENCER_MODEL, prompt: influencerPrompt(c), aspect: "4:5", resolution: "2K" }),
    cta: "Create this character",
    note: "Opens the image generator with Nano Banana Pro. The price is shown before you generate.",
    badges: ["Free to design", "Pay only when you generate", "Your own original character"],
  },
  ad: {
    groups: AD_GROUPS,
    prompt: adPrompt,
    href: (c) => toolLink("image-to-video", { model: AD_MODEL, prompt: adPrompt(c), duration: adDuration(c), resolution: "720p", audio: "true" }),
    cta: "Add your product photo",
    note: "Opens image to video with Seedance 2.5. Add your product photo; the price is shown before you generate.",
    badges: ["Free to design", "Your real product in every frame", "Sound included"],
  },
};
