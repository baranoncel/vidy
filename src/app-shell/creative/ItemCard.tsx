"use client";

import { Download, Film, ImageIcon, Play, RotateCcw } from "lucide-react";
import { useEffect, useRef } from "react";
import type { CreativeItem } from "@/lib/creative/planner";
import { Spinner } from "@/ui/feedback";
import { useToolRun } from "../tools/useToolRun";
import { formatCoins } from "./price";
import { creativeModel, creativeModelsFor } from "@/lib/creative/models";
import { itemAspect, runSpecFor } from "./run-spec";
import { VideoPlayer } from "@/ui/player/VideoPlayer";

export interface ItemResult {
  url: string;
}

interface ItemCardProps {
  item: CreativeItem;
  refs: readonly string[];
  coins: number | null;
  /** The finished image a video animates; null until it exists. */
  sourceUrl: string | null;
  sourceTitle: string | null;
  done: ItemResult | null;
  /** Bumped by "Make all": the card starts once its inputs are ready. */
  startToken: number;
  onDone: (url: string) => void;
  /** Switches the model that makes this item. */
  onModel: (model: string) => void;
}

/** One planned image or video: its prompt, price and state, and the run that makes it. */
export function ItemCard({ item, refs, coins, sourceUrl, sourceTitle, done, startToken, onDone, onModel }: ItemCardProps) {
  const { job, error, submitting, run, topUpAndRetry } = useToolRun(runSpecFor(item, refs).toolId);
  const handled = useRef(0);
  const working = submitting || job?.status === "running" || job?.status === "queued";
  const waiting = item.kind === "video" && !sourceUrl;
  const output = done?.url ?? (job?.status === "completed" ? job.outputUrl : null);

  const start = () => {
    const spec = runSpecFor(item, refs, sourceUrl);
    void run(spec.model, spec.values);
  };

  // "Make all": start once per token, as soon as the image to animate exists.
  useEffect(() => {
    if (!startToken || handled.current === startToken || done || working || waiting) return;
    handled.current = startToken;
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- start reads the latest props; the token decides when
  }, [startToken, done, working, waiting]);

  const finished = job?.status === "completed" ? job.outputUrl : null;
  useEffect(() => {
    if (finished) onDone(finished);
  }, [finished, onDone]);

  const Icon = item.kind === "video" ? Film : ImageIcon;
  const choice = creativeModel(item.kind, item.model);
  const aspect = itemAspect(item, refs);
  return (
    <li className="grid content-start gap-3 rounded-feature border border-line bg-surface p-3 shadow-1">
      <div className="relative overflow-hidden rounded-panel bg-surface-2 ring-1 ring-line" style={{ aspectRatio: aspect.replace(":", " / ") }}>
        {output ? (
          item.kind === "video" ? (
            <VideoPlayer src={output} poster={sourceUrl ?? undefined} label={item.title} autoPlay loop muted fit="cover" compact className="size-full" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- generated result on the CDN
            <img src={output} alt={item.title} className="size-full object-cover" />
          )
        ) : item.kind === "video" && sourceUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- the image this video will animate
          <img src={sourceUrl} alt="" className="size-full object-cover opacity-60" />
        ) : (
          <div className="grid size-full place-items-center p-4 text-center">
            <Icon className="size-6 text-ink-3" aria-hidden="true" />
          </div>
        )}
        <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white backdrop-blur">
          <Icon className="size-3" aria-hidden="true" /> {item.kind} · {aspect}
        </span>
        {working ? (
          <div className="absolute inset-0 grid place-items-center bg-black/55 text-sm font-medium text-white backdrop-blur-[2px]">
            <span className="flex items-center gap-2">
              <Spinner /> {item.kind === "video" ? "Animating" : "Generating"}
            </span>
          </div>
        ) : null}
      </div>
      <div className="grid gap-1">
        <p className="font-medium leading-tight">{item.title}</p>
        <p className="line-clamp-3 text-[13px] leading-snug text-ink-3">{item.prompt}</p>
        {item.kind === "video" && sourceTitle ? <p className="text-[12px] text-ink-3">Animates: {sourceTitle}</p> : null}
      </div>
      <label className="grid gap-1">
        <span className="sr-only">Model for {item.title}</span>
        <select
          value={choice.id}
          onChange={(e) => onModel(e.target.value)}
          disabled={working}
          className="h-9 w-full rounded-[8px] border border-line bg-surface-2 px-2.5 text-[13px] font-medium text-ink hover:border-ink-3 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-45"
        >
          {creativeModelsFor(item.kind).map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <span className="text-[12px] leading-snug text-ink-3">{choice.bestFor}</span>
      </label>
      <div className="flex flex-wrap items-center gap-1.5">
        {output ? (
          <>
            <a href={output} target="_blank" rel="noreferrer" download className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-line bg-surface px-2.5 text-[12px] font-medium text-ink-2 hover:border-ink-3 hover:text-ink">
              <Download className="size-3.5" aria-hidden="true" /> Download
            </a>
            <button type="button" onClick={start} disabled={working || waiting} className="inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-medium text-ink-3 hover:bg-surface-2 hover:text-ink disabled:opacity-45">
              <RotateCcw className="size-3.5" aria-hidden="true" /> Again {coins !== null ? <span className="tabular">{formatCoins(coins)}</span> : null}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={start}
            disabled={working || waiting || coins === null}
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-ink px-2.5 text-[12px] font-medium text-ink-inverse hover:bg-ink-2 disabled:opacity-45"
          >
            <Play className="size-3.5" aria-hidden="true" /> {waiting ? "Waits for its image" : "Make"}
            {coins !== null && !waiting ? <span className="tabular opacity-60">{formatCoins(coins)}</span> : null}
          </button>
        )}
      </div>
      {error?.kind === "coins" ? (
        <button type="button" onClick={() => void topUpAndRetry()} className="text-left text-[12px] font-medium text-danger underline underline-offset-4">
          Not enough computational credits. Top up and continue
        </button>
      ) : error?.kind === "message" ? (
        <p className="text-[12px] text-danger">{error.message}</p>
      ) : error?.kind === "fields" ? (
        <p className="text-[12px] text-danger">{Object.values(error.fields).join(" ")}</p>
      ) : job?.status === "failed" ? (
        <p className="text-[12px] text-danger">This one failed. Your computational credits were refunded.</p>
      ) : null}
    </li>
  );
}
