"use client";

import { Download, Maximize2, Play, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import type { StoryboardPlan } from "@/lib/creative/planner";
import { cn } from "@/lib/utils";
import { Spinner } from "@/ui/feedback";
import { lightboxAttrs } from "@/ui/lightbox-attrs";
import { VideoPlayer } from "@/ui/player/VideoPlayer";
import type { RunChoice } from "../tools/RunSettings";
import type { ModelPriceRow } from "../tools/ToolRunner";
import { uploadFile } from "../tools/upload";
import { useToolRun } from "../tools/useToolRun";
import { ANIMATE_TOOL, AnimateDialog } from "./AnimateDialog";
import { FramingSketch } from "./FramingSketch";

type Shot = StoryboardPlan["shots"][number];

interface ShotFrameProps {
  index: number;
  shot: Shot;
  aspect: string;
  /** The drawn frame, once the sheet is cut. */
  panel: { url: string; blob: Blob } | null;
  /** A clip made from this frame earlier, kept with the storyboard. */
  savedClip: string | null;
  prices: ModelPriceRow[];
  /** The text can't change while the sheet is being drawn. */
  locked: boolean;
  onEdit: (patch: Partial<Shot>) => void;
  onClip: (url: string) => void;
}

/** The motion for a frame: what the shot list wrote, or for older plans its action. */
export const motionOf = (shot: Shot) => shot.motion?.trim() || `${shot.action} The action starts at once and keeps moving; slow push in.`;

const ICON_BUTTON = "grid size-8 place-items-center rounded-full bg-black/60 text-white backdrop-blur-md transition-colors hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-signal";
const TEXT = "w-full resize-none rounded-[8px] border border-transparent bg-transparent px-2 py-1 [field-sizing:content] transition-colors hover:border-line focus:border-ink-3 focus:bg-surface focus:outline-none disabled:hover:border-transparent";

/** One shot of the storyboard: its frame (sketch, drawing or clip) with hover actions, and its text edited in place. */
export function ShotFrame({ index, shot, aspect, panel, savedClip, prices, locked, onEdit, onClip }: ShotFrameProps) {
  const { job, error, submitting, run, topUpAndRetry } = useToolRun(ANIMATE_TOOL);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dialog, setDialog] = useState(false);
  const working = uploading || submitting || job?.status === "running" || job?.status === "queued";
  const finished = job?.status === "completed" ? job.outputUrl : null;
  const clip = finished ?? savedClip;
  useEffect(() => {
    if (finished) onClip(finished);
  }, [finished, onClip]);

  const animate = async (choice: RunChoice) => {
    if (!panel) return;
    setUploadError(null);
    setUploading(true);
    try {
      const file = new File([panel.blob], `storyboard-frame-${index + 1}.jpg`, { type: "image/jpeg" });
      const { url: image } = await uploadFile(file, () => {});
      await run(choice.model, { ...choice.values, image });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "The frame could not be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  const label = `Frame ${index + 1}`;
  return (
    <li className="group/shot grid content-start gap-2">
      <div className="stage relative overflow-hidden rounded-panel ring-1 ring-white/10" style={{ aspectRatio: aspect.replace(":", " / ") }}>
        {clip ? (
          <VideoPlayer src={clip} poster={panel?.url} label={`${label}, animated`} autoPlay loop muted fit="cover" compact className="size-full" />
        ) : panel ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL of the cut frame
          <img src={panel.url} alt={`${label}: ${shot.action}`} className="size-full object-cover transition-transform duration-500 group-hover/shot:scale-[1.03]" />
        ) : (
          <div className="grid size-full place-items-center bg-[radial-gradient(circle_at_50%_40%,rgb(255_255_255/0.06),transparent_70%)]">
            <FramingSketch camera={shot.camera} className="h-3/5 w-3/5 text-white/30" />
          </div>
        )}

        <span className="pointer-events-none absolute left-2.5 top-2.5 grid size-7 place-items-center rounded-full bg-black/65 font-mono text-[12px] font-semibold text-white backdrop-blur">{index + 1}</span>

        {panel && !working ? (
          <>
            <div className="absolute right-2.5 top-2.5 flex gap-1.5 opacity-0 transition-opacity duration-200 group-hover/shot:opacity-100 group-focus-within/shot:opacity-100 [@media(hover:none)]:opacity-100">
              <button type="button" aria-label={`Enlarge ${label}`} className={ICON_BUTTON} {...lightboxAttrs(clip ? { kind: "video", src: clip, poster: panel.url, title: label, caption: shot.action } : { kind: "image", src: panel.url, title: label, caption: shot.action })}>
                <Maximize2 className="size-4" aria-hidden="true" />
              </button>
              <a href={clip ?? panel.url} download={clip ? `storyboard-frame-${index + 1}.mp4` : `storyboard-frame-${index + 1}.jpg`} aria-label={clip ? `Download ${label} clip` : `Download ${label}`} className={ICON_BUTTON}>
                <Download className="size-4" aria-hidden="true" />
              </a>
              {clip ? (
                <button type="button" onClick={() => setDialog(true)} aria-label={`Animate ${label} again`} className={ICON_BUTTON}>
                  <RotateCcw className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            {!clip ? (
              <div className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/70 to-transparent p-3 pt-10 opacity-0 transition-opacity duration-200 group-hover/shot:opacity-100 group-focus-within/shot:opacity-100 [@media(hover:none)]:opacity-100">
                <button type="button" onClick={() => setDialog(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-signal px-4 text-[13px] font-semibold text-signal-ink shadow-2 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-white">
                  <Play className="size-3.5 fill-current" aria-hidden="true" /> Animate
                </button>
              </div>
            ) : null}
          </>
        ) : null}

        {working ? (
          <div className="absolute inset-0 grid place-items-center bg-black/60 text-sm font-medium text-white backdrop-blur-[2px]">
            <span className="flex items-center gap-2">
              <Spinner /> {uploading ? "Uploading frame" : "Animating, about a minute"}
            </span>
          </div>
        ) : null}
      </div>

      <div className="grid gap-0.5">
        <input aria-label={`${label} camera`} value={shot.camera} maxLength={120} onChange={(e) => onEdit({ camera: e.target.value })} disabled={locked} className={cn(TEXT, "font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3")} />
        <textarea aria-label={`${label} action`} rows={2} maxLength={400} value={shot.action} onChange={(e) => onEdit({ action: e.target.value })} disabled={locked} className={cn(TEXT, "text-[13.5px] leading-snug text-ink")} />
        <label className="flex items-start gap-1 text-[12.5px] text-ink-3">
          <span className="shrink-0 px-2 py-1 font-medium text-signal-text">Moves</span>
          <textarea aria-label={`${label} motion`} rows={1} maxLength={400} value={shot.motion ?? ""} placeholder="What moves when it is animated" onChange={(e) => onEdit({ motion: e.target.value })} disabled={locked} className={cn(TEXT, "leading-snug")} />
        </label>
      </div>

      {error?.kind === "coins" ? (
        <button type="button" onClick={() => void topUpAndRetry()} className="text-left text-[12px] font-medium text-danger underline underline-offset-4">
          Not enough computational credits. Top up and animate
        </button>
      ) : error?.kind === "message" || error?.kind === "fields" || uploadError ? (
        <p className="text-[12px] text-danger">{uploadError ?? (error?.kind === "message" ? error.message : error?.kind === "fields" ? Object.values(error.fields).join(" ") : "")}</p>
      ) : job?.status === "failed" ? (
        <p className="text-[12px] text-danger">The clip failed. Your computational credits were refunded.</p>
      ) : null}

      {panel && dialog ? <AnimateDialog open={dialog} onOpenChange={setDialog} index={index} frameUrl={panel.url} aspect={aspect} motion={motionOf(shot)} prices={prices} onAnimate={(choice) => void animate(choice)} /> : null}
    </li>
  );
}
