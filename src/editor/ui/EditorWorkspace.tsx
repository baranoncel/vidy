"use client";

import { ChevronLeft, Film, LayoutTemplate, MessageSquareText, Redo2, Text, Undo2, Upload } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { onBeforeAuthRedirect } from "@/auth/before-redirect";
import { useAuthGate } from "@/auth/AuthGate";
import { canRedo, canUndo, deleteItems, projectDurationMs, type Project } from "@/editor/model";
import { stashPut, stashTake } from "@/lib/browser-stash";
import { cn } from "@/lib/utils";
import { Progress } from "@/ui/feedback";
import { DropOverlay, useWindowFileDrag } from "@/ui/file-drop";
import { LogoMark } from "@/ui/logo";
import { AgentPanel } from "./AgentPanel";
import { StylesPanel } from "./StylesPanel";
import { EditorStart, type RecentProject, type StartRequest } from "./EditorStart";
import { ExportButton } from "./ExportButton";
import type { ExportPolicy } from "@/lib/plan-perks";
import { togglePlay } from "./player-ref";
import { Preview } from "./Preview";
import { LOCAL_PROJECT_ID, useEditor, useProject, type ChatMessage } from "./store";
import { splitAtPlayhead, Timeline } from "./Timeline";
import { TranscriptPanel } from "./TranscriptPanel";
import { useAddClip } from "./useAddClip";
import { stageText, UploadStage } from "./UploadStatus";

const AUTOSAVE_MS = 1500;
const CHAT_SAVE_MS = 800;
/** Where a start request waits while Google sign-in leaves the page, and how long it stays valid. */
const START_STASH = "editor-start";
const START_STASH_MAX_AGE_MS = 30 * 60 * 1000;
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

/** Saves the AI conversation with the project, so it is there on any device and after a reload. */
function useChatSync(signedIn: boolean) {
  const messages = useEditor((s) => s.messages);
  const id = useProject().id;
  const lastSaved = useRef<string>("");
  useEffect(() => {
    if (!signedIn || id === LOCAL_PROJECT_ID || id === "loading") return;
    // A reply still being written is saved by the server when the turn ends.
    if (messages.some((m) => m.role === "assistant" && m.text === "")) return;
    const body = JSON.stringify({ messages });
    if (body === lastSaved.current) return;
    const timer = setTimeout(() => {
      fetch(`/api/editor/projects/${id}/chat`, { method: "PUT", headers: { "content-type": "application/json" }, body })
        .then((res) => {
          if (res.ok) lastSaved.current = body;
        })
        .catch(() => undefined);
    }, CHAT_SAVE_MS);
    return () => clearTimeout(timer);
  }, [messages, id, signedIn]);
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
  const { history: latest, messages } = useEditor.getState();
  // Same edits, same conversation: only the id changes.
  useEditor.getState().init({ ...latest.present, id: created.id }, messages);
  useEditor.getState().setSaveState("dirty");
  window.history.replaceState(null, "", `/app/editor/${created.id}`);
  return true;
}

/** The start request waiting on sign-in; saved to the browser if sign-in leaves the page. */
let pendingStart: StartRequest | null = null;
/** The resume check runs once per page load, even though React mounts effects twice in development. */
let resumeChecked = false;

interface EditorWorkspaceProps {
  initial: Project;
  /** The project's saved AI conversation. */
  initialChat?: ChatMessage[];
  signedIn: boolean;
  recent?: RecentProject[];
  /** A request to type into the start screen's prompt box (from a ?prompt= link). */
  startPrompt?: string;
  /** What the user's plan may export: size, length and watermark. */
  exportPolicy: ExportPolicy;
}

