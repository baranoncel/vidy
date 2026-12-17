"use client";

import { Download, Lock, X } from "lucide-react";
import { useRef, useState } from "react";
import { useAuthGate } from "@/auth/AuthGate";
import { msToFrames, projectDurationMs } from "@/editor/model";
import { VidyComposition } from "@/editor/remotion/Composition";
import { EXPORT_SIZES, exportScale, resolutionLabel, scaledSize, type ExportPolicy, type ExportSize } from "@/lib/plan-perks";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Progress } from "@/ui/feedback";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/overlays";
import { CloudRender } from "./CloudRender";
import { useProject } from "./store";

/** Longest one frame may take to load while exporting. */
const EXPORT_FRAME_TIMEOUT_MS = 120_000;

/** The plan each export size first comes with, for the lock label. */
const SIZE_PLAN: Record<ExportSize, string> = { 720: "Free", 1080: "Starter", 2160: "Creator" };

type ExportState = { kind: "idle" } | { kind: "rendering"; progress: number } | { kind: "done"; url: string; size: number } | { kind: "error"; message: string };

const fileName = (name: string) => `${name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim().slice(0, 80) || "vidy-video"}.mp4`;

/** The size a plan exports at by default: the project's own size, capped by the plan. */
function defaultSize(project: { width: number; height: number }, policy: ExportPolicy): ExportSize {
  const native = Math.min(project.width, project.height);
  const allowed = EXPORT_SIZES.filter((s) => s <= policy.maxShortSide);
  return [...allowed].reverse().find((s) => s <= native) ?? allowed[0];
}

/**
 * Renders the project to an MP4 in this browser (Remotion's web renderer,
 * WebCodecs): the same composition as the preview, no upload, no queue.
 * The plan sets the largest size, the longest video and the watermark.
 */
