import { AGENT_TOOLS } from "./agents";
import { AI_AUDIO_TOOLS } from "./ai-audio";
import { AI_IMAGE_TOOLS } from "./ai-image";
import { AI_VIDEO_TOOLS } from "./ai-video";
import { FREE_TOOLS } from "./free-tools";
import { GENERATION_TOOLS } from "./generation";
import { PHOTO_LIGHT_ANGLE_TOOLS } from "./photo-light-angle";
import { STUDIO_TOOLS } from "./studios";
import { SUBTITLE_TOOLS } from "./subtitles";
import { VIDEO_TRANSFORM_TOOLS } from "./video-transform";
import { TOOL_CATEGORIES, type ToolCategoryId, type ToolPage } from "./types";

export * from "./types";

export const ALL_TOOLS: ToolPage[] = [...AGENT_TOOLS, ...STUDIO_TOOLS, ...GENERATION_TOOLS, ...AI_VIDEO_TOOLS, ...VIDEO_TRANSFORM_TOOLS, ...AI_IMAGE_TOOLS, ...PHOTO_LIGHT_ANGLE_TOOLS, ...AI_AUDIO_TOOLS, ...SUBTITLE_TOOLS, ...FREE_TOOLS];

/** Only tools that work end to end are published anywhere. */
export const LIVE_TOOLS: ToolPage[] = ALL_TOOLS.filter((t) => t.status === "live");

export function getLiveTool(slug: string): ToolPage | null {
  return LIVE_TOOLS.find((t) => t.slug === slug) ?? null;
}

export function liveToolsByCategory(): { category: (typeof TOOL_CATEGORIES)[number]; tools: ToolPage[] }[] {
  return TOOL_CATEGORIES.map((category) => ({ category, tools: LIVE_TOOLS.filter((t) => t.category === category.id) })).filter(
    (g) => g.tools.length > 0,
  );
}

export function relatedLiveTools(tool: ToolPage): ToolPage[] {
  return tool.related.map((slug) => getLiveTool(slug)).filter((t): t is ToolPage => t !== null);
}

export function toolsInCategory(id: ToolCategoryId): ToolPage[] {
  return LIVE_TOOLS.filter((t) => t.category === id);
}

/**
 * Tools shown inside the app. Live tools always; planned ones only when
 * VIDY_SHOW_PLANNED=1, so they can be tested end to end before launch.
 */
export function appFalTools(): (ToolPage & { runner: { kind: "fal"; toolId: string } })[] {
  const showPlanned = process.env.VIDY_SHOW_PLANNED === "1";
  return ALL_TOOLS.filter(
    (t): t is ToolPage & { runner: { kind: "fal"; toolId: string } } => t.runner.kind === "fal" && (t.status === "live" || showPlanned),
  );
}
