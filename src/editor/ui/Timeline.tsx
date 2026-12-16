"use client";

import { AudioLines, Captions, Film, Image as ImageIcon, Minus, Plus, Scissors, Trash2, Type } from "lucide-react";
import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { deleteItems, moveItem, projectDurationMs, splitItem, type Item, type Project, type Track } from "@/editor/model";
import { itemEnd } from "@/editor/model/time";
import { cn } from "@/lib/utils";
import { seekTo } from "./player-ref";
import { useEditor, useProject } from "./store";

const LABEL_W = 132;
const ROW_H = 46;

const TRACK_STYLE: Record<Track["kind"], { icon: typeof Film; bar: string }> = {
  video: { icon: Film, bar: "bg-track-video/85 border-track-video" },
  audio: { icon: AudioLines, bar: "bg-track-audio/85 border-track-audio" },
  text: { icon: Type, bar: "bg-track-text/85 border-track-text" },
  caption: { icon: Captions, bar: "bg-track-caption/85 border-track-caption" },
  overlay: { icon: ImageIcon, bar: "bg-track-overlay/85 border-track-overlay" },
};

export const fmtTime = (ms: number) => {
  const s = Math.max(0, ms) / 1000;
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
};

function itemLabel(project: Project, item: Item): string {
  switch (item.type) {
    case "media":
      return project.assets[item.assetId]?.name ?? "Clip";
    case "text":
      return item.text;
    case "caption":
      return item.words.map((w) => w.text).join("").trim();
    case "shape":
      return "Shape";
  }
}

/** The ruler step in seconds that keeps labels at least ~70 px apart. */
function rulerStep(zoom: number): number {
  for (const step of [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300]) if (step * zoom >= 70) return step;
  return 600;
}

/** Splits the selected clips (or every clip under the playhead) at the playhead. */
export function splitAtPlayhead(project: Project, selection: string[], at: number): Project {
  const targets = project.tracks
    .filter((t) => !t.locked)
    .flatMap((t) => t.items)
    .filter((i) => i.start < at && itemEnd(i) > at && (selection.length === 0 || selection.includes(i.id)));
  return targets.reduce((p, i) => splitItem(p, { itemId: i.id, at: Math.round(at) }), project);
}