export function EditorWorkspace({ initial, initialChat, signedIn: signedInAtLoad, recent = [], startPrompt, exportPolicy }: EditorWorkspaceProps) {
  const { init, history, undo, redo, saveState, edit, setEnsureProject, messages, queued, setQueued } = useEditor();
  const { signedIn: gateSignedIn, requireAuth } = useAuthGate();
  const [started, setStarted] = useState(initial.id !== LOCAL_PROJECT_ID);
  const project = useProject();
  const [tab, setTab] = useState<Tab>("agent");
  const { add, status } = useAddClip();
  const fileInput = useRef<HTMLInputElement>(null);

  // Server props get a new identity on every router refresh (sign-in, dev
  // reloads). Re-initialising then would throw away unsaved edits, so only a
  // different project resets the store.
  useEffect(() => {
    const present = useEditor.getState().history.present;
    if (present.id === initial.id) return;
    // The refresh that follows sign-in can render /app/editor/new again after
    // this tab already saved its project to the account (the address bar then
    // shows that project): keep the saved project and everything in it.
    if (initial.id === LOCAL_PROJECT_ID && present.id !== "loading" && window.location.pathname === `/app/editor/${present.id}`) return;
    init(initial, initialChat);
  }, [init, initial, initialChat]);
  useEffect(() => setEnsureProject(promoteLocalProject), [setEnsureProject]);
  const signedIn = signedInAtLoad || gateSignedIn || project.id !== LOCAL_PROJECT_ID;
  useAutosave(signedIn);
  useChatSync(signedIn);
  useShortcuts();

  // Google sign-in leaves the page: keep the prompt and files that were waiting on it.
  useEffect(
    () =>
      onBeforeAuthRedirect(async () => {
        if (pendingStart) await stashPut(START_STASH, pendingStart);
      }),
    [],
  );

  const loaded = project.id !== "loading";
  const hasMedia = Object.keys(project.assets).length > 0;
  const transcribed = Object.values(project.assets).some((a) => a.transcript && a.transcript.words.length > 0);
  const pending = Object.values(status).filter((s) => s.stage === "uploading" || s.stage === "transcribing" || s.stage === "generating");

  const pickFiles = useCallback(
    (files: FileList | File[] | null) => {
      for (const f of Array.from(files ?? [])) void add(f);
    },
    [add],
  );
  // Anywhere on the workspace: a dropped file goes onto the timeline.
  const dragging = useWindowFileDrag(started || hasMedia || messages.length > 0 ? pickFiles : undefined);

  /** Opens the workspace (the prompt box glides into the chat panel), then adds the files and queues the request. */
  const open = (r: StartRequest) => {
    const show = () =>
      flushSync(() => {
        setStarted(true);
        setQueued({ text: r.text, styleId: r.styleId, templateId: r.templateId, withFiles: r.files.length > 0 });
      });
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (typeof document.startViewTransition === "function" && !reduced) document.startViewTransition(show);
    else show();
    for (const f of r.files) void add(f);
  };

  /** From the start screen: sign in first, over the start screen, so nothing typed or added is lost. */
  const begin = async (r: StartRequest) => {
    if (!signedIn) {
      pendingStart = r;
      const ok = await requireAuth("Create a free account to start. It comes with 500 computational credits.");
      pendingStart = null;
      if (!ok) return;
    }
    open(r);
  };

  // Back from Google sign-in: pick up the request that was waiting on it.
  useEffect(() => {
    if (resumeChecked || !signedInAtLoad || initial.id !== LOCAL_PROJECT_ID) return;
    resumeChecked = true;
    void stashTake<StartRequest>(START_STASH, START_STASH_MAX_AGE_MS).then((r) => {
      if (r && (r.text || r.files.length)) open(r);
    });
    // Runs once per page load; open reads the latest state itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A new project shows the start screen from the first render, so the server HTML carries the agent page.
  if ((loaded || initial.id === LOCAL_PROJECT_ID) && !started && !hasMedia && messages.length === 0) return <EditorStart onStart={(r) => void begin(r)} recent={recent} initialPrompt={startPrompt} />;

  const saveLabel = !signedIn ? "Not saved" : saveState === "saving" ? "Saving..." : saveState === "error" ? "Not saved, retrying" : saveState === "dirty" ? "Unsaved changes" : "Saved";

  return (
    <div className="surface-editor flex h-dvh max-h-full flex-col bg-paper text-ink">
      <DropOverlay show={dragging} title="Drop to add to the timeline" hint="Video and images go on the video track, audio on its own track. Speech is transcribed for the AI editor." kinds={["video", "audio", "image"]} />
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
          <ExportButton policy={exportPolicy} />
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
            {tab === "styles" ? <StylesPanel /> : tab === "agent" ? <AgentPanel ready={transcribed} waiting={pending.some((s) => s.stage === "uploading" || s.stage === "transcribing")} pending={pending} /> : tab === "transcript" ? <TranscriptPanel /> : (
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
                {Object.keys(project.assets).some((id) => id.startsWith("stock-")) ? (
                  <p className="px-1 text-[12px] text-ink-3">
                    Stock footage from{" "}
                    <a href="https://www.pexels.com" target="_blank" rel="noopener noreferrer" className="text-ink-2 underline underline-offset-4 hover:text-ink">
                      Pexels
                    </a>
                    , free to use. Each clip names its creator.
                  </p>
                ) : null}
              </div>
            )}
          </div>
        </aside>

        <main className="relative order-first min-h-0 p-4 lg:order-none">
          {!loaded ? null : hasMedia ? (
            <Preview />
          ) : pending.length ? (
            <UploadStage items={pending} queued={queued !== null || messages.length > 0} />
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
                <span className="text-sm text-ink-3">MP4, MOV or WebM, up to 500 MB on Free and 2 GB on paid plans. Speech is transcribed automatically so the AI editor can cut by what is said.</span>
              </span>
            </button>
          )}
          {pending.length && hasMedia ? (
            <div className="absolute inset-x-4 bottom-4 grid gap-2 rounded-panel border border-line bg-surface/95 p-3 shadow-2 backdrop-blur">
              {pending.map((s, i) => (
                <div key={i} className="grid gap-1.5 text-[13px]">
                  <span className="flex justify-between gap-3">
                    <span className="truncate">{s.name}</span>
                    <span className="tabular text-ink-3">{stageText(s)}</span>
                  </span>
                  <Progress value={s.stage === "uploading" ? s.progress : null} label={stageText(s)} className="[&>div]:bg-signal" />
                </div>
              ))}
            </div>
          ) : null}
          {Object.values(status)
            .filter((s) => s.stage === "error" || s.message)
            .slice(-1)
            .map((s, i) => (
              s.tone === "info" ? (
                <p key={`${s.name}-${s.message}`} role="status" className="notice-fade absolute left-4 top-4 max-w-[min(32rem,calc(100%-2rem))] rounded-control border border-line bg-surface-2 px-3 py-2 text-[13px] text-ink-2 shadow-2">
                  <span className="font-medium text-ink">{s.name}</span>: {s.message}
                </p>
              ) : (
                <p key={i} role="alert" className="absolute left-4 top-4 rounded-control bg-danger-soft px-3 py-2 text-[13px] text-danger">
                  {s.name}: {s.message}
                </p>
              )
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
