"use client";

import { ArrowUp, CheckCheck, Layers, ListChecks } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuthGate } from "@/auth/AuthGate";
import type { CreativeItem, CreativePlan } from "@/lib/creative/planner";
import { RunButton } from "@/ui/run-button";
import { Notice, Spinner } from "@/ui/feedback";
import { Textarea } from "@/ui/field";
import { useCoinBalance } from "../useCoins";
import { MediaInput, type MediaItem } from "../tools/MediaInput";
import { CreativeEmpty } from "./CreativeEmpty";
import { ItemCard, type ItemResult } from "./ItemCard";
import { itemCoins, itemSignature, type CreativePrices } from "./run-spec";
import { usePlanner } from "./usePlanner";

const STORE_KEY = "vidy.creative.v1";
const countLabel = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
const BRIEFS = [
  "Launch pack for a new matte black water bottle: 3 Instagram posts and 1 Reel",
  "A cozy autumn menu promo for a small coffee shop, for Stories and the feed",
  "Teaser set for an indie sci-fi short film poster and a 9:16 trailer shot",
];

interface Message {
  role: "user" | "agent";
  text: string;
}

interface Saved {
  messages: Message[];
  items: CreativeItem[];
  results: Record<string, ItemResult>;
  refs: { name: string; url: string }[];
}

const restoredRef = (r: { name: string; url: string }, i: number): MediaItem => ({
  id: `saved-${i}`,
  name: r.name,
  kind: "image",
  previewUrl: r.url,
  progress: 1,
  stage: "uploading",
  url: r.url,
  seconds: null,
  frame: null,
  error: null,
});

interface CreativeStudioProps {
  prices: CreativePrices;
  planCoins: number;
}

