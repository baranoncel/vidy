"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { cutSourceRanges, sourceRangesToTimeline, type Asset, type Project } from "@/editor/model";
import { dropSlivers } from "@/lib/editor/agent-tools";
import { decodeEnvelope } from "@/lib/editor/envelope";
import { spokenWords, wordSpan } from "@/lib/editor/transcript";
import { cn } from "@/lib/utils";
import { seekTo } from "./player-ref";
import { useEditor, useProject } from "./store";

interface WordView {
  index: number;
  text: string;
  /** Where the word plays on the timeline, or null once it has been cut. */
  at: number | null;
}

function wordViews(project: Project, asset: Asset): WordView[] {
  const words = spokenWords(asset.transcript?.words ?? []);
  return words.map((w, index) => {
    const hit = sourceRangesToTimeline(project, asset.id, [{ startMs: w.startMs, endMs: Math.max(w.endMs, w.startMs + 1) }]);
    return { index, text: w.text.trim(), at: hit.length ? hit[0].startMs : null };
  });
}

/** Text-based editing: the transcript is the video. Select words and delete them to cut them out. */
export function TranscriptPanel() {
  const project = useProject();
  const { currentMs, edit } = useEditor();
  const [range, setRange] = useState<{ asset: string; from: number; to: number } | null>(null);
  const assets = Object.values(project.assets).filter((a) => a.transcript && a.transcript.words.length);

  if (assets.length === 0) {
    return <p className="p-4 text-sm text-ink-3">The transcript appears here once your video is transcribed. Click a word to jump to it; select words and delete them to cut them out.</p>;
  }

  const pick = (asset: string, index: number, shift: boolean) => {
    if (shift && range && range.asset === asset) setRange({ asset, from: Math.min(range.from, index), to: Math.max(range.to, index) });
    else setRange({ asset, from: index, to: index });
  };

  const removeSelection = () => {
    if (!range) return;
    const asset = project.assets[range.asset];
    const words = spokenWords(asset.transcript!.words);
    // Same clean cut as the AI editor: between words, in the quietest spot, with no sliver left over.
    edit("Cut words", (p) => {
      const a = p.assets[asset.id];
      const ctx = { durationMs: a?.durationMs, envelope: decodeEnvelope(a?.envelope) };
      return dropSlivers(cutSourceRanges(p, { assetId: asset.id, ranges: [wordSpan(words, range.from, range.to, ctx)] }));
    });
    setRange(null);
  };

  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-line px-4 text-[12.5px] text-ink-3">
        <span>{range ? `${range.to - range.from + 1} word${range.to === range.from ? "" : "s"} selected. Shift-click to extend.` : "Click a word to jump. Shift-click to select."}</span>
        <button
          type="button"
          onClick={removeSelection}
          disabled={!range}
          className="inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 font-medium text-ink-2 hover:bg-surface-2 hover:text-ink disabled:opacity-40"
        >
          <Trash2 className="size-3.5" aria-hidden="true" /> Delete words
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {assets.map((asset) => (
          <article key={asset.id} className="grid gap-2">
            {assets.length > 1 ? <h3 className="eyebrow">{asset.name}</h3> : null}
            <p className="text-[15px] leading-8">
              {wordViews(project, asset).map((w) => {
                const playing = w.at !== null && Math.abs(currentMs - w.at) < 250;
                const selected = range?.asset === asset.id && w.index >= range.from && w.index <= range.to;
                return (
                  <span key={w.index}>
                    <button
                      type="button"
                      onClick={(e) => {
                        pick(asset.id, w.index, e.shiftKey);
                        if (w.at !== null) seekTo(w.at, project.fps);
                      }}
                      className={cn(
                        "rounded-[4px] px-0.5 transition-colors",
                        w.at === null ? "text-ink-3/60 line-through" : "text-ink-2 hover:bg-surface-3 hover:text-ink",
                        playing && "bg-signal/25 text-ink",
                        selected && "bg-signal text-signal-ink",
                      )}
                    >
                      {w.text}
                    </button>{" "}
                  </span>
                );
              })}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
