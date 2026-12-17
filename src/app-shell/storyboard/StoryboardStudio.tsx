"use client";

import { ArrowRight, Brush, Clapperboard, Download, RotateCcw, ScrollText } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { StoryboardPlan } from "@/lib/creative/planner";
import { getFalTool, getToolModel } from "@/lib/tools/fal-tools";
import type { RawModelPrice } from "@/lib/tool-prices";
import { STORYBOARD_ASPECTS, STORYBOARD_STYLES, storyboardPrompt, type StoryboardAspect, type StoryboardStyleId } from "@/lib/tools/models/storyboard";
import { Button } from "@/ui/button";
import { RunButton } from "@/ui/run-button";
import { Segmented } from "@/ui/controls";
import { Notice, Progress, Spinner } from "@/ui/feedback";
import { Field, Textarea } from "@/ui/field";
import { formatCoins, runCoins } from "../creative/price";
import { usePlanner } from "../creative/usePlanner";
import { MediaInput, type MediaItem } from "../tools/MediaInput";
import { useToolRun } from "../tools/useToolRun";
import { ShotFrame } from "./ShotFrame";
import { splitGrid, type Panel } from "./split-grid";
import { StoryboardEmpty } from "./StoryboardEmpty";

const STORE_KEY = "vidy.storyboard.v1";
const DRAW_MODEL = "fal-ai/nano-banana-pro";
const DRAW_EDIT_MODEL = "fal-ai/nano-banana-pro/edit";
const RESOLUTIONS = ["2K", "4K"] as const;
type Resolution = (typeof RESOLUTIONS)[number];
const IDEAS = [
  "A lost robot finds its way home through a rainy neon city",
  "A barista opens her tiny coffee shop at dawn, first customer to closing time",
  "Unboxing and first ride of a new electric bike in the mountains",
];

interface Saved {
  idea: string;
  style: StoryboardStyleId;
  aspect: StoryboardAspect;
  plan: StoryboardPlan | null;
  sheet: string | null;
  /** Clips made from the frames, by sheet URL and then frame number. */
  clips?: Record<string, Record<number, string>>;
}

interface StoryboardStudioProps {
  drawPrices: RawModelPrice[];
  animatePrices: RawModelPrice[];
  planCoins: number;
}

