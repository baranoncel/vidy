"use client";

import { ArrowRight, Download, RotateCcw } from "lucide-react";
import { Button } from "@/ui/button";
import { Notice } from "@/ui/feedback";
import { formatBytes, formatTime, sizeChange } from "./format";
import type { ToolResult } from "./run";
import { useObjectUrl } from "./useObjectUrl";
import { AudioPlayer } from "@/ui/player/AudioPlayer";
import { VideoPlayer } from "@/ui/player/VideoPlayer";

interface ResultPanelProps {
  result: ToolResult;
  inputBytes: number;
  onAgain: () => void;
  onReset: () => void;
}

function describe(result: ToolResult): string {
  const { width, height, duration, hasAudio } = result.info;
  const parts = [width && height ? `${width}x${height}` : null, duration ? formatTime(duration) : null];
  if (result.kind === "video") parts.push(hasAudio ? "with sound" : "no sound");
  return parts.filter(Boolean).join(" · ");
}

export function ResultPanel({ result, inputBytes, onAgain, onReset }: ResultPanelProps) {
  const url = useObjectUrl(result.blob);
  const change = sizeChange(inputBytes, result.blob.size);
  const smaller = change.endsWith("smaller");

  return (
    <div className="grid gap-5" data-testid="tool-result">
      <div className="overflow-hidden rounded-panel bg-black ring-1 ring-white/10">
        {url && result.kind === "video" ? (
          <VideoPlayer src={url} label={`Result: ${result.filename}`} videoClassName="mx-auto max-h-[22rem]" />
        ) : null}
        {url && result.kind === "audio" ? (
          <div className="grid gap-3 p-5">
            <AudioBars />
            <AudioPlayer src={url} label={result.filename} className="border-white/10 bg-white/5 text-white [&_.text-ink-3]:text-white/60" />
          </div>
        ) : null}
        {url && result.kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL of the result
          <img src={url} alt={`Result: ${result.filename}`} width={result.info.width} height={result.info.height} className="checkerboard mx-auto block h-auto max-h-[22rem] w-auto max-w-full object-contain" />
        ) : null}
      </div>

      <div className="flex items-center gap-4 rounded-panel border border-line bg-paper/60 px-4 py-3">
        <dl className="grid gap-0.5">
          <dt className="tabular text-[11px] uppercase tracking-[0.08em] text-ink-3">Before</dt>
          <dd className="tabular whitespace-nowrap text-lg text-ink-2">{formatBytes(inputBytes)}</dd>
        </dl>
        <ArrowRight className="mt-4 size-4 shrink-0 text-ink-3" aria-hidden="true" />
        <dl className="grid min-w-0 gap-0.5">
          <dt className="tabular text-[11px] uppercase tracking-[0.08em] text-ink-3">After</dt>
          <dd className="tabular flex flex-wrap items-baseline gap-x-2 text-lg font-semibold text-ink">
            <span className="whitespace-nowrap">{formatBytes(result.blob.size)}</span>
            {change ? <span className={smaller ? "text-sm font-medium text-signal-text" : "text-sm font-medium text-ink-3"}>{change}</span> : null}
          </dd>
        </dl>
      </div>
      <p className="-mt-2 break-words text-[13px] leading-relaxed text-ink-3">
        <span className="font-medium text-ink-2">{result.filename}</span>
        {describe(result) ? <> · {describe(result)}</> : null}
      </p>

      {result.warnings.map((w) => (
        <Notice key={w} tone="warning">
          {w}
        </Notice>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        {url ? (
          <Button asChild size="xl" variant="signal" className="grow sm:grow-0">
            <a href={url} download={result.filename}>
              <Download /> Download {result.filename.split(".").pop()?.toUpperCase()}
            </a>
          </Button>
        ) : null}
        <Button size="lg" variant="ghost" onClick={onAgain}>
          Change settings
        </Button>
        <Button size="lg" variant="ghost" onClick={onReset}>
          <RotateCcw /> New file
        </Button>
      </div>
    </div>
  );
}

const BARS = [0.35, 0.6, 0.9, 0.5, 0.75, 1, 0.65, 0.4, 0.8, 0.55, 0.95, 0.45, 0.7, 0.3, 0.85, 0.6, 0.4, 0.75, 0.5, 0.9, 0.35, 0.65, 0.8, 0.45];

function AudioBars() {
  return (
    <div aria-hidden="true" className="flex h-16 items-center justify-center gap-1">
      {BARS.map((h, i) => (
        <span key={i} className="w-1.5 rounded-full bg-signal/80" style={{ height: `${h * 100}%` }} />
      ))}
    </div>
  );
}
