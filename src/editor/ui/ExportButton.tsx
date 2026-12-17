"use client";

import { Download, X } from "lucide-react";
import { useRef, useState } from "react";
import { msToFrames, projectDurationMs } from "@/editor/model";
import { VidyComposition } from "@/editor/remotion/Composition";
import { Button } from "@/ui/button";
import { Progress } from "@/ui/feedback";
import { useProject } from "./store";

/** Longest one frame may take to load while exporting. */
const EXPORT_FRAME_TIMEOUT_MS = 120_000;

type ExportState = { kind: "idle" } | { kind: "rendering"; progress: number } | { kind: "done"; url: string; size: number } | { kind: "error"; message: string };

const fileName = (name: string) => `${name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim().slice(0, 80) || "vidy-video"}.mp4`;

/**
 * Renders the project to an MP4 in this browser (Remotion's web renderer,
 * WebCodecs): the same composition as the preview, no upload, no queue.
 */
export function ExportButton() {
  const project = useProject();
  const [state, setState] = useState<ExportState>({ kind: "idle" });
  const abort = useRef<AbortController | null>(null);
  const empty = project.tracks.every((t) => t.items.length === 0);
  const generating = Object.values(project.assets).some((a) => a.generationJobId);
  // Captions asked for with a voiceover arrive after its transcript: wait for them too.
  const captioning = !generating && Object.values(project.assets).some((a) => a.autoCaptions && (a.transcriptJobId || !a.transcript));
  const waiting = generating || captioning;

  const start = async () => {
    const controller = new AbortController();
    abort.current = controller;
    setState({ kind: "rendering", progress: 0 });
    try {
      const { canRenderMediaOnWeb, renderMediaOnWeb } = await import("@remotion/web-renderer");
      const check = await canRenderMediaOnWeb({ width: project.width, height: project.height, container: "mp4", videoCodec: "h264" });
      if (!check.canRender) {
        setState({ kind: "error", message: "This browser cannot export video. Use a recent Chrome, Edge or Safari on a computer." });
        return;
      }
      const result = await renderMediaOnWeb({
        composition: {
          id: "vidy",
          component: VidyComposition,
          width: project.width,
          height: project.height,
          fps: project.fps,
          durationInFrames: Math.max(1, msToFrames(projectDurationMs(project), project.fps)),
          defaultProps: { project },
        },
        inputProps: { project },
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
      <Button variant="signal" size="sm" onClick={() => void start()} disabled={empty || waiting} title={generating ? "Wait for the AI generations to finish" : captioning ? "Wait for the captions to finish" : undefined}>
        <Download /> {generating ? "Generating..." : captioning ? "Captioning..." : "Export"}
      </Button>
    </div>
  );
}