export function StoryboardStudio({ drawPrices, animatePrices, planCoins }: StoryboardStudioProps) {
  const [idea, setIdea] = useState("");
  const [style, setStyle] = useState<StoryboardStyleId>("cinematic");
  const [aspect, setAspect] = useState<StoryboardAspect>("16:9");
  const [resolution, setResolution] = useState<Resolution>("2K");
  const [refs, setRefs] = useState<MediaItem[]>([]);
  const [plan, setPlan] = useState<StoryboardPlan | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [clips, setClips] = useState<Record<string, Record<number, string>>>({});
  const [cut, setCut] = useState<{ sheet: string; panels: Panel[]; error: string | null } | null>(null);
  const planner = usePlanner<object, StoryboardPlan>("/api/creative/storyboard");
  const draw = useToolRun("ai-storyboard");

  // Keep the work through a reload or a sign-in in another tab.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? "null") as Saved | null;
      if (!saved) return;
      // Restoring after mount: localStorage does not exist on the server, so the first render must match it.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIdea(saved.idea);
      setStyle(saved.style);
      setAspect(saved.aspect);
      setPlan(saved.plan);
      setSheet(saved.sheet);
      setClips(saved.clips ?? {});
    } catch {
      localStorage.removeItem(STORE_KEY);
    }
  }, []);
  // A finished drawing is the sheet; before that, the one saved from last time.
  const drawnUrl = draw.job?.status === "completed" ? draw.job.outputUrl : null;
  const sheetUrl = drawnUrl ?? sheet;

  useEffect(() => {
    // Only the current sheet's clips are kept.
    const saved: Saved = { idea, style, aspect, plan, sheet: sheetUrl, clips: sheetUrl && clips[sheetUrl] ? { [sheetUrl]: clips[sheetUrl] } : {} };
    localStorage.setItem(STORE_KEY, JSON.stringify(saved));
  }, [idea, style, aspect, plan, sheetUrl, clips]);
  const saveClip = useCallback(
    (frame: number, url: string) => {
      if (!sheetUrl) return;
      setClips((c) => (c[sheetUrl]?.[frame] === url ? c : { ...c, [sheetUrl]: { ...c[sheetUrl], [frame]: url } }));
    },
    [sheetUrl],
  );

  // Cut the sheet into its nine frames in the browser.
  useEffect(() => {
    if (!sheetUrl) return;
    let cancelled = false;
    let made: Panel[] = [];
    splitGrid(sheetUrl)
      .then((panels) => {
        made = panels;
        if (cancelled) panels.forEach((p) => URL.revokeObjectURL(p.url));
        else setCut({ sheet: sheetUrl, panels, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) setCut({ sheet: sheetUrl, panels: [], error: err instanceof Error ? err.message : "The sheet could not be cut into frames." });
      });
    return () => {
      cancelled = true;
      made.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [sheetUrl]);
  const current = cut && cut.sheet === sheetUrl ? cut : null;
  const panels = current?.panels ?? [];
  const cutError = current?.error ?? null;

  const readyRefs = refs.filter((r) => r.url && !r.error);
  const uploading = refs.some((r) => !r.url && !r.error);
  const drawModelSlug = readyRefs.length ? DRAW_EDIT_MODEL : DRAW_MODEL;
  const drawCoins = useMemo(() => {
    const tool = getFalTool("ai-storyboard");
    if (!tool) return null;
    const model = getToolModel(tool, drawModelSlug);
    return runCoins(drawPrices, model, { aspect, resolution });
  }, [drawPrices, drawModelSlug, aspect, resolution]);

  const drawing = draw.submitting || draw.job?.status === "running" || draw.job?.status === "queued";

  const writeShots = async () => {
    const next = await planner.plan({ idea: idea.trim(), style, aspect, references: readyRefs.map((r) => r.name.slice(0, 120)) });
    if (!next) return;
    setPlan(next);
    setSheet(null);
    draw.reset();
  };

  const drawSheet = () => {
    if (!plan) return;
    const prompt = storyboardPrompt({ shots: plan.shots, cast: plan.cast, style, aspect, references: readyRefs.length });
    const values = { prompt, aspect, resolution, ...(readyRefs.length ? { images: readyRefs.map((r) => r.url!) } : {}) };
    setSheet(null);
    void draw.run(drawModelSlug, values);
  };

  const editShot = (i: number, patch: Partial<StoryboardPlan["shots"][number]>) =>
    setPlan((p) => (p ? { ...p, shots: p.shots.map((s, j) => (j === i ? { ...s, ...patch } : s)) } : p));

  const startOver = () => {
    setPlan(null);
    setSheet(null);
    draw.reset();
  };

  return (
    <div className="grid gap-8">
      <header className="stage relative isolate overflow-hidden rounded-feature px-6 py-7 ring-1 ring-white/10 sm:px-8">
        <div aria-hidden="true" className="absolute -right-24 -top-28 -z-10 size-80 rounded-full bg-signal/25 blur-3xl" />
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-signal">Storyboard 3x3</p>
        <h1 className="h2 mt-2 max-w-[22ch] text-balance text-white">From one idea to nine shots you can animate</h1>
        <ol className="mt-5 flex flex-wrap gap-2 text-[13px]">
          {["Describe the story", "Edit the nine shots", "Draw the sheet", "Animate any frame"].map((label, i) => {
            const stage = sheetUrl ? 3 : plan ? 1 : 0;
            return (
              <li key={label} className={`flex items-center gap-2 rounded-full px-3 py-1.5 ${i <= stage ? "bg-white/12 text-white" : "text-white/45"}`}>
                <span className={`grid size-5 place-items-center rounded-full font-mono text-[11px] font-semibold ${i <= stage ? "bg-signal text-signal-ink" : "bg-white/10"}`}>{i + 1}</span>
                {label}
              </li>
            );
          })}
        </ol>
      </header>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,24rem)_1fr]">
        <form
          className="grid content-start gap-5"
          aria-label="Storyboard idea"
          onSubmit={(e) => {
            e.preventDefault();
            if (uploading) return;
            if (idea.trim().length < 3) {
              document.getElementById("sb-idea")?.focus();
              return;
            }
            void writeShots();
          }}
        >
          <Field label="Your story" htmlFor="sb-idea" hint="A sentence or two is enough. Name the characters if you like.">
            <Textarea id="sb-idea" rows={4} maxLength={2000} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="A lost robot finds its way home through a rainy neon city" />
          </Field>
          {!idea ? (
            <div className="flex flex-wrap gap-1.5">
              {IDEAS.map((text) => (
                <button key={text} type="button" onClick={() => setIdea(text)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-left text-[12px] text-ink-2 transition-colors hover:border-ink-3 hover:text-ink">
                  {text}
                </button>
              ))}
            </div>
          ) : null}

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Look</legend>
            <div className="grid grid-cols-3 gap-1.5">
              {STORYBOARD_STYLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={style === s.id}
                  onClick={() => setStyle(s.id)}
                  className="h-10 rounded-control border border-line bg-surface text-[13px] font-medium text-ink-2 transition-[border-color,background-color,color] hover:border-ink-3 hover:text-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-ink-inverse"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-2">
            <span className="text-sm font-medium">Frame shape</span>
            <Segmented label="Frame shape" value={aspect} onValueChange={setAspect} options={STORYBOARD_ASPECTS.map((a) => ({ value: a, label: a }))} />
          </div>

          <MediaInput label="Characters, products or places (optional)" accept={["image"]} max={6} items={refs} onChange={(update) => setRefs((prev) => update(prev))} disabled={drawing} />

          <div className="grid gap-2 rounded-feature border border-line bg-surface p-2.5 shadow-1">
            {plan ? (
              <Button type="submit" variant="outline" size="lg" disabled={planner.busy || uploading || idea.trim().length < 3}>
                {planner.busy ? <Spinner /> : <RotateCcw />}
                {planner.busy ? "Writing the shots..." : "Write new shots"}
              </Button>
            ) : (
              <RunButton type="submit" size="lg" block icon={ScrollText} label="Write the nine shots" busy={planner.busy} busyLabel="Writing the shots..." coins={planCoins} disabled={uploading} />
            )}
            <p className="text-center text-[12px] text-ink-3">{plan ? `${formatCoins(planCoins)} computational credits. ` : ""}Refunded if it fails.</p>
          </div>
          {planner.error ? <Notice tone="danger">{planner.error}</Notice> : null}
        </form>

        <section aria-label="Storyboard" aria-live="polite" className="grid content-start gap-5">
          {!plan ? (
            <StoryboardEmpty />
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-3">{sheetUrl ? "Your storyboard" : "Shot list"}</p>
                  <h2 className="h3 mt-1">{plan.title}</h2>
                </div>
                <div className="flex items-center gap-4">
                  {sheetUrl && !drawing ? (
                    <a href={sheetUrl} download="storyboard.png" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 underline underline-offset-4 hover:text-ink">
                      <Download className="size-4" aria-hidden="true" /> Whole sheet
                    </a>
                  ) : null}
                  <button type="button" onClick={startOver} className="text-sm text-ink-3 underline underline-offset-4 hover:text-ink">
                    Start over
                  </button>
                </div>
              </div>

              <label className="grid gap-1 rounded-panel bg-surface-2/60 px-3 py-2.5">
                <span className="px-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-3">Cast and setting, kept the same in every frame</span>
                <textarea
                  rows={2}
                  maxLength={900}
                  value={plan.cast}
                  onChange={(e) => setPlan({ ...plan, cast: e.target.value })}
                  disabled={drawing}
                  className="w-full resize-none rounded-[8px] border border-transparent bg-transparent px-2 py-1 text-[13.5px] leading-relaxed [field-sizing:content] hover:border-line focus:border-ink-3 focus:bg-surface focus:outline-none"
                />
              </label>

              {drawing ? (
                <div className="grid gap-2 rounded-panel border border-line bg-surface px-4 py-3">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <Clapperboard className="size-4" aria-hidden="true" /> Drawing nine frames, usually under a minute
                  </p>
                  <Progress value={null} label="Drawing the storyboard" />
                </div>
              ) : null}
              {cutError ? <Notice tone="danger">{cutError}</Notice> : null}
              {sheetUrl && !drawing && !panels.length && !cutError ? (
                <p className="flex items-center gap-2 text-sm text-ink-3">
                  <Spinner /> Cutting the sheet into frames
                </p>
              ) : null}

              <ol data-lightbox-group className="grid gap-x-4 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
                {plan.shots.map((shot, i) => {
                  const panel = sheetUrl && !drawing ? (panels[i] ?? null) : null;
                  return (
                    <ShotFrame
                      key={panel?.url ?? `shot-${i}`}
                      index={i}
                      shot={shot}
                      aspect={aspect}
                      panel={panel}
                      savedClip={(panel && sheetUrl && clips[sheetUrl]?.[i]) || null}
                      prices={animatePrices}
                      locked={drawing}
                      onEdit={(patch) => editShot(i, patch)}
                      onClip={(clip) => saveClip(i, clip)}
                    />
                  );
                })}
              </ol>
              {panels.length && !drawing ? (
                <p className="flex items-center gap-1.5 text-[13px] text-ink-3">
                  <ArrowRight className="size-3.5" aria-hidden="true" /> Hover a frame to enlarge, download or animate it. Pick any video model, its length and quality; the price updates as you choose.
                </p>
              ) : null}

              <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-feature border border-line bg-surface/95 p-3 pl-4 shadow-2 backdrop-blur">
                <div className="flex flex-wrap items-center gap-3">
                  <Segmented label="Sheet quality" value={resolution} onValueChange={setResolution} options={RESOLUTIONS.map((r) => ({ value: r, label: r }))} />
                  <p className="text-sm text-ink-2">
                    Nano Banana Pro draws all nine panels in one {resolution} sheet{readyRefs.length ? `, using your ${readyRefs.length} reference image${readyRefs.length > 1 ? "s" : ""}` : ""}.
                  </p>
                </div>
                <RunButton
                  size="md"
                  icon={Brush}
                  label={sheetUrl ? "Draw again" : "Draw the storyboard"}
                  busy={drawing}
                  busyLabel="Drawing..."
                  coins={drawCoins}
                  onClick={drawSheet}
                  disabled={uploading || drawCoins === null || plan.shots.some((s) => !s.action.trim())}
                />
              </div>

              {draw.error?.kind === "coins" ? (
                <Notice tone="warning" title="Not enough computational credits">
                  The sheet needs {formatCoins(draw.error.required)} and you have {formatCoins(draw.error.balance)}.{" "}
                  <button type="button" onClick={() => void draw.topUpAndRetry()} className="font-medium underline underline-offset-4">
                    Top up and draw
                  </button>
                </Notice>
              ) : draw.error?.kind === "message" ? (
                <Notice tone="danger" title="The drawing did not start">
                  {draw.error.message}
                </Notice>
              ) : draw.error?.kind === "fields" ? (
                <Notice tone="danger" title="Check the shots">
                  {Object.values(draw.error.fields).join(" ")}
                </Notice>
              ) : null}
              {draw.job?.status === "failed" ? (
                <Notice tone="danger" title="The drawing failed">
                  Your computational credits were refunded. Edit a shot or try again.
                </Notice>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
