/**
 * What a cloud render of one project may be, decided on the server from the
 * user's plan. The client only asks for a size; the plan caps it, the plan
 * alone decides the watermark, and the plan's length limit is checked against
 * the saved project, so nothing the browser sends can lift a limit.
 */
import { z } from "zod";
import { EXPORT_SIZES, exportPolicy, exportScale, scaledSize, type ExportSize } from "../plan-perks";
import type { Plan } from "../plans";

export const RenderRequestSchema = z.object({
  shortSide: z.union([z.literal(720), z.literal(1080), z.literal(2160)]),
});
export type RenderRequest = z.infer<typeof RenderRequestSchema>;

export type RenderDecision =
  | { ok: true; shortSide: ExportSize; scale: number; width: number; height: number; watermark: boolean }
  | { ok: false; status: 400 | 403; code: "empty_project" | "size_not_in_plan" | "too_long"; message: string };

interface ProjectShape {
  width: number;
  height: number;
  durationMs: number;
}

export function decideRender(plan: Plan, project: ProjectShape, request: RenderRequest): RenderDecision {
  const policy = exportPolicy(plan);
  if (project.durationMs <= 0) {
    return { ok: false, status: 400, code: "empty_project", message: "Add something to the timeline before rendering." };
  }
  if (request.shortSide > policy.maxShortSide) {
    return { ok: false, status: 403, code: "size_not_in_plan", message: `Your plan renders up to ${policy.maxShortSide}p. Pick a smaller size or upgrade.` };
  }
  if (project.durationMs > policy.maxMinutes * 60_000) {
    return { ok: false, status: 403, code: "too_long", message: `Your plan renders videos up to ${policy.maxMinutes} minutes long.` };
  }
  const shortSide = EXPORT_SIZES.find((s) => s === request.shortSide)!;
  const scale = exportScale(project, shortSide);
  const out = scaledSize(project, scale);
  return { ok: true, shortSide, scale, width: out.width, height: out.height, watermark: policy.watermark };
}

/** Where a render's files live: under the owner's own prefix, so callbacks can't point elsewhere. */
export function renderKeys(userId: string, renderId: string) {
  const base = `users/${userId}/renders/${renderId}`;
  return { input: `${base}/input.json`, output: `${base}/output.mp4` };
}

/** A render still counts as running for this long; after it, a silent job is treated as failed. */
export const RENDER_STALE_MS = 70 * 60_000;