export function Timeline() {
  const project = useProject();
  const { selection, currentMs, zoom, select, edit, setZoom } = useEditor();
  const lanes = useRef<HTMLDivElement>(null);
  const total = Math.max(projectDurationMs(project), 1000);
  const width = (total / 1000) * zoom + 240;
  const step = rulerStep(zoom);
  const ticks = Array.from({ length: Math.ceil(total / 1000 / step) + 2 }, (_, i) => i * step);

  const msAt = (clientX: number) => {
    const el = lanes.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.max(0, ((clientX - rect.left + el.scrollLeft - LABEL_W) / zoom) * 1000);
  };

  const onLanePointerDown = (e: ReactPointerEvent) => {
    if ((e.target as HTMLElement).closest("[data-item]")) return;
    seekTo(Math.min(total, msAt(e.clientX)), project.fps);
    select([]);
  };

  const startDrag = (e: ReactPointerEvent, item: Item, track: Track) => {
    e.stopPropagation();
    select(e.shiftKey ? [...new Set([...selection, item.id])] : [item.id]);
    if (track.locked || e.button !== 0) return;
    const startX = e.clientX;
    const origin = item.start;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const delta = ((ev.clientX - startX) / zoom) * 1000;
      if (Math.abs(ev.clientX - startX) < 3) return;
      edit("Move", (p) => moveItem(p, { itemId: item.id, start: Math.max(0, Math.round(origin + delta)) }), `move-${item.id}`);
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  };

  const split = () => edit("Split", (p) => splitAtPlayhead(p, selection, currentMs));
  const remove = () => selection.length && edit("Delete", (p) => deleteItems(p, { ids: selection, ripple: true }));

  return (
    <section aria-label="Timeline" className="flex min-h-0 flex-col border-t border-line bg-surface/60">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-3 text-sm">
        <span className="tabular text-ink-2">
          {fmtTime(currentMs)} <span className="text-ink-3">/ {fmtTime(projectDurationMs(project))}</span>
        </span>
        <div className="ml-3 flex items-center gap-1">
          <button type="button" onClick={split} className="inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 text-ink-2 hover:bg-surface-2 hover:text-ink" title="Split at playhead (S)">
            <Scissors className="size-4" aria-hidden="true" /> Split
          </button>
          <button type="button" onClick={remove} disabled={!selection.length} className="inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 text-ink-2 hover:bg-surface-2 hover:text-ink disabled:opacity-40" title="Delete (Backspace)">
            <Trash2 className="size-4" aria-hidden="true" /> Delete
          </button>
        </div>
        <div className="ml-auto flex items-center gap-1 text-ink-3">
          <button type="button" aria-label="Zoom out" onClick={() => setZoom(zoom / 1.4)} className="grid size-8 place-items-center rounded-control hover:bg-surface-2 hover:text-ink">
            <Minus className="size-4" />
          </button>
          <button type="button" aria-label="Zoom in" onClick={() => setZoom(zoom * 1.4)} className="grid size-8 place-items-center rounded-control hover:bg-surface-2 hover:text-ink">
            <Plus className="size-4" />
          </button>
        </div>
      </div>
      <div ref={lanes} className="relative min-h-0 flex-1 overflow-auto" onPointerDown={onLanePointerDown}>
        <div className="relative" style={{ width: width + LABEL_W }}>
          <div className="sticky top-0 z-20 flex h-7 border-b border-line bg-surface">
            <div className="sticky left-0 z-10 shrink-0 bg-surface" style={{ width: LABEL_W }} />
            <div className="relative flex-1">
              {ticks.map((t) => (
                <span key={t} className="tabular absolute top-1.5 -translate-x-1/2 text-[10px] text-ink-3" style={{ left: t * zoom }}>
                  {fmtTime(t * 1000).replace(/\.0$/, "")}
                </span>
              ))}
            </div>
          </div>
          {project.tracks.length === 0 ? (
            <p className="p-6 text-sm text-ink-3" style={{ marginLeft: LABEL_W }}>
              Add a video to start. Its clips, captions and text appear here.
            </p>
          ) : (
            [...project.tracks].reverse().map((track) => {
              const style = TRACK_STYLE[track.kind];
              return (
                <div key={track.id} className="flex border-b border-line/70" style={{ height: ROW_H }}>
                  <div className="sticky left-0 z-10 flex shrink-0 items-center gap-2 border-r border-line bg-surface px-3 text-[13px] text-ink-2" style={{ width: LABEL_W }}>
                    <style.icon className="size-3.5 text-ink-3" aria-hidden="true" />
                    <span className="truncate">{track.name}</span>
                  </div>
                  <div className="relative flex-1">
                    {track.items.map((item) => {
                      const selected = selection.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-item
                          onPointerDown={(e) => startDrag(e, item, track)}
                          className={cn(
                            "absolute top-1.5 bottom-1.5 overflow-hidden rounded-[7px] border px-2 text-left text-[11.5px] font-medium text-black/85 transition-shadow",
                            style.bar,
                            selected ? "ring-2 ring-signal ring-offset-1 ring-offset-paper" : "hover:brightness-110",
                          )}
                          style={{ left: (item.start / 1000) * zoom, width: Math.max(4, (item.duration / 1000) * zoom - 1) }}
                          aria-pressed={selected}
                          aria-label={`${track.name}: ${itemLabel(project, item).slice(0, 60)}, ${fmtTime(item.start)} to ${fmtTime(itemEnd(item))}`}
                        >
                          <span className="block truncate leading-[30px]">{itemLabel(project, item)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
          <div aria-hidden="true" className="pointer-events-none absolute top-0 bottom-0 z-30 w-px bg-signal" style={{ left: LABEL_W + (currentMs / 1000) * zoom }}>
            <span className="absolute -top-0 -left-[5px] block size-[11px] rotate-45 rounded-[2px] bg-signal" />
          </div>
        </div>
      </div>
    </section>
  );
}
