"use client";

import { ArrowUp, AudioLines, Captions, Check, CircleAlert, Clapperboard, Film, Mic, Music, Scissors, Smartphone, Undo2, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useSWRConfig } from "swr";
import { parseProject } from "@/editor/model";
import { getEditorStyle } from "@/editor/styles";
import { getEditorTemplate, templateRequest } from "@/editor/templates";
import { useAuthGate } from "@/auth/AuthGate";
import { cn } from "@/lib/utils";
import { Spinner } from "@/ui/feedback";
import { LogoMark } from "@/ui/logo";
import { useEditor } from "./store";
import { useApplyStyle } from "./StylesPanel";
import { queuedLabel, stageText } from "./UploadStatus";
import type { ClipStatus } from "./useAddClip";

/** One-click starting points. Each is a plain request the agent understands. */
export const QUICK_PROMPTS = [
  { label: "Remove filler words", prompt: "Remove all the ums and uhs.", needsSpeech: true },
  { label: "Cut the pauses", prompt: "Cut out the long pauses so it feels tight, jump-cut style.", needsSpeech: true },
  { label: "Add captions", prompt: "Add bold, easy-to-read captions that highlight each word as it is spoken.", needsSpeech: true },
  { label: "Make it a Reel", prompt: "Turn this into a vertical 9:16 Reel: fill the frame, add bold captions in the middle, a short hook at the top for the first 3 seconds, and a few punch-in zooms on the key moments.", needsSpeech: true },
  { label: "Tighten to the best part", prompt: "Make it shorter: remove filler words and pauses, then cut any repeated or weak sentences. Keep the message intact.", needsSpeech: true },
  { label: "Add music", prompt: "Add fitting background music under the whole video, quiet enough for the voice.", needsSpeech: false },
  { label: "Add B-roll", prompt: "Add stock B-roll cutaways over the key moments that illustrate what is said.", needsSpeech: true },
  { label: "Sound effects", prompt: "Add a few subtle sound effects on the key moments: a whoosh on cuts and a pop on the hook.", needsSpeech: false },
  { label: "Cinematic look", prompt: "Give it a cinematic color look and fade in and out.", needsSpeech: false },
];

/** What the AI editor can do, shown before the first request. Each tile sends its request. */
const CAPABILITIES: { icon: LucideIcon; title: string; text: string; prompt: string; needsSpeech: boolean }[] = [
  { icon: Scissors, title: "Cut by what is said", text: "Ums, pauses, retakes, the best part", prompt: "Remove the ums, uhs and long pauses so it feels tight.", needsSpeech: true },
  { icon: Captions, title: "Captions", text: "Word-timed, bold, karaoke or boxed", prompt: "Add bold, easy-to-read captions that highlight each word as it is spoken.", needsSpeech: true },
  { icon: Smartphone, title: "Reels and Shorts", text: "9:16 with a hook and zooms", prompt: "Turn this into a vertical 9:16 Reel: fill the frame, add bold captions in the middle, a short hook at the top for the first 3 seconds, and a few punch-in zooms on the key moments.", needsSpeech: true },
  { icon: Film, title: "Stock footage", text: "Real clips from Pexels, free", prompt: "Add stock B-roll cutaways over the key moments that illustrate what is said.", needsSpeech: true },
  { icon: Music, title: "Music", text: "Original tracks under the voice", prompt: "Add fitting background music under the whole video, quiet enough for the voice.", needsSpeech: false },
  { icon: AudioLines, title: "Sound effects", text: "Whooshes, pops, ambience", prompt: "Add a few subtle sound effects on the key moments: a whoosh on cuts and a pop on the hook.", needsSpeech: false },
  { icon: Mic, title: "Voiceover", text: "A script read by an AI voice", prompt: "Write and add a short voiceover that explains what happens in this video, with captions.", needsSpeech: false },
  { icon: Clapperboard, title: "Video from a script", text: "Voice, visuals and music", prompt: "Make a 30 second vertical video about ", needsSpeech: false },
];

const clockTime = (at?: number) => (at ? new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : null);

