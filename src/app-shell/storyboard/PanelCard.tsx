"use client";

import { Download, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { getFalTool, getToolModel } from "@/lib/tools/fal-tools";
import type { RawModelPrice } from "@/lib/tool-prices";
import { Spinner } from "@/ui/feedback";
import { formatCoins, runCoins } from "../creative/price";
import { uploadFile } from "../tools/upload";
import { useToolRun } from "../tools/useToolRun";
import { VideoPlayer } from "@/ui/player/VideoPlayer";

export const ANIMATE_MODEL = "kling/v4/flash/image-to-video";
const ANIMATE_SECONDS = "5";

interface PanelCardProps {
  index: number;
  /** Object URL of the cut panel. */
  url: string;
  blob: Blob;
  action: string;
  aspect: string;
  prices: readonly RawModelPrice[];
  /** A clip made from this frame earlier, kept with the storyboard. */
  savedClip: string | null;
  onClip: (url: string) => void;
}

/** One cut frame of the sheet: download it, or turn it into a 5 second clip with Kling 4.0 Flash. */
export function PanelCard({ index, url, blob, action, aspect, prices, savedClip, onClip }: PanelCardProps) {
  const { job, error, submitting, run, topUpAndRetry } = useToolRun("image-to-video");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const tool = getFalTool("image-to-video");
  const model = tool ? getToolModel(tool, ANIMATE_MODEL) : null;
  const values = { prompt: action, duration: ANIMATE_SECONDS };
  const coins = model?.slug === ANIMATE_MODEL ? runCoins(prices, model, values) : null;
  const working = uploading || submitting || job?.status === "running" || job?.status === "queued";
  const finished = job?.status === "completed" ? job.outputUrl : null;
  const video = finished ?? savedClip;
  useEffect(() => {
    if (finished) onClip(finished);
  }, [finished, onClip]);

  const animate = async () => {
    setUploadError(null);
    setUploading(true);
    try {
      const file = new File([blob], `storyboard-panel-${index + 1}.jpg`, { type: "image/jpeg" });
      const { url: image } = await uploadFile(file, () => {});
      await run(ANIMATE_MODEL, { ...values, image });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "The frame could not be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <li className="group relative grid gap-2">
      <div className="relative overflow-hidden rounded-panel bg-black ring-1 ring-line" style={{ aspectRatio: aspect.replace(":", " / ") }}>
        {video ? (
          <VideoPlayer src={video} poster={url} label={`Panel ${index + 1}, animated`} autoPlay loop muted fit="cover" compact className="size-full" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL of a cut panel
          <img src={url} alt={`Panel ${index + 1}: ${action}`} className="size-full object-cover" />
        )}
        <span className="absolute left-2 top-2 grid size-6 place-items-center rounded-full bg-black/70 font-mono text-[11px] font-semibold text-white backdrop-blur">{index + 1}</span>
        {working ? (
          <div className="absolute inset-0 grid place-items-center bg-black/55 text-sm font-medium text-white backdrop-blur-[2px]">
            <span className="flex items-center gap-2">
              <Spinner /> {uploading ? "Uploading frame" : "Animating, about a minute"}
            </span>
          </div>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <a
          href={video ?? url}
          download={video ? `storyboard-panel-${index + 1}.mp4` : `storyboard-panel-${index + 1}.jpg`}
          className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-line bg-surface px-2.5 text-[12px] font-medium text-ink-2 transition-colors hover:border-ink-3 hover:text-ink"
        >
          <Download className="size-3.5" aria-hidden="true" /> {video ? "Clip" : "Frame"}
        </a>
        {!video ? (
          <button
            type="button"
            onClick={() => void animate()}
            disabled={working || coins === null}
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-ink px-2.5 text-[12px] font-medium text-ink-inverse transition-colors hover:bg-ink-2 disabled:opacity-45"
          >
            <Play className="size-3.5" aria-hidden="true" /> Animate
            {coins !== null ? <span className="tabular text-ink-inverse/60">{formatCoins(coins)}</span> : null}
          </button>
        ) : null}
      </div>
      {error?.kind === "coins" ? (
        <button type="button" onClick={() => void topUpAndRetry()} className="text-left text-[12px] font-medium text-danger underline underline-offset-4">
          Not enough computational credits. Top up and animate
        </button>
      ) : error?.kind === "message" || uploadError ? (
        <p className="text-[12px] text-danger">{uploadError ?? (error?.kind === "message" ? error.message : "")}</p>
      ) : job?.status === "failed" ? (
        <p className="text-[12px] text-danger">The clip failed. Your computational credits were refunded.</p>
      ) : null}
    </li>
  );
}
