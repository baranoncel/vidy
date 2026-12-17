"use client";

import { ArrowUp, Check, CircleAlert, Sparkles, Undo2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useSWRConfig } from "swr";
import { parseProject } from "@/editor/model";
import { useAuthGate } from "@/auth/AuthGate";
import { cn } from "@/lib/utils";
import { Spinner } from "@/ui/feedback";
import { useEditor } from "./store";

/** One-click starting points. Each is a plain request the agent understands. */
export const QUICK_PROMPTS = [
  { label: "Remove filler words", prompt: "Remove all the ums and uhs." },
  { label: "Cut the pauses", prompt: "Cut out the long pauses so it feels tight, jump-cut style." },
  { label: "Add captions", prompt: "Add bold, easy-to-read captions that highlight each word as it is spoken." },
  { label: "Make it a Reel", prompt: "Turn this into a vertical 9:16 Reel: fill the frame, add bold captions in the middle, a short hook at the top for the first 3 seconds, and a few punch-in zooms on the key moments." },
  { label: "Tighten to the best part", prompt: "Make it shorter: remove filler words and pauses, then cut any repeated or weak sentences. Keep the message intact." },
  { label: "Cinematic look", prompt: "Give it a cinematic color look and fade in and out." },
];

export function AgentPanel({ ready }: { ready: boolean }) {
  const { messages, addMessage, updateMessage, edit, undo, history } = useEditor();
  const { requireAuth } = useAuthGate();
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
    addMessage({ id: crypto.randomUUID(), role: "user", text: trimmed });
    const replyId = crypto.randomUUID();
    addMessage({ id: replyId, role: "assistant", text: "" });
    setBusy(true);
    try {
      const res = await fetch(`/api/editor/projects/${useEditor.getState().history.present.id}/agent`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ project: useEditor.getState().history.present, message: trimmed, history: historyTurns }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        project?: unknown;
        reply?: string;
        steps?: { tool: string; summary: string; ok: boolean }[];
        charged?: number;
        error?: string;
        details?: { required?: number };
      };
      if (!res.ok || !body.project) {
        const text =
          res.status === 402
            ? `This needs about ${(body.details?.required ?? 0).toLocaleString("en-US")} computational credits and your balance is lower.`
            : body.error || "The AI editor could not finish. Try again.";
        updateMessage(replyId, { text, error: true });
        return;
      }
      const next = parseProject(body.project);
      if ((body.steps ?? []).some((s) => s.ok)) edit(`AI: ${trimmed.slice(0, 40)}`, () => next);
      updateMessage(replyId, { text: body.reply ?? "Done.", steps: body.steps, charged: body.charged });
      void mutate("/api/coins/balance");
    } catch {
      updateMessage(replyId, { text: "Network error. Check your connection and try again.", error: true });
    } finally {
      setBusy(false);
    }
  };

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
      <header className="flex items-center gap-2 border-b border-line px-4 py-3">
        <span className="grid size-7 place-items-center rounded-[8px] bg-signal text-signal-ink">
          <Sparkles className="size-4" aria-hidden="true" />
        </span>
        <div className="grid">
          <h2 className="text-sm font-semibold">AI editor</h2>
          <p className="text-[12px] text-ink-3">Say what to change. Every turn can be undone.</p>
        </div>
      </header>

      <div ref={list} className="min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="grid gap-4">
            <p className="text-sm text-ink-2">
              {ready
                ? "Your video is transcribed. Ask for an edit in your own words, or start with one of these:"
                : "Add a video with speech. Once it is transcribed, ask for edits in your own words, or start with one of these:"}
            </p>
            <QuickPrompts disabled={!ready || busy} onPick={(prompt) => void send(prompt)} />
          </div>
        ) : (
          <ol className="grid gap-4">
            {messages.map((m, i) => (
              <li key={m.id} className={cn("grid gap-2", m.role === "user" && "justify-items-end")}>
                {m.role === "user" ? (
                  <p className="max-w-[90%] rounded-panel rounded-br-[4px] bg-surface-3 px-3.5 py-2.5 text-sm">{m.text}</p>
                ) : m.text === "" && busy && i === messages.length - 1 ? (
                  <p className="flex items-center gap-2 text-sm text-ink-3">
                    <Spinner /> Reading the transcript and editing...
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
                          <Link href="/app/billing" className="font-medium underline underline-offset-4">
                            Get more
                          </Link>
                        </>
                      ) : null}
                    </p>
                    {m.charged !== undefined ? <p className="tabular text-[11.5px] text-ink-3">{m.charged.toLocaleString("en-US")} computational credits</p> : null}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      <form onSubmit={onSubmit} className="grid gap-2 border-t border-line p-3">
        {messages.length ? <QuickPrompts compact disabled={!ready || busy} onPick={(prompt) => void send(prompt)} /> : null}
        {lastAiIndex ? (
          <button type="button" onClick={undo} className="flex w-fit items-center gap-1.5 text-[12.5px] text-ink-3 hover:text-ink">
            <Undo2 className="size-3.5" aria-hidden="true" /> Undo the last AI edit
          </button>
        ) : null}
        <div className="flex items-end gap-2 rounded-panel border border-line-strong bg-surface p-2 transition-[border-color,box-shadow] focus-within:border-signal/70 focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--signal)_18%,transparent)]">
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
            placeholder={ready ? "e.g. Cut the intro, add captions and make it vertical" : "Add a video first"}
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

function QuickPrompts({ compact = false, disabled, onPick }: { compact?: boolean; disabled: boolean; onPick: (prompt: string) => void }) {
  return (
    <div className={cn("flex gap-2", compact ? "hide-scrollbar -mx-3 overflow-x-auto px-3" : "flex-wrap")}>
      {QUICK_PROMPTS.map((q) => (
        <button
          key={q.label}
          type="button"
          disabled={disabled}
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
