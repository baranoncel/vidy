"use client";

import { ArrowUp, Check, CircleAlert, Undo2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useSWRConfig } from "swr";
import { parseProject } from "@/editor/model";
import { getEditorStyle } from "@/editor/styles";
import { useAuthGate } from "@/auth/AuthGate";
import { cn } from "@/lib/utils";
import { Spinner } from "@/ui/feedback";
import { useEditor } from "./store";
import { useApplyStyle } from "./StylesPanel";

/** One-click starting points. Each is a plain request the agent understands. */
export const QUICK_PROMPTS = [
  { label: "Remove filler words", prompt: "Remove all the ums and uhs.", needsSpeech: true },
  { label: "Cut the pauses", prompt: "Cut out the long pauses so it feels tight, jump-cut style.", needsSpeech: true },
  { label: "Add captions", prompt: "Add bold, easy-to-read captions that highlight each word as it is spoken.", needsSpeech: true },
  { label: "Make it a Reel", prompt: "Turn this into a vertical 9:16 Reel: fill the frame, add bold captions in the middle, a short hook at the top for the first 3 seconds, and a few punch-in zooms on the key moments.", needsSpeech: true },
  { label: "Tighten to the best part", prompt: "Make it shorter: remove filler words and pauses, then cut any repeated or weak sentences. Keep the message intact.", needsSpeech: true },
  { label: "Add music", prompt: "Add fitting background music under the whole video, quiet enough for the voice.", needsSpeech: false },
  { label: "Add B-roll", prompt: "Add three short AI B-roll cutaways over the key moments that illustrate what is said.", needsSpeech: true },
  { label: "Cinematic look", prompt: "Give it a cinematic color look and fade in and out.", needsSpeech: false },
];

/** When a chat message is written (only ever called from event handlers). */
const stamp = () => Date.now();

/** The shared name that lets the start screen's prompt box glide into this panel. */
export const PROMPT_TRANSITION = "editor-prompt";

export function AgentPanel({ ready, waiting }: { ready: boolean; waiting: boolean }) {
  const { messages, addMessage, updateMessage, edit, undo, history, queued, setQueued } = useEditor();
  const { requireAuth, requireCredits } = useAuthGate();
  const { mutate } = useSWRConfig();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, busy]);

  const send = async (message: string) => {
    const trimmed = message.trim();
    if (!trimmed || busy) return;
    if (!(await requireAuth("Create a free account to edit with AI. It comes with 500 computational credits."))) return;
    if (!(await useEditor.getState().ensureProject())) return;
    setText("");
    const historyTurns = messages.filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text }));
    const userId = crypto.randomUUID();
    addMessage({ id: userId, role: "user", text: trimmed, at: stamp() });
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
        body: JSON.stringify({ project: useEditor.getState().history.present, message: trimmed, history: historyTurns, ids: { user: userId, reply: replyId } }),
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
      if ((body.steps ?? []).some((s) => s.ok)) edit(`AI: ${trimmed.slice(0, 40)}`, () => next);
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
    void send(asked.text);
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
      if (start.styleId && !start.text) applyStyle(start.styleId);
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

  return (
    <section aria-label="AI editor" className="flex min-h-0 flex-col">
      <header className="grid gap-0.5 border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold">AI editor</h2>
        <p className="text-[12px] text-ink-3">Edit, caption, add voiceover, music and AI clips. Every turn can be undone.</p>
      </header>

      <div ref={list} className="min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="grid gap-4">
            <p className="text-sm text-ink-2">
              {ready
                ? "Your video is transcribed. Ask for an edit in your own words, or start with one of these:"
                : waiting
                  ? "Your file is being prepared. You can type your request now; speech edits start once the transcript is ready."
                  : "Ask for a video from a script, or add a video with speech to edit it by what is said."}
            </p>
            <QuickPrompts ready={ready} disabled={busy} onPick={(prompt) => void send(prompt)} />
          </div>
        ) : (
          <ol className="grid gap-4">
            {messages.map((m, i) => (
              <li key={m.id} className={cn("grid gap-2", m.role === "user" && "justify-items-end")}>
                {m.role === "user" ? (
                  <p className="max-w-[90%] rounded-panel rounded-br-[4px] bg-surface-3 px-3.5 py-2.5 text-sm">{m.text}</p>
                ) : m.text === "" && busy && i === messages.length - 1 ? (
                  <p className="flex items-center gap-2 text-sm text-ink-3">
                    <Spinner /> {Object.keys(history.present.assets).length ? "Reading the transcript and editing..." : "Writing the plan and starting the generations..."}
                  </p>
                ) : (
                  <div className={cn("grid gap-2 text-sm", m.error && "text-danger")}>
                    {m.steps?.length ? (
                      <ul className="grid gap-1 rounded-panel border border-line bg-surface p-2.5">
                        {m.steps.map((s, k) => (
                          <li key={k} className="flex items-start gap-2 text-[13px]">
                            {s.ok ? <Check className="mt-0.5 size-3.5 shrink-0 text-signal-text" aria-hidden="true" /> : <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />}
                            <span className={s.ok ? "text-ink-2" : "text-ink-3"}>{s.summary}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <p className="leading-relaxed">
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
                      <p className="tabular text-[11.5px] text-ink-3">
                        {m.charged.toLocaleString("en-US")} computational credits for the edit
                        {m.generationCoins ? `, ${m.generationCoins.toLocaleString("en-US")} held for generations (unused credits come back)` : ""}
                      </p>
                    ) : null}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      <form onSubmit={onSubmit} className="grid gap-2 border-t border-line p-3">
        {messages.length ? <QuickPrompts compact ready={ready} disabled={busy} onPick={(prompt) => void send(prompt)} /> : null}
        {lastAiIndex ? (
          <button type="button" onClick={undo} className="flex w-fit items-center gap-1.5 text-[12.5px] text-ink-3 hover:text-ink">
            <Undo2 className="size-3.5" aria-hidden="true" /> Undo the last AI edit
          </button>
        ) : null}
        <div style={{ viewTransitionName: PROMPT_TRANSITION }} className="flex items-end gap-2 rounded-panel border border-line-strong bg-surface p-2 transition-[border-color,box-shadow] focus-within:border-signal/70 focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--signal)_18%,transparent)]">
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
            className="min-h-[2.75rem] flex-1 resize-none bg-transparent px-1.5 py-1 text-sm outline-none placeholder:text-ink-3 focus-visible:shadow-none focus-visible:outline-none"
          />
          <button type="submit" disabled={!text.trim() || busy} aria-label="Send" className="grid size-9 shrink-0 place-items-center rounded-control bg-signal text-signal-ink transition-opacity disabled:opacity-40">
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
            "shrink-0 rounded-full border border-line-strong bg-surface font-medium text-ink-2 transition-colors hover:border-signal hover:text-ink disabled:cursor-not-allowed disabled:opacity-45",
            compact ? "px-2.5 py-1 text-[12px]" : "px-3 py-1.5 text-[13px]",
          )}
        >
          {q.label}
        </button>
      ))}
    </div>
  );
}
