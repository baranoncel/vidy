"use client";

import { ChevronLeft, Film, LayoutTemplate, MessageSquareText, Redo2, Text, Undo2, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { flushSync } from "react-dom";
import { canRedo, canUndo, deleteItems, projectDurationMs, type Project } from "@/editor/model";
import { cn } from "@/lib/utils";
import { Progress } from "@/ui/feedback";
import { LogoMark } from "@/ui/logo";
import { AgentPanel } from "./AgentPanel";
import { StylesPanel } from "./StylesPanel";
import { EditorStart, type RecentProject, type StartRequest } from "./EditorStart";
import { ExportButton } from "./ExportButton";
import { togglePlay } from "./player-ref";
import { Preview } from "./Preview";
import { LOCAL_PROJECT_ID, useEditor, useProject } from "./store";
import { splitAtPlayhead, Timeline } from "./Timeline";
import { TranscriptPanel } from "./TranscriptPanel";
import { useAddClip } from "./useAddClip";

const AUTOSAVE_MS = 1500;
const ACCEPT = "video/mp4,video/quicktime,video/webm,audio/mpeg,audio/mp4,audio/wav,audio/x-m4a,image/png,image/jpeg,image/webp";

type Tab = "agent" | "styles" | "transcript" | "media";

function useAutosave(signedIn: boolean) {
  const project = useProject();
  const { saveState, setSaveState } = useEditor();
  const first = useRef(true);
  useEffect(() => {
    if (first.current || !signedIn) {
      first.current = false;
      return;
    }
    if (saveState !== "dirty") return;
    const timer = setTimeout(async () => {
      setSaveState("saving");
      try {
        const res = await fetch(`/api/editor/projects/${project.id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ project }) });
        setSaveState(res.ok ? (useEditor.getState().history.present === project ? "saved" : "dirty") : "error");
      } catch {
        setSaveState("error");
      }
    }, AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [project, saveState, setSaveState, signedIn]);
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable=true]")) return;
      const { undo, redo, edit, selection, currentMs } = useEditor.getState();
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      } else if (e.key.toLowerCase() === "s" && !mod) {
        edit("Split", (p) => splitAtPlayhead(p, selection, currentMs));
      } else if ((e.key === "Backspace" || e.key === "Delete") && selection.length) {
        edit("Delete", (p) => deleteItems(p, { ids: selection, ripple: true }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

let promoting: Promise<boolean> | null = null;

/**
 * Creates the server copy of a local project once the visitor has an account,
 * keeping every edit so far. Calls that overlap share one request, so the
 * project is never created twice.
 */
function promoteLocalProject(): Promise<boolean> {
  promoting ??= createServerCopy().finally(() => {
    promoting = null;
  });
  return promoting;
}

async function createServerCopy(): Promise<boolean> {
  const { history } = useEditor.getState();
  if (history.present.id !== LOCAL_PROJECT_ID) return true;
  const res = await fetch("/api/editor/projects", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: history.present.name }) });
  if (!res.ok) return false;
  const { project: created } = (await res.json()) as { project: Project };
  const present = useEditor.getState().history.present;
  useEditor.getState().init({ ...present, id: created.id });
  useEditor.getState().setSaveState("dirty");
  window.history.replaceState(null, "", `/app/editor/${created.id}`);
  return true;
}

export function EditorWorkspace({ initial, signedIn: signedInAtLoad, recent = [] }: { initial: Project; signedIn: boolean; recent?: RecentProject[] }) {
  const { init, history, undo, redo, saveState, edit, setEnsureProject, messages, setQueued } = useEditor();
  const [started, setStarted] = useState(initial.id !== LOCAL_PROJECT_ID);
  const project = useProject();
  const [tab, setTab] = useState<Tab>("agent");
  const [dragging, setDragging] = useState(false);
  const { add, status } = useAddClip();
  const fileInput = useRef<HTMLInputElement>(null);

  // Server props get a new identity on every router refresh (sign-in, dev
  // reloads). Re-initialising then would throw away unsaved edits, so only a
  // different project resets the store.
  useEffect(() => {
    if (useEditor.getState().history.present.id !== initial.id) init(initial);
  }, [init, initial]);
  useEffect(() => setEnsureProject(promoteLocalProject), [setEnsureProject]);
  const signedIn = signedInAtLoad || project.id !== LOCAL_PROJECT_ID;
  useAutosave(signedIn);
  useShortcuts();

  const loaded = project.id !== "loading";
  const hasMedia = Object.keys(project.assets).length > 0;
  const transcribed = Object.values(project.assets).some((a) => a.transcript && a.transcript.words.length > 0);
  const pending = Object.values(status).filter((s) => s.stage === "uploading" || s.stage === "transcribing" || s.stage === "generating");

  const pickFiles = (files: FileList | null) => {
    for (const f of Array.from(files ?? [])) void add(f);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    pickFiles(e.dataTransfer.files);
  };

  /** From the start screen: open the workspace (the prompt box glides into the chat panel), then add the files and queue the request. */
  const begin = (r: StartRequest) => {
    const open = () =>
      flushSync(() => {
        setStarted(true);
        setQueued({ text: r.text, styleId: r.styleId, withFiles: r.files.length > 0 });
      });
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (typeof document.startViewTransition === "function" && !reduced) document.startViewTransition(open);
    else open();
    for (const f of r.files) void add(f);
  };

  if (loaded && !started && !hasMedia && messages.length === 0) return <EditorStart onStart={begin} recent={recent} />;

  const saveLabel = !signedIn ? "Not saved" : saveState === "saving" ? "Saving..." : saveState === "error" ? "Not saved, retrying" : saveState === "dirty" ? "Unsaved changes" : "Saved";

  return (
    <div className="surface-editor flex h-dvh flex-col bg-paper text-ink" onDragOver={(e) => (e.preventDefault(), setDragging(true))} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-2 sm:gap-3 sm:px-3">
        <Link href="/app/editor" className="flex items-center gap-1 rounded-control px-1.5 py-1 text-ink-3 hover:text-ink" aria-label="All projects">
          <ChevronLeft className="size-4" />
          <LogoMark className="size-6" />
        </Link>
        <label htmlFor="project-name" className="sr-only">
          Project name
        </label>
        <input
          id="project-name"
          value={project.name}
          maxLength={200}
          onChange={(e) => edit("Rename", (p) => ({ ...p, name: e.target.value }), "rename")}
          className="w-full min-w-0 max-w-56 flex-1 rounded-control bg-transparent px-2 py-1 text-sm font-medium outline-none hover:bg-surface-2 focus:bg-surface-2 sm:flex-none"
        />
        <span className="hidden whitespace-nowrap text-[12px] text-ink-3 sm:inline" aria-live="polite">
          {saveLabel}
        </span>
        <div className="flex shrink-0 items-center gap-0.5 sm:ml-2">
          <button type="button" onClick={undo} disabled={!canUndo(history)} aria-label="Undo" title="Undo (Cmd+Z)" className="grid size-8 place-items-center rounded-control text-ink-2 hover:bg-surface-2 disabled:opacity-35">
            <Undo2 className="size-4" />
          </button>
          <button type="button" onClick={redo} disabled={!canRedo(history)} aria-label="Redo" title="Redo (Cmd+Shift+Z)" className="grid size-8 place-items-center rounded-control text-ink-2 hover:bg-surface-2 disabled:opacity-35">
            <Redo2 className="size-4" />
          </button>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-3">
          <span className="tabular hidden text-[12px] text-ink-3 md:inline">
            {project.width}x{project.height} · {(projectDurationMs(project) / 1000).toFixed(1)} s
          </span>
          <ExportButton />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[38%_minmax(0,1fr)_13rem] lg:grid-cols-[24rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)_minmax(12rem,34%)]">
        <aside className="flex min-h-0 flex-col border-b border-line lg:row-span-2 lg:border-b-0 lg:border-r">
          <div role="tablist" aria-label="Panels" className="flex shrink-0 gap-1 border-b border-line p-1.5">
            {(
              [
                ["agent", "AI editor", MessageSquareText],
                ["styles", "Styles", LayoutTemplate],
                ["transcript", "Transcript", Text],
                ["media", "Media", Film],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn("flex flex-1 items-center justify-center gap-1.5 rounded-control py-2 text-[13px] font-medium transition-colors", tab === id ? "bg-surface-3 text-ink" : "text-ink-3 hover:text-ink")}
              >
                <Icon className="size-3.5" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 [&>*]:h-full">
            {tab === "styles" ? <StylesPanel /> : tab === "agent" ? <AgentPanel ready={transcribed} waiting={pending.some((s) => s.stage === "uploading" || s.stage === "transcribing")} /> : tab === "transcript" ? <TranscriptPanel /> : (
              <div className="grid content-start gap-3 overflow-y-auto p-4">
                <button type="button" onClick={() => fileInput.current?.click()} className="flex items-center justify-center gap-2 rounded-panel border border-dashed border-line-strong p-5 text-sm text-ink-2 hover:border-signal hover:text-ink">
                  <Upload className="size-4" aria-hidden="true" /> Add video, audio or image
                </button>
                <ul className="grid gap-2">
                  {Object.values(project.assets).map((a) => (
                    <li key={a.id} className="rounded-panel border border-line bg-surface p-3 text-[13px]">
                      <p className="truncate font-medium">{a.name}</p>
                      <p className="text-ink-3">
                        {a.kind}
                        {a.durationMs ? `, ${(a.durationMs / 1000).toFixed(1)} s` : ""}
                        {a.transcript ? `, transcript ready` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </aside>

        <main className="relative order-first min-h-0 p-4 lg:order-none">
          {!loaded ? null : hasMedia ? (
            <Preview />
          ) : (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className={cn(
                "grid h-full w-full place-items-center rounded-feature border-2 border-dashed border-line-strong bg-surface/40 p-8 text-center transition-colors hover:border-signal",
                dragging && "border-signal bg-signal/5",
              )}
            >
              <span className="grid max-w-sm justify-items-center gap-3">
                <span className="grid size-14 place-items-center rounded-full bg-signal text-signal-ink">
                  <Upload className="size-6" aria-hidden="true" />
                </span>
                <span className="h3">Drop a video to start</span>
                <span className="text-sm text-ink-3">MP4, MOV or WebM up to 2 GB. Speech is transcribed automatically so the AI editor can cut by what is said.</span>
              </span>
            </button>
          )}
          {pending.length ? (
            <div className="absolute inset-x-4 bottom-4 grid gap-2 rounded-panel border border-line bg-surface/95 p-3 shadow-2 backdrop-blur">
              {pending.map((s, i) => (
                <div key={i} className="grid gap-1.5 text-[13px]">
                  <span className="flex justify-between gap-3">
                    <span className="truncate">{s.name}</span>
                    <span className="text-ink-3">{s.stage === "uploading" ? "Uploading" : s.stage === "generating" ? "Generating with AI" : "Transcribing speech"}</span>
                  </span>
                  <Progress value={s.stage === "uploading" ? Math.round(s.progress * 100) : null} label={s.stage} />
                </div>
              ))}
            </div>
          ) : null}
          {Object.values(status)
            .filter((s) => s.stage === "error" || s.message)
            .slice(-1)
            .map((s, i) => (
              <p key={i} role="alert" className="absolute left-4 top-4 rounded-control bg-danger-soft px-3 py-2 text-[13px] text-danger">
                {s.name}: {s.message}
              </p>
            ))}
        </main>

        <div className="min-h-0 lg:col-start-2">
          <Timeline />
        </div>
      </div>
      <input ref={fileInput} type="file" accept={ACCEPT} multiple className="sr-only" onChange={(e) => (pickFiles(e.target.files), (e.target.value = ""))} />
    </div>
  );
}