export function ExportButton({ policy }: { policy: ExportPolicy }) {
  const project = useProject();
  const { openPaywall } = useAuthGate();
  const [state, setState] = useState<ExportState>({ kind: "idle" });
  const [picked, setPicked] = useState<ExportSize | null>(null);
  const abort = useRef<AbortController | null>(null);
  const empty = project.tracks.every((t) => t.items.length === 0);
  const generating = Object.values(project.assets).some((a) => a.generationJobId);
  // Captions asked for with a voiceover arrive after its transcript: wait for them too.
  const captioning = !generating && Object.values(project.assets).some((a) => a.autoCaptions && (a.transcriptJobId || !a.transcript));
  const waiting = generating || captioning;
  const minutes = projectDurationMs(project) / 60_000;
  const tooLong = minutes > policy.maxMinutes;
  const size = picked !== null && picked <= policy.maxShortSide ? picked : defaultSize(project, policy);

  const start = async () => {
    if (tooLong) return;
    const controller = new AbortController();
    abort.current = controller;
    setState({ kind: "rendering", progress: 0 });
    try {
      const scale = exportScale(project, size);
      const out = scaledSize(project, scale);
      const { canRenderMediaOnWeb, renderMediaOnWeb } = await import("@remotion/web-renderer");
      const check = await canRenderMediaOnWeb({ width: out.width, height: out.height, container: "mp4", videoCodec: "h264" });
      if (!check.canRender) {
        setState({ kind: "error", message: `This browser cannot export ${resolutionLabel(size)} video. Try a smaller size or a recent Chrome, Edge or Safari on a computer.` });
        return;
      }
      const props = { project, watermark: policy.watermark };
      const result = await renderMediaOnWeb({
        composition: {
          id: "vidy",
          component: VidyComposition,
          width: project.width,
          height: project.height,
          fps: project.fps,
          durationInFrames: Math.max(1, msToFrames(projectDurationMs(project), project.fps)),
          defaultProps: props,
        },
        inputProps: props,
        scale,
        container: "mp4",
        videoCodec: "h264",
        signal: controller.signal,
        licenseKey: "free-license",
        // Fresh clips (stock or AI footage the agent just added) are fetched cold from the CDN on the first
        // export; Remotion's 30 s default for reading a frame is too short for that.
        delayRenderTimeoutInMilliseconds: EXPORT_FRAME_TIMEOUT_MS,
        onProgress: (p) => setState({ kind: "rendering", progress: p.progress }),
      });
      const blob = await result.getBlob();
      setState({ kind: "done", url: URL.createObjectURL(blob), size: blob.size });
    } catch (err) {
      if (controller.signal.aborted) setState({ kind: "idle" });
      else setState({ kind: "error", message: err instanceof Error ? `Export failed: ${err.message}` : "Export failed." });
    }
  };

  const reset = () => {
    if (state.kind === "done") URL.revokeObjectURL(state.url);
    setState({ kind: "idle" });
  };

  if (state.kind === "rendering") {
    return (
      <div className="flex items-center gap-3">
        <div className="w-40">
          <Progress value={Math.round(state.progress * 100)} label="Exporting" />
        </div>
        <span className="tabular w-10 text-sm text-ink-2">{Math.round(state.progress * 100)}%</span>
        <button type="button" aria-label="Cancel export" onClick={() => abort.current?.abort()} className="grid size-8 place-items-center rounded-control text-ink-3 hover:bg-surface-2 hover:text-ink">
          <X className="size-4" />
        </button>
      </div>
    );
  }
  if (state.kind === "done") {
    return (
      <div className="flex items-center gap-2">
        <Button asChild variant="signal" size="sm">
          <a href={state.url} download={fileName(project.name)}>
            <Download /> Download MP4 ({(state.size / 1_000_000).toFixed(1)} MB)
          </a>
        </Button>
        <button type="button" onClick={reset} className="text-[13px] text-ink-3 hover:text-ink">
          Done
        </button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      {state.kind === "error" ? <span className="max-w-[18rem] truncate text-[12.5px] text-danger" title={state.message}>{state.message}</span> : null}
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="signal" size="sm" disabled={empty || waiting} title={generating ? "Wait for the AI generations to finish" : captioning ? "Wait for the captions to finish" : undefined}>
            <Download /> {generating ? "Generating..." : captioning ? "Captioning..." : "Export"}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="grid w-80 gap-4">
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-[13px] font-semibold">Resolution</legend>
            {EXPORT_SIZES.map((s) => {
              const locked = s > policy.maxShortSide;
              const on = s === size;
              return (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => (locked ? openPaywall("resolution") : setPicked(s))}
                  className={cn(
                    "flex items-center justify-between rounded-[10px] border px-3 py-2 text-left text-[13.5px] transition-colors",
                    on ? "border-signal bg-signal/10 font-semibold" : "border-line hover:border-line-strong",
                  )}
                >
                  <span>{resolutionLabel(s)}</span>
                  {locked ? (
                    <span className="flex items-center gap-1 text-[11.5px] font-semibold text-signal-text">
                      <Lock className="size-3.5" aria-hidden="true" /> {SIZE_PLAN[s]}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </fieldset>
          {policy.watermark ? (
            <div className="flex items-center justify-between gap-3 rounded-[10px] bg-surface-2 px-3 py-2.5 text-[12.5px]">
              <span className="text-ink-2">Exports on the Free plan carry a small Vidy mark.</span>
              <button type="button" onClick={() => openPaywall("watermark")} className="shrink-0 font-semibold text-signal-text hover:underline">
                Remove
              </button>
            </div>
          ) : null}
          {tooLong ? (
            <div className="grid gap-2 rounded-[10px] bg-danger-soft px-3 py-2.5 text-[12.5px] text-danger">
              <span>
                This video is {Math.ceil(minutes)} minutes long. Your plan exports up to {policy.maxMinutes} minutes.
              </span>
              <button type="button" onClick={() => openPaywall("length")} className="w-fit font-semibold underline">
                See plans for longer videos
              </button>
            </div>
          ) : null}
          <Button variant="signal" onClick={() => void start()} disabled={tooLong}>
            <Download /> Export {resolutionLabel(size)} MP4
          </Button>
          {/* Renders on the server instead, with the plan's limits checked there; shown only once cloud rendering is switched on. */}
          <CloudRender projectId={project.id} shortSide={size} disabled={empty || waiting || tooLong} />
        </PopoverContent>
      </Popover>
    </div>
  );
}
