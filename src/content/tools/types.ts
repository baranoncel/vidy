import type { FaqItem, HowToStep } from "@/lib/seo";

export type ToolCategoryId = "agents" | "ai-video" | "ai-image" | "ai-audio" | "subtitles" | "editing" | "convert" | "record";

export type ToolRunner =
  | { kind: "fal"; toolId: string }
  | { kind: "agent-edit" }
  | { kind: "agent-generate" }
  | { kind: "editor"; intent: string }
  | { kind: "browser"; op: string }
  /** A guided prompt builder that opens a fal tool with the prompt it composed. */
  | { kind: "builder"; preset: "influencer" | "ad"; toolId: string }
  | { kind: "record"; mode: "screen" | "webcam" | "voice" | "teleprompter" }
  /** A guided studio in the app with its own page, such as the storyboard or the creative agent. */
  | { kind: "studio"; path: "/app/storyboard" | "/app/creative" };

export interface ToolPage {
  slug: string;
  /** Short name for menus and cards. */
  name: string;
  category: ToolCategoryId;
  /**
   * live: the runner works end to end and has been tested; the page is
   * rendered, listed and in the sitemap. planned: nothing is published.
   */
  status: "live" | "planned";
  runner: ToolRunner;
  /** <title> without the brand suffix. Keep under 58 characters. */
  title: string;
  /** Meta description, 120 to 160 characters. */
  description: string;
  h1: string;
  tagline: string;
  intro: string[];
  steps: [HowToStep, HowToStep, HowToStep];
  highlights: { title: string; text: string }[];
  /** Who it is for and what they make with it. */
  useCases?: { title: string; text: string }[];
  faq: FaqItem[];
  related: string[];
  /** For a feature page: the slugs of its method pages, shown as ways to start. */
  methods?: string[];
}

export interface ToolCategory {
  id: ToolCategoryId;
  name: string;
  blurb: string;
}

export const TOOL_CATEGORIES: ToolCategory[] = [
  { id: "agents", name: "AI agents", blurb: "Describe the result. The agent plans the steps, runs them and shows its work." },
  { id: "ai-video", name: "AI video", blurb: "Generate, animate, lip-sync and upscale video." },
  { id: "ai-image", name: "AI image", blurb: "Create and edit images for thumbnails, ads and scenes." },
  { id: "ai-audio", name: "AI audio", blurb: "Voiceovers, music, sound effects and noise removal." },
  { id: "subtitles", name: "Subtitles and transcripts", blurb: "Turn speech into text, captions and subtitle files." },
  { id: "editing", name: "Video editing", blurb: "Trim, cut, resize and finish videos in the browser." },
  { id: "convert", name: "Convert and compress", blurb: "Change formats and sizes without uploading anything." },
  { id: "record", name: "Record", blurb: "Record your screen, camera and voice." },
];