export function CreativeStudio({ prices, planCoins }: CreativeStudioProps) {
  const { requireCredits } = useAuthGate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [items, setItems] = useState<CreativeItem[]>([]);
  const [results, setResults] = useState<Record<string, ItemResult>>({});
  const [openSettings, setOpenSettings] = useState<ReadonlySet<string>>(new Set());
  const [draft, setDraft] = useState("");
  const [refs, setRefs] = useState<MediaItem[]>([]);
  const [startToken, setStartToken] = useState(0);
  const planner = usePlanner<object, CreativePlan>("/api/creative/plan");
  const { balance } = useCoinBalance();
  const thread = useRef<HTMLOListElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? "null") as Saved | null;
      if (!saved) return;
      // Restoring after mount: localStorage does not exist on the server, so the first render must match it.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMessages(saved.messages);
      setItems(saved.items);
      setResults(saved.results);
      setRefs((saved.refs ?? []).map(restoredRef));
    } catch {
      localStorage.removeItem(STORE_KEY);
    }
  }, []);
  useEffect(() => {
    const saved: Saved = { messages, items, results, refs: refs.filter((r) => r.url && !r.error).map((r) => ({ name: r.name, url: r.url! })) };
    localStorage.setItem(STORE_KEY, JSON.stringify(saved));
  }, [messages, items, results, refs]);
  useEffect(() => {
    thread.current?.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages.length]);

  const refUrls = useMemo(() => refs.filter((r) => r.url && !r.error).map((r) => r.url!), [refs]);
  const uploading = refs.some((r) => !r.url && !r.error);
  const sigs = useMemo(() => Object.fromEntries(items.map((i) => [i.id, itemSignature(i, refUrls)])), [items, refUrls]);
  const resultOf = (item: CreativeItem) => results[sigs[item.id]] ?? null;
  const pending = items.filter((i) => !resultOf(i));
  const prices_ = items.map((i) => itemCoins(i, refUrls, prices));
  const pendingCoins = pending.reduce<number | null>((sum, i) => {
    const c = itemCoins(i, refUrls, prices);
    return sum === null || c === null ? null : sum + c;
  }, 0);

  const send = async (text: string) => {
    const brief = text.trim();
    if (brief.length < 3 || planner.busy || uploading) return;
    const history = messages;
    setMessages([...history, { role: "user", text: brief }]);
    setDraft("");
    const plan = await planner.plan({ brief, references: refs.filter((r) => r.url).map((r) => r.name.slice(0, 120)), history, current: items });
    if (!plan) {
      setMessages(history);
      setDraft(brief);
      return;
    }
    setMessages([...history, { role: "user", text: brief }, { role: "agent", text: plan.reply }]);
    // Keep the user's settings on items the agent left as they were.
    setItems((prev) => plan.items.map((next) => {
      const before = prev.find((x) => x.id === next.id);
      return before?.override && before.kind === next.kind && before.model === next.model ? { ...next, override: before.override } : next;
    }));
  };

  const makeAll = async () => {
    if (!pending.length || pendingCoins === null) return;
    // One check for the whole set, so a short balance opens one paywall, not one per item.
    if (balance !== null && balance < pendingCoins && !(await requireCredits({ required: pendingCoins, balance }))) return;
    setStartToken((t) => t + 1);
  };

  const onDone = useCallback((sig: string, url: string) => setResults((r) => (r[sig]?.url === url ? r : { ...r, [sig]: { url } })), []);

  const startOver = () => {
    setMessages([]);
    setItems([]);
    setResults({});
    setRefs([]);
    setStartToken(0);
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,25rem)_1fr]">
      <section aria-label="Chat with the creative agent" className="grid content-start gap-4 xl:sticky xl:top-6 xl:max-h-[calc(100dvh-8rem)] xl:grid-rows-[auto_1fr_auto]">
        <header className="stage relative isolate overflow-hidden rounded-feature px-5 py-5 ring-1 ring-white/10">
          <div aria-hidden="true" className="absolute -right-16 -top-20 -z-10 size-56 rounded-full bg-signal/25 blur-3xl" />
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-signal">Creative agent</p>
          <h1 className="mt-1.5 text-[26px] font-bold leading-[1.05] tracking-tight text-white">Brief it once. Get a matching set of images and videos.</h1>
        </header>

        <ol ref={thread} className="grid content-start gap-3 overflow-y-auto pr-1" aria-live="polite">
          {messages.length === 0 ? (
            <li className="grid gap-2">
              <p className="text-sm text-ink-3">Try a brief:</p>
              {BRIEFS.map((b) => (
                <button key={b} type="button" onClick={() => setDraft(b)} className="rounded-panel border border-line bg-surface px-3 py-2 text-left text-[13px] text-ink-2 transition-colors hover:border-ink-3 hover:text-ink">
                  {b}
                </button>
              ))}
            </li>
          ) : (
            messages.map((m, i) => (
              <li key={i} className={m.role === "user" ? "ml-8 justify-self-end rounded-[16px] rounded-br-[6px] bg-ink px-3.5 py-2.5 text-[14px] text-ink-inverse" : "mr-6 rounded-[16px] rounded-bl-[6px] border border-line bg-surface px-3.5 py-2.5 text-[14px] text-ink-2"}>
                {m.text}
              </li>
            ))
          )}
          {planner.busy ? (
            <li className="mr-6 flex items-center gap-2 rounded-[16px] border border-line bg-surface px-3.5 py-2.5 text-[14px] text-ink-3">
              <Spinner /> Planning the set
            </li>
          ) : null}
        </ol>

        <form
          className="grid gap-3 rounded-feature border border-line bg-surface p-3 shadow-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim().length < 3) {
              (e.currentTarget.querySelector("textarea") as HTMLTextAreaElement | null)?.focus();
              return;
            }
            void send(draft);
          }}
        >
          <Textarea
            aria-label={items.length ? "Ask for a change" : "Your brief"}
            rows={3}
            maxLength={3000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(draft);
              }
            }}
            placeholder={items.length ? "Make the second one 9:16, and warmer light" : "What are you launching, and where will it be posted?"}
            className="resize-none border-0 bg-transparent p-1 shadow-none focus-visible:ring-0"
          />
          {items.length === 0 ? <MediaInput label="Product, logo or character photos (optional)" accept={["image"]} max={6} items={refs} onChange={(update) => setRefs((prev) => update(prev))} /> : null}
          <div className="grid gap-1.5">
            <RunButton
              type="submit"
              size="md"
              block
              icon={items.length ? ArrowUp : ListChecks}
              label={items.length ? "Send the change" : "Plan the set"}
              busy={planner.busy}
              busyLabel="Planning..."
              coins={planCoins}
              disabled={uploading}
            />
            <p className="text-center text-[12px] text-ink-3">A plan is refunded if it fails. Each image and video shows its own price before you make it.</p>
          </div>
          {planner.error ? <Notice tone="danger">{planner.error}</Notice> : null}
        </form>
      </section>

      <section aria-label="Creative board" className="grid content-start gap-5">
        {items.length === 0 ? (
          <CreativeEmpty />
        ) : (
          <>
            <div className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center justify-between gap-3 rounded-feature border border-line bg-surface/95 p-3 pl-4 shadow-2 backdrop-blur">
              <div>
                <p className="font-medium">
                  {countLabel(items.filter((i) => i.kind === "image").length, "image")}, {countLabel(items.filter((i) => i.kind === "video").length, "video")}
                </p>
                <p className="text-[13px] text-ink-3">{pending.length ? `${pending.length} still to make` : "All made. Ask for changes in the chat."}</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={startOver} className="px-2 text-sm text-ink-3 underline underline-offset-4 hover:text-ink">
                  New brief
                </button>
                {pending.length ? (
                  <RunButton size="md" icon={Layers} label="Make all" coins={pendingCoins} onClick={() => void makeAll()} disabled={pendingCoins === null} />
                ) : (
                  <span className="flex items-center gap-1.5 text-sm font-medium text-success">
                    <CheckCheck className="size-4" aria-hidden="true" /> Set complete
                  </span>
                )}
              </div>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {items.map((item, i) => {
                const source = item.kind === "video" ? items.find((x) => x.id === item.from) : undefined;
                const sig = sigs[item.id];
                return (
                  <ItemCard
                    key={sig}
                    item={item}
                    refs={refUrls}
                    coins={prices_[i]}
                    sourceUrl={source ? (resultOf(source)?.url ?? null) : null}
                    sourceTitle={source?.title ?? null}
                    done={resultOf(item)}
                    startToken={startToken}
                    onDone={(url) => onDone(sig, url)}
                    prices={prices}
                    settingsOpen={openSettings.has(item.id)}
                    onToggleSettings={() => setOpenSettings((open) => (open.has(item.id) ? new Set([...open].filter((id) => id !== item.id)) : new Set([...open, item.id])))}
                    onOverride={(override) => setItems((all) => all.map((x) => (x.id === item.id ? { ...x, override } : x)))}
                  />
                );
              })}
            </ul>
            <p className="text-[13px] text-ink-3">The agent picks the model for each item from your brief. Open Model and settings on any card to change the model, quality, length or sound; the price follows. Each price is shown before it runs; failed runs are refunded.</p>
          </>
        )}
      </section>
    </div>
  );
}
