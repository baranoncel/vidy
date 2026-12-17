/**
 * Plan limits the product enforces today, in words for pricing, the paywall
 * and the editor. Only limits the code checks belong here: storage and upload
 * size are not metered per plan, so they are never advertised.
 */
import type { Plan } from "./plans";

/** The short-side label of an export size: 720p, 1080p or 4K. */
export function resolutionLabel(height: number): string {
  return height >= 2160 ? "4K" : `${height}p`;
}

export interface ExportPolicy {
  /** Largest short side of an export, in pixels. */
  maxShortSide: 720 | 1080 | 2160;
  watermark: boolean;
  maxMinutes: number;
}

export function exportPolicy(plan: Plan): ExportPolicy {
  return { maxShortSide: plan.maxExportHeight, watermark: plan.watermark, maxMinutes: plan.maxExportMinutes };
}

/** One line per enforced editor perk, for plan cards and the paywall. */
export function exportPerks(plan: Plan): string[] {
  return [
    plan.watermark ? "Exports carry a small Vidy watermark" : "No watermark on exports",
    `Export up to ${resolutionLabel(plan.maxExportHeight)}`,
    `Videos up to ${plan.maxExportMinutes} minutes long`,
  ];
}

/** Steps the export sizes a plan may pick from, smallest first. */
export const EXPORT_SIZES = [720, 1080, 2160] as const;
export type ExportSize = (typeof EXPORT_SIZES)[number];

/**
 * The render scale that brings a project's short side to `size`. A project
 * smaller than the size is scaled up, so a 1080p timeline can export in 4K.
 */
export function exportScale(project: { width: number; height: number }, size: ExportSize): number {
  const short = Math.min(project.width, project.height);
  return short > 0 ? size / short : 1;
}

/** Even pixel sizes, which H.264 needs. */
export function scaledSize(project: { width: number; height: number }, scale: number): { width: number; height: number } {
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(project.width), height: even(project.height) };
}
