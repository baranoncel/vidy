"use client";

import { Cloud, Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { RenderStatusBody } from "@/app/api/editor/renders/[renderId]/route";
import { Button } from "@/ui/button";
import { Progress } from "@/ui/feedback";
import { LOCAL_PROJECT_ID } from "./store";

/** Cloud rendering stays hidden until the server side is switched on. */
export const CLOUD_RENDER_ENABLED = process.env.NEXT_PUBLIC_CLOUD_RENDER === "1";

const POLL_MS = 3000;

type CloudState =
  | { kind: "idle" }
  | { kind: "starting" }
  | { kind: "running"; renderId: string; progress: number }
  | { kind: "done"; url: string; bytes: number | null }
  | { kind: "error"; message: string };

interface CloudRenderProps {
  projectId: string;
  /** Short side in pixels the user picked: 720, 1080 or 2160. */
  shortSide: number;
  /** Disabled while the project still has generations or captions pending. */
  disabled?: boolean;
}

const messageOf = async (res: Response, fallback: string) => {
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  return body?.error ?? fallback;
};

/**
 * A secondary export path: the server renders the saved project on Cloud Run
 * with the plan's size and watermark, and this polls until the file is ready.
 * The browser export stays the default; this is for long or large videos.
 */
export function CloudRender({ projectId, shortSide, disabled }: CloudRenderProps) {
  const [state, setState] = useState<CloudState>({ kind: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const renderId = state.kind === "running" ? state.renderId : null;

  useEffect(() => {
    if (!renderId) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/editor/renders/${renderId}`, { cache: "no-store" });
        if (!res.ok) throw new Error(await messageOf(res, "Could not check the render."));
        const body = (await res.json()) as RenderStatusBody;
        if (cancelled) return;
        if (body.status === "done" && body.outputUrl) return setState({ kind: "done", url: body.outputUrl, bytes: body.bytes });
        if (body.status === "failed") return setState({ kind: "error", message: body.error ?? "The cloud render failed." });
        setState({ kind: "running", renderId, progress: body.progress });
      } catch (err) {
        if (cancelled) return;
        return setState({ kind: "error", message: err instanceof Error ? err.message : "Could not check the render." });
      }
      timer.current = setTimeout(() => void poll(), POLL_MS);
    };
    timer.current = setTimeout(() => void poll(), POLL_MS);
    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [renderId]);

  if (!CLOUD_RENDER_ENABLED || projectId === LOCAL_PROJECT_ID) return null;

  const start = async () => {
    setState({ kind: "starting" });
    try {
      const res = await fetch(`/api/editor/projects/${projectId}/render`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ shortSide }),
      });
      if (!res.ok) return setState({ kind: "error", message: await messageOf(res, "Could not start the cloud render.") });
      const body = (await res.json()) as { renderId: string };
      setState({ kind: "running", renderId: body.renderId, progress: 0 });
    } catch {
      setState({ kind: "error", message: "Could not reach the server. Check your connection." });
    }
  };

  if (state.kind === "running" || state.kind === "starting") {
    const progress = state.kind === "running" ? state.progress : 0;
    return (
      <div className="flex flex-col gap-1.5">
        <Progress value={progress} label="Rendering in the cloud" />
        <span className="tabular text-[12.5px] text-ink-3">
          {state.kind === "starting" ? "Starting the render..." : `Rendering in the cloud, ${Math.round(progress * 100)}%. You can keep editing.`}
        </span>
      </div>
    );
  }
  if (state.kind === "done") {
    return (
      <div className="flex items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <a href={state.url} download>
            <Download /> Download cloud render{state.bytes ? ` (${(state.bytes / 1_000_000).toFixed(1)} MB)` : ""}
          </a>
        </Button>
        <button type="button" onClick={() => setState({ kind: "idle" })} className="text-[13px] text-ink-3 hover:text-ink">
          Done
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <Button variant="ghost" size="sm" onClick={() => void start()} disabled={disabled} title="Render the saved project on our servers">
        <Cloud /> Render in the cloud
      </Button>
      {state.kind === "error" ? <span className="text-[12.5px] text-danger">{state.message}</span> : null}
    </div>
  );
}