/** When a chat message is written (only ever called from event handlers). */
const stamp = () => Date.now();

/** The shared name that lets the start screen's prompt box glide into this panel. */
export const PROMPT_TRANSITION = "editor-prompt";

export function AgentPanel({ ready, waiting, pending = [] }: { ready: boolean; waiting: boolean; pending?: ClipStatus[] }) {
  const { messages, addMessage, updateMessage, edit, undo, history, queued, setQueued } = useEditor();
  const { requireAuth, requireCredits } = useAuthGate();
  const { mutate } = useSWRConfig();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, busy]);

  /** Sends a request. `shown` is what the chat shows when the request carries a template plan. */
  const send = async (message: string, shown?: string) => {
    const trimmed = message.trim();
    const label = shown?.trim() || trimmed;
    if (!trimmed || busy) return;
    if (!(await requireAuth("Create a free account to edit with AI. It comes with 500 computational credits."))) return;
    if (!(await useEditor.getState().ensureProject())) return;
    setText("");
    const historyTurns = messages.filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text }));
    const userId = crypto.randomUUID();
    addMessage({ id: userId, role: "user", text: label, at: stamp(), ...(label !== trimmed ? { request: trimmed } : {}) });
    const replyId = crypto.randomUUID();
    addMessage({ id: replyId, role: "assistant", text: "" });
    setBusy(true);
    type TurnBody = {
      project?: unknown;
      reply?: string;
      steps?: { tool: string; summary: string; ok: boolean }[];
      charged?: number;
      generationCoins?: number;
      error?: string;
      details?: { required?: number; balance?: number };
    };
    const turn = async () => {
      const res = await fetch(`/api/editor/projects/${useEditor.getState().history.present.id}/agent`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ project: useEditor.getState().history.present, message: trimmed, display: label, history: historyTurns, ids: { user: userId, reply: replyId } }),
      });
      return { res, body: (await res.json().catch(() => ({}))) as TurnBody };
    };
    try {
      let { res, body } = await turn();
      // Not enough computational credits: top up in place, then send the same request again.
      if (res.status === 402 && (await requireCredits({ required: body.details?.required ?? 0, balance: body.details?.balance }))) ({ res, body } = await turn());
      if (!res.ok || !body.project) {
        const text =
          res.status === 402
            ? `This needs about ${(body.details?.required ?? 0).toLocaleString("en-US")} computational credits and your balance is lower.`
            : body.error || "The AI editor could not finish. Try again.";
        updateMessage(replyId, { text, error: true, at: stamp() });
        return;
      }
      const next = parseProject(body.project);
      if ((body.steps ?? []).some((s) => s.ok)) edit(`AI: ${label.slice(0, 40)}`, () => next);
      updateMessage(replyId, { text: body.reply ?? "Done.", steps: body.steps, charged: body.charged, generationCoins: body.generationCoins || undefined, at: stamp() });
      void mutate("/api/coins/balance");
    } catch {
      updateMessage(replyId, { text: "Network error. Check your connection and try again.", error: true, at: stamp() });
    } finally {
      setBusy(false);
    }
  };

  /** From a refused turn: top up in place, then ask again with the same words. */
  const topUpAndRetry = async (failedId: string) => {
    const index = messages.findIndex((m) => m.id === failedId);
    const asked = index > 0 ? messages[index - 1] : undefined;
    if (!asked || asked.role !== "user") return;
    if (!(await requireCredits({ required: 0 }))) return;
    void send(asked.request ?? asked.text, asked.text);
  };

  const applyStyle = useApplyStyle();

  // The request from the start screen goes out once its files are uploaded and transcribed.
  useEffect(() => {
    const hasMedia = Object.keys(history.present.assets).length > 0;
    if (!queued || busy || (queued.withFiles && (!hasMedia || waiting))) return;
    // Take the request from the store, not this render: a second run of the
    // effect (React runs mount effects twice in development) then finds nothing.
    const start = useEditor.getState().queued;
    if (!start) return;
    setQueued(null);
    // Runs after this effect: sending updates state.
    // No cleanup: clearing the queue re-runs this effect, and that must not cancel the send.
    setTimeout(() => {
      const template = start.templateId ? getEditorTemplate(start.templateId) : undefined;
      if (template) void send(templateRequest(template, start.text), `${template.name}: ${start.text.trim() || (template.input === "footage" ? "my video" : template.example)}`);
      else if (start.styleId && !start.text) applyStyle(start.styleId);
      else if (start.text) {
        const style = start.styleId ? getEditorStyle(start.styleId) : undefined;
        void send(style ? `${start.text}\n\nUse the ${style.name} style.` : start.text);
      }
    }, 0);
    // send and applyStyle read the latest store state themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queued, busy, waiting, history.present.assets]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send(text);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(text);
    }
  };

  const lastAiIndex = history.past.length ? history.past[history.past.length - 1].label.startsWith("AI:") : false;
  const hasMedia = Object.keys(history.present.assets).length > 0;
  const status = busy ? "Working" : waiting ? "Preparing your file" : ready ? "Transcript ready" : hasMedia ? "Ready" : "Ready for a request";

  /** A tile with an unfinished request ("a video about ...") goes into the box to finish; the rest are sent. */
  const pick = (prompt: string) => {
    if (prompt.endsWith(" ")) {
      setText(prompt);
      requestAnimationFrame(() => document.getElementById("agent-input")?.focus());
    } else void send(prompt);
  };

  return (
    <section aria-label="AI editor" className="flex min-h-0 flex-col bg-surface">
      <header className="flex items-center gap-3 border-b border-line bg-surface-2/70 px-4 py-2.5">
        <span className="grid size-8 place-items-center rounded-[10px] bg-paper ring-1 ring-line-strong">
          <LogoMark className="size-5" />
        </span>
        <div className="grid min-w-0 flex-1">
          <h2 className="text-[13.5px] font-semibold leading-tight">AI editor</h2>
          <p className="truncate text-[12px] text-ink-3">Every turn can be undone</p>
        </div>
        <span className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1", busy || waiting ? "bg-warning-soft/40 text-warning ring-warning/30" : "bg-paper text-ink-2 ring-line")}>
          <span className={cn("size-1.5 rounded-full", busy || waiting ? "animate-pulse bg-warning" : "bg-success")} aria-hidden="true" />
          {status}
        </span>
      </header>

      <div ref={list} className="min-h-0 flex-1 overflow-y-auto px-3.5 py-4" aria-live="polite">
        {queued && messages.length === 0 ? (
          <QueuedTurn label={queuedLabel(queued)} pending={pending} />
        ) : messages.length === 0 ? (
          <div className="grid gap-4">
            <p className="px-0.5 text-[13px] leading-relaxed text-ink-2">
              {ready
                ? "Your video is transcribed. Say the edit in your own words, or start here:"
                : waiting
                  ? "Your file is being prepared. Type now; speech edits start once the transcript is ready."
                  : "Describe a video to make, or add footage and say how to edit it."}
            </p>
            <ul className="grid grid-cols-2 gap-2">
              {CAPABILITIES.map((c) => {
                const off = busy || (c.needsSpeech && !ready);
                return (
                  <li key={c.title}>
                    <button
                      type="button"
                      disabled={off}
                      onClick={() => pick(c.prompt)}
                      title={c.needsSpeech && !ready ? "Needs a video with speech" : undefined}
                      className="group grid h-full w-full content-start gap-2 rounded-[12px] border border-line bg-surface-2 p-3 text-left transition-[border-color,background-color,transform] hover:-translate-y-px hover:border-line-strong hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
                    >
                      <span className="grid size-7 place-items-center rounded-[8px] bg-paper text-ink-2 ring-1 ring-line transition-colors group-hover:text-signal-text">
                        <c.icon className="size-3.5" aria-hidden="true" />
                      </span>
                      <span className="grid gap-0.5">
                        <span className="text-[12.5px] font-semibold leading-tight">{c.title}</span>
                        <span className="text-[12px] leading-snug text-ink-3">{c.text}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <ol className="grid gap-5">
            {messages.map((m, i) => (
              <li key={m.id} className={cn("grid gap-1.5", m.role === "user" && "justify-items-end")}>
                {m.role === "user" ? (
                  <>
                    <p className="max-w-[88%] whitespace-pre-wrap rounded-[16px] rounded-br-[5px] border border-line-strong bg-surface-3 px-3.5 py-2.5 text-[13.5px] leading-relaxed shadow-1">{m.text}</p>
                    {clockTime(m.at) ? <span className="pr-1 text-[11px] text-ink-3">{clockTime(m.at)}</span> : null}
                  </>
                ) : (
                  <div className={cn("grid gap-2.5 rounded-[16px] rounded-tl-[5px] border bg-surface-2 p-3.5 shadow-1", m.error ? "border-danger/40" : "border-line")}>
                    <div className="flex items-center gap-2">
                      <span className="grid size-5 place-items-center rounded-[6px] bg-paper ring-1 ring-line">
                        <LogoMark className="size-3.5" />
                      </span>
                      <span className="text-[12px] font-semibold">Vidy AI</span>
                      {clockTime(m.at) ? <span className="ml-auto text-[11px] text-ink-3">{clockTime(m.at)}</span> : null}
                    </div>
                    {m.text === "" && busy && i === messages.length - 1 ? (
                      <p className="flex items-center gap-2 text-[13px] text-ink-3">
                        <Spinner /> {hasMedia ? "Reading the transcript and editing..." : "Writing the plan and starting the generations..."}
                      </p>
                    ) : (
                      <>
                        {m.steps?.length ? (
                          <ul className="grid gap-px overflow-hidden rounded-[10px] border border-line bg-line">
                            {m.steps.map((s, k) => (
                              <li key={k} className="flex items-start gap-2.5 bg-paper/80 px-3 py-2 text-[12.5px]">
                                {s.ok ? (
                                  <span className="mt-px grid size-4 shrink-0 place-items-center rounded-full bg-signal/15 text-signal-text">
                                    <Check className="size-2.5" strokeWidth={3} aria-hidden="true" />
                                  </span>
                                ) : (
                                  <CircleAlert className="mt-px size-4 shrink-0 text-warning" aria-hidden="true" />
                                )}
                                <span className={s.ok ? "text-ink-2" : "text-ink-3"}>{s.summary}</span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        <p className={cn("text-[13.5px] leading-relaxed", m.error && "text-danger")}>
                          {m.text}
                          {m.error && m.text.includes("computational credits") ? (
                            <>
                              {" "}
                              <button type="button" disabled={busy} onClick={() => void topUpAndRetry(m.id)} className="font-medium text-ink underline underline-offset-4">
                                Top up and continue
                              </button>
                            </>
                          ) : null}
                        </p>
                        {m.charged !== undefined ? (
                          <p className="tabular w-fit rounded-full bg-paper px-2.5 py-1 text-[11px] text-ink-3 ring-1 ring-line">
                            {m.charged.toLocaleString("en-US")} computational credits
                            {m.generationCoins ? ` + ${m.generationCoins.toLocaleString("en-US")} held for generations` : ""}
                          </p>
                        ) : null}
                      </>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      <form onSubmit={onSubmit} className="grid gap-2.5 border-t border-line bg-surface-2/70 p-3">
        {messages.length ? <QuickPrompts compact ready={ready} disabled={busy} onPick={pick} /> : null}
        {lastAiIndex ? (
          <button type="button" onClick={undo} className="flex w-fit items-center gap-1.5 rounded-full px-1 text-[12px] text-ink-3 hover:text-ink">
            <Undo2 className="size-3.5" aria-hidden="true" /> Undo the last AI edit
          </button>
        ) : null}
        <div style={{ viewTransitionName: PROMPT_TRANSITION }} className="flex items-end gap-2 rounded-[14px] border border-line-strong bg-paper p-2 shadow-[inset_0_1px_0_oklch(100%_0_0/0.03)] transition-[border-color,box-shadow] focus-within:border-signal/60 focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--signal)_16%,transparent)]">
          <label htmlFor="agent-input" className="sr-only">
            Ask the AI editor
          </label>
          <textarea
            id="agent-input"
            rows={2}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKey}
            placeholder={ready ? "e.g. Cut the intro, add captions and make it vertical" : "e.g. Make a 30 second Reel about early mornings"}
            disabled={busy}
            className="min-h-[2.75rem] flex-1 resize-none bg-transparent px-1.5 py-1 text-[13.5px] outline-none placeholder:text-ink-3 focus-visible:shadow-none focus-visible:outline-none"
          />
          <button type="submit" disabled={!text.trim() || busy} aria-label="Send" className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-signal text-signal-ink transition-[opacity,transform] active:scale-95 disabled:bg-surface-3 disabled:text-ink-3">
            {busy ? <Spinner /> : <ArrowUp className="size-4" />}
          </button>
        </div>
      </form>
    </section>
  );
}

function QuickPrompts({ compact = false, ready, disabled, onPick }: { compact?: boolean; ready: boolean; disabled: boolean; onPick: (prompt: string) => void }) {
  return (
    <div className={cn("flex gap-2", compact ? "hide-scrollbar -mx-3 overflow-x-auto px-3" : "flex-wrap")}>
      {QUICK_PROMPTS.map((q) => (
        <button
          key={q.label}
          type="button"
          disabled={disabled || (q.needsSpeech && !ready)}
          title={q.needsSpeech && !ready ? "Needs a video with speech" : undefined}
          onClick={() => onPick(q.prompt)}
          className={cn(
            "shrink-0 rounded-full border border-line bg-surface-3 font-medium text-ink-2 transition-colors hover:border-line-strong hover:bg-surface-3 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40",
            compact ? "px-2.5 py-1 text-[12px]" : "px-3 py-1.5 text-[13px]",
          )}
        >
          {q.label}
        </button>
      ))}
    </div>
  );
}

/**
 * The request from the start screen, shown the moment it is made: the user's
 * words on the right, and on the left what the editor is waiting for, with
 * live upload and transcription progress. It turns into the real turn once
 * the files are ready and the request is sent.
 */
function QueuedTurn({ label, pending }: { label: string; pending: ClipStatus[] }) {
  const lead = pending[0];
  return (
    <ol className="grid gap-5">
      <li className="grid justify-items-end gap-1.5">
        <p className="max-w-[88%] whitespace-pre-wrap rounded-[16px] rounded-br-[5px] border border-line-strong bg-surface-3 px-3.5 py-2.5 text-[13.5px] leading-relaxed shadow-1">{label}</p>
        <span className="pr-1 text-[11px] text-ink-3">Waiting to send</span>
      </li>
      <li>
        <div role="status" className="grid gap-2.5 rounded-[16px] rounded-tl-[5px] border border-line bg-surface-2 p-3.5 shadow-1">
          <div className="flex items-center gap-2">
            <span className="grid size-5 place-items-center rounded-[6px] bg-paper ring-1 ring-line">
              <LogoMark className="size-3.5" />
            </span>
            <span className="text-[12px] font-semibold">Vidy AI</span>
          </div>
          <p className="flex items-center gap-2 text-[13px] text-ink-2">
            <Spinner />
            {lead ? `${stageText(lead)}: ${lead.name}` : "Getting your request ready"}
          </p>
          {lead?.stage === "uploading" ? (
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
              <div className="h-full rounded-full bg-signal transition-[width] duration-300" style={{ width: `${Math.round(lead.progress * 100)}%` }} />
            </div>
          ) : null}
          <p className="text-[12px] leading-relaxed text-ink-3">
            {lead?.stage === "uploading"
              ? "Next the speech is transcribed, then I start on your request."
              : lead?.stage === "transcribing"
                ? "Reading what is said so I can cut by it. I start on your request right after."
                : "Starting on your request."}
          </p>
        </div>
      </li>
    </ol>
  );
}

