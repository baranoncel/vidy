"use client";

import { AtSign, Coins, LayoutTemplate, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { useSWRConfig } from "swr";
import type { RunnerExample } from "@/content/runner-examples";
import { estimateFalUsd, falUsdToCoins, type FalUnit } from "@/lib/pricing";
import { validateValues, type Measured, type Values } from "@/lib/tools/fal-tools";
import {
  END_FIELD,
  REFERENCE_FIELD,
  START_FIELD,
  START_PHRASE,
  carrySettings,
  fillFallbacks,
  memberFor,
  modelFamilies,
  promptField,
  promptMentions,
  referenceLimit,
  resolveMentions,
  resolveMode,
  settingFields,
  supports,
  unsupportedReason,
  type GeneratorKind,
  type InputMode,
  type ModelFamily,
} from "@/lib/tools/generator";
import { modelMaker } from "@/lib/model-logos";
import { Button } from "@/ui/button";
import { Notice, Progress, Spinner } from "@/ui/feedback";
import { Textarea } from "@/ui/field";
import { ResultView } from "../tools/ResultView";
import { RunnerExamples } from "../tools/RunnerExamples";
import { ScalarField, type ModelPriceRow } from "../tools/ToolRunner";
import { useToolRun } from "../tools/useToolRun";
import { FamilyPicker, type FamilyView } from "./FamilyPicker";
import { libraryPic, PictureSlot, startUpload } from "./PictureSlot";
import { ReferenceSlots } from "./ReferenceSlots";
import type { GeneratorStart, Library, Pic, RefSlot } from "./types";

interface GeneratorProps {
  kind: GeneratorKind;
  prices: ModelPriceRow[];
  library: Library;
  start: GeneratorStart;
  examples: RunnerExample[];
}

const PLACEHOLDER: Record<GeneratorKind, { text: string; reference: string }> = {
  video: { text: "A slow push-in on a glass of iced coffee on a sunny cafe table, condensation dripping", reference: "@maya unboxes @sneaker at a sunny kitchen table and smiles at the camera" },
  image: { text: "A white sneaker on a seamless gray background, soft studio light", reference: "Put @sneaker on a mossy rock by a forest stream, morning light" },
};

const coinsFor = (row: ModelPriceRow | undefined, usd: () => Parameters<typeof estimateFalUsd>[2]): number | null =>
  row ? falUsdToCoins(estimateFalUsd(row.unit as FalUnit, row.unitPriceUsd, usd())) : null;

/** Credits for the family's cheapest priced endpoint at its defaults, for the picker. */
function fromCoins(f: ModelFamily, prices: ModelPriceRow[]): number | null {
  const all = f.members
    .map((m) => coinsFor(prices.find((p) => p.slug === m.model.slug), () => m.model.estimate(carrySettings(m.model, {}), { mediaSeconds: {}, mediaKinds: {}, mediaFrames: {} })))
    .filter((c): c is number => c !== null);
  return all.length ? Math.min(...all) : null;
}

const isPending = (p: Pic | null): boolean => Boolean(p && !p.url && !p.error);

export function Generator({ kind, prices, library, start, examples }: GeneratorProps) {
  const { mutate } = useSWRConfig();
  const families: FamilyView[] = modelFamilies(kind)
    .map((family) => ({ family, fromCoins: fromCoins(family, prices) }))
    .filter((f) => f.fromCoins !== null);
  const [familyId, setFamilyId] = useState(families.some((f) => f.family.id === start.family) ? start.family : families[0].family.id);
  const family = families.find((f) => f.family.id === familyId)!.family;
  const [prompt, setPrompt] = useState(start.prompt);
  const [settings, setSettings] = useState<Values>(start.settings);
  const [startPic, setStartPic] = useState<Pic | null>(null);
  const [endPic, setEndPic] = useState<Pic | null>(null);
  const [refs, setRefs] = useState<RefSlot[]>(() => start.refSlots.map((s) => ({ ...s, id: crypto.randomUUID(), pic: null, fixed: true })));
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const [switchNote, setSwitchNote] = useState<string | null>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const { job, error, submitting, run, reset, topUpAndRetry } = useToolRun(kind === "video" ? "text-to-video" : "ai-image-generator", () => void mutate("/api/coins/balance"));

  const filled = refs.filter((r) => r.pic);
  const inputs = { start: Boolean(startPic), end: Boolean(endPic), references: filled.length };
  const mode = resolveMode(family, inputs);
  const member = mode ? memberFor(family, mode) : null;
  const shown = member ?? memberFor(family, "text") ?? family.members[0];
  const field = promptField(shown.model);
  const shownSettings = carrySettings(shown.model, settings);
  const names = filled.map((r) => r.name);
  const refLimit = referenceLimit(family);

  const media: Values = {};
  const measured: Measured = { mediaSeconds: {}, mediaKinds: {}, mediaFrames: {} };
  const put = (name: string, pics: Pic[], multiple: boolean) => {
    const urls = pics.filter((p) => p.url && !p.error).map((p) => p.url!);
    media[name] = multiple ? urls : urls[0];
    if (!pics.length) return;
    measured.mediaKinds[name] = "image";
    if (pics[0].frame) measured.mediaFrames![name] = pics[0].frame;
  };
  if (mode === "image" || mode === "frames") put(START_FIELD, startPic ? [startPic] : [], false);
  if (mode === "frames") put(END_FIELD, endPic ? [endPic] : [], false);
  if (mode === "reference") put(REFERENCE_FIELD, filled.map((r) => r.pic!), true);

  const { startSlot, endSlot } = start;
  const fallbacks = refs.filter((r) => !r.pic && r.fallback).map((r) => ({ name: r.name, fallback: r.fallback! }));
  if (startSlot?.fallback && !startPic) fallbacks.push({ name: startSlot.name, fallback: startSlot.fallback });
  const withFallbacks = fillFallbacks(prompt, fallbacks);
  const framed = startSlot && startPic ? withFallbacks.replace(new RegExp(`@${startSlot.name}\\b`, "gi"), START_PHRASE) : withFallbacks;
  const sentPrompt = member && mode === "reference" ? resolveMentions(framed, names, member.model.slug) : framed;
  const values: Values = { ...shownSettings, ...(field ? { [field.name]: sentPrompt } : {}), ...media };
  const price = member ? prices.find((p) => p.slug === member.model.slug) : undefined;
  const estimate = member ? coinsFor(price, () => member.model.estimate(values, measured)) : null;
  const limitErrors = member?.model.check?.(values, measured) ?? {};

  const uploading = isPending(startPic) || isPending(endPic) || refs.some((r) => isPending(r.pic));
  const broken = [startPic, endPic, ...refs.map((r) => r.pic)].some((p) => p?.error);
  const emptyMentions = promptMentions(prompt).filter((n) => refs.some((r) => r.name === n && !r.pic && !r.fallback));
  const strayMentions = promptMentions(prompt).filter((n) => !refs.some((r) => r.name === n) && n !== startSlot?.name);
  const missing = [
    ...refs.filter((r) => r.required && !r.pic).map((r) => r.label),
    ...(startSlot?.required && !startPic ? [startSlot.label] : []),
    ...(endSlot?.required && !endPic ? [endSlot.label] : []),
  ];
  const switchTo = member ? null : (families.find((f) => resolveMode(f.family, inputs) !== null)?.family ?? null);
  const busy = submitting || job?.status === "running" || job?.status === "queued";

  const server = error?.kind === "fields" ? error.fields : {};
  const errs = { ...limitErrors, ...clientErrors, ...server };
  const refError = errs[REFERENCE_FIELD] ?? (refs.some((r) => r.required && !r.pic) && clientErrors.missing ? "Add the pictures this template starts from." : undefined) ?? (emptyMentions.length ? `Add a picture for ${emptyMentions.map((n) => `@${n}`).join(", ")}, or take it out of the prompt.` : undefined);

  /**
   * A picture was placed that the current model cannot take: move to the
   * closest model that can, same maker first, keeping sound when it was on.
   */
  const ensureMode = (needed: InputMode) => {
    if (supports(family, needed)) return;
    const wantSound = settings.audio !== false && family.members.some((m) => m.model.fields.some((x) => x.name === "audio"));
    const hasSound = (f: ModelFamily) => f.members.some((m) => m.mode === needed && m.model.fields.some((x) => x.name === "audio"));
    const here = families.find((f) => f.family.id === family.id)?.fromCoins ?? 0;
    // Closest in price first, so a switch does not jump to the most expensive model.
    const fits = families.filter((f) => supports(f.family, needed)).sort((a, b) => Math.abs((a.fromCoins ?? 0) - here) - Math.abs((b.fromCoins ?? 0) - here));
    const next =
      fits.find((f) => modelMaker(f.family.id) === modelMaker(family.id) && (!wantSound || hasSound(f.family))) ??
      fits.find((f) => !wantSound || hasSound(f.family)) ??
      fits[0];
    if (!next) return;
    setFamilyId(next.family.id);
    setSwitchNote(`Switched to ${next.family.label}, which takes ${needed === "reference" ? (kind === "video" ? "characters and products" : "your images") : needed === "frames" ? "an end frame" : "a start frame"}.`);
  };

  const mention = (name: string) => {
    const el = promptRef.current;
    const at = el ? el.selectionStart : prompt.length;
    const before = prompt.slice(0, at);
    const pad = before && !/\s$/.test(before) ? " " : "";
    const next = `${before}${pad}@${name} ${prompt.slice(at)}`;
    setPrompt(next);
    requestAnimationFrame(() => {
      el?.focus();
      const pos = before.length + pad.length + name.length + 2;
      el?.setSelectionRange(pos, pos);
    });
  };

  const applyExample = (ex: RunnerExample) => {
    const target = families.find((f) => f.family.members.some((m) => m.model.slug === ex.model));
    if (target) setFamilyId(target.family.id);
    setPrompt(ex.prompt);
    setSettings((prev) => ({ ...prev, ...ex.settings }));
    setClientErrors({});
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (missing.length) {
      setClientErrors({ missing: `Add ${missing.join(" and ").replace(/\bYour\b/g, "your")} to start.` });
      return;
    }
    if (!member || uploading || broken || emptyMentions.length) return;
    const { errors } = validateValues(member.model, values);
    setClientErrors(errors);
    if (Object.keys(errors).length || Object.keys(limitErrors).length) return;
    void run(member.model.slug, values, member.toolId);
  };

  const templateRefs = refs.some((r) => r.fixed);
  const showFrames = kind === "video" && (Boolean(startPic) || Boolean(endPic) || Boolean(startSlot) || (supports(family, "image") && !templateRefs));
  const showEnd = supports(family, "frames") || Boolean(endPic) || Boolean(endSlot);
  const optionalSlots = refs.some((r) => r.fixed && r.fallback) || Boolean(startSlot?.fallback);
  const showRefs = refs.length > 0 || (refLimit > 0 && !startSlot);
  const noun = kind === "video" ? "video" : "image";

  const framesBlock = showFrames ? (
          <fieldset className="grid gap-2">
            <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Frames</legend>
            <div className="grid grid-cols-2 gap-2">
              <PictureSlot
                label={startSlot?.label ?? "Start frame"}
                kind={startSlot?.kind ?? "character"}
                pic={startPic}
                library={library}
                disabled={busy}
                error={Boolean(errs[START_FIELD])}
                aspect="aspect-[16/11]"
                onUpload={(file) => (setStartPic(startUpload(file, (p) => setStartPic((prev) => (prev ? { ...prev, ...p } : prev)))), ensureMode(endPic ? "frames" : "image"))}
                onLibrary={(p) => (setStartPic(libraryPic(p)), ensureMode(endPic ? "frames" : "image"))}
                onRemove={() => setStartPic(null)}
              />
              {showEnd ? (
                <PictureSlot
                  label={endSlot?.label ?? "End frame (optional)"}
                  kind="photo"
                  pic={endPic}
                  library={library}
                  disabled={busy || !startPic}
                  error={Boolean(errs[END_FIELD])}
                  aspect="aspect-[16/11]"
                  onUpload={(file) => (setEndPic(startUpload(file, (p) => setEndPic((prev) => (prev ? { ...prev, ...p } : prev)))), ensureMode("frames"))}
                  onLibrary={(p) => (setEndPic(libraryPic(p)), ensureMode("frames"))}
                  onRemove={() => setEndPic(null)}
                />
              ) : (
                <p className="self-center text-[12.5px] leading-snug text-ink-3">{family.label} starts from your image. Pick a model with an end frame to set where it lands.</p>
              )}
            </div>
            {errs[START_FIELD] || errs[END_FIELD] ? <p className="text-[13px] text-danger">{errs[START_FIELD] ?? errs[END_FIELD]}</p> : null}
          </fieldset>
        ) : null;

  const refsBlock = showRefs ? (
          <fieldset className="grid gap-2">
            <legend className="mb-1.5 flex w-full items-baseline justify-between gap-2 text-[13px] font-medium text-ink-2">
              {kind === "video" ? "Characters and products" : "Images"}
              {refLimit ? <span className="text-[12px] font-normal text-ink-3">{`${filled.length} of ${refLimit}`}</span> : null}
            </legend>
            <ReferenceSlots
              slots={refs}
              setSlots={setRefs}
              limit={Math.max(refLimit, refs.length)}
              library={library}
              disabled={busy}
              addLabel={kind === "video" ? "Add a character or product" : "Add an image"}
              error={refError}
              onPlace={() => ensureMode("reference")}
            />
          </fieldset>
        ) : null;

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,27rem)_1fr]">
      <form onSubmit={onSubmit} className="grid content-start gap-5" aria-label={`Generate ${noun}`}>
        {start.template ? (
          <Link href={start.template.href} className="flex items-center gap-2.5 rounded-panel border border-line bg-surface-2/70 px-3 py-2 text-[13px] text-ink-2 transition-colors hover:border-line-strong hover:text-ink">
            <LayoutTemplate className="size-4 shrink-0 text-signal" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">
              Template: <span className="font-medium text-ink">{start.template.name}</span>
            </span>
            <span className="text-ink-3">View</span>
          </Link>
        ) : null}

        <FamilyPicker kind={kind} families={families} value={familyId} onChange={(id) => (setFamilyId(id), setClientErrors({}), setSwitchNote(null))} disabled={busy} />
        {switchNote ? <p className="-mt-2 text-[12.5px] text-ink-3">{switchNote}</p> : null}

        <div className="grid gap-1.5">
          <div className="flex items-baseline justify-between">
            <label htmlFor="gen-prompt" className="text-[13px] font-medium text-ink-2">
              Prompt{field && !field.required ? " (optional)" : ""}
            </label>
            {field ? <span className="tabular text-[12px] text-ink-3">{`${prompt.length.toLocaleString("en-US")} / ${field.maxLength.toLocaleString("en-US")}`}</span> : null}
          </div>
          <Textarea
            ref={promptRef}
            id="gen-prompt"
            rows={5}
            maxLength={field?.maxLength}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={mode === "reference" || refs.length ? PLACEHOLDER[kind].reference : (field?.placeholder ?? PLACEHOLDER[kind].text)}
            disabled={busy || !field}
            aria-invalid={errs.prompt ? true : undefined}
          />
          {refs.length ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <AtSign className="size-3.5 text-ink-3" aria-hidden="true" />
              {refs.map((r) => (
                <button key={r.id} type="button" onClick={() => mention(r.name)} disabled={busy} className="h-6 rounded-full border border-line bg-surface px-2 text-[12px] font-medium text-ink-2 hover:border-ink-3 hover:text-ink">
                  @{r.name}
                </button>
              ))}
              <span className="text-[12px] text-ink-3">Write a name in the prompt to place that picture.</span>
            </div>
          ) : null}
          {errs.prompt ? <p className="text-[13px] text-danger">{errs.prompt}</p> : null}
          {strayMentions.length && refs.length ? <p className="text-[12.5px] text-ink-3">{strayMentions.map((n) => `@${n}`).join(", ")} is not one of your pictures, so it is sent as written.</p> : null}
        </div>

        {templateRefs ? refsBlock : framesBlock}
        {templateRefs ? framesBlock : refsBlock}

        {optionalSlots ? <p className="-mt-2 text-[12.5px] leading-snug text-ink-3">Pictures are optional here. Leave a slot empty and the template uses its own words for it.</p> : null}

        {!member ? (
          <Notice tone="warning" title="Not with this model">
            {unsupportedReason(family, inputs, kind)}
            {switchTo ? (
              <>
                {" "}
                <button type="button" onClick={() => (setFamilyId(switchTo.id), setClientErrors({}))} className="font-medium underline underline-offset-4">
                  Switch to {switchTo.label}
                </button>
              </>
            ) : null}
          </Notice>
        ) : null}
        {clientErrors.missing ? (
          <p role="alert" className="-mt-2 text-[13px] text-danger">
            {clientErrors.missing}
          </p>
        ) : null}

        {settingFields(shown.model).length ? (
          <div className="grid gap-4">
            {settingFields(shown.model).map((f) => (
              <ScalarField key={`${shown.model.slug}-${f.name}`} field={f} value={shownSettings[f.name]} onChange={(v) => setSettings((prev) => ({ ...prev, [f.name]: v }))} error={errs[f.name]} disabled={busy} />
            ))}
          </div>
        ) : null}

        <div className="sticky bottom-4 grid gap-3 rounded-feature border border-line bg-surface/95 p-4 shadow-2 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
            <span className="flex items-center gap-2 text-ink-3">
              <Coins className="size-4" aria-hidden="true" /> Cost
            </span>
            <span className="tabular font-medium">{estimate === null ? (member ? "Unavailable" : "Change the inputs") : `${estimate.toLocaleString("en-US")} computational credits`}</span>
          </div>
          <Button type="submit" variant="signal" size="lg" disabled={busy || uploading || broken || estimate === null}>
            {busy ? <Spinner /> : <Sparkles />}
            {uploading ? "Uploading..." : busy ? "Working..." : `Generate ${noun}`}
          </Button>
          <p className="text-center text-[12px] text-ink-3">Failed runs are refunded automatically.</p>
        </div>
      </form>

      <section aria-live="polite" aria-label="Result" className="grid content-start gap-4">
        {error?.kind === "coins" ? (
          <Notice tone="warning" title="Not enough computational credits">
            This run needs {error.required.toLocaleString("en-US")} computational credits and you have {error.balance.toLocaleString("en-US")}.{" "}
            <button type="button" onClick={() => void topUpAndRetry()} className="font-medium underline underline-offset-4">
              Top up and continue
            </button>
          </Notice>
        ) : error?.kind === "message" ? (
          <Notice tone="danger" title="The run did not start">
            {error.message}
          </Notice>
        ) : null}

        {!job ? (
          <RunnerExamples examples={examples} noun={noun} modelLabels={Object.fromEntries(families.flatMap((f) => f.family.members.map((m) => [m.model.slug, f.family.label])))} onUse={applyExample} />
        ) : job.status === "completed" ? (
          <ResultView output={kind} url={job.outputUrl} json={job.outputJson} onAgain={reset} />
        ) : job.status === "failed" ? (
          <Notice tone="danger" title="This run failed">
            {job.errorMessage ? "The model could not complete the request." : "Something went wrong."} Your computational credits were refunded.{" "}
            <button type="button" onClick={reset} className="font-medium underline underline-offset-4">
              Try again
            </button>
          </Notice>
        ) : (
          <div className="grid min-h-[22rem] content-center gap-4 rounded-feature border border-line bg-surface p-8">
            <p className="font-medium">Working on your {noun}</p>
            <Progress value={null} label={`Generating ${noun}`} />
            <p className="text-sm text-ink-3">
              {kind === "video" ? "Video usually takes one to five minutes." : "This usually takes under a minute."} You can leave this page; the result is saved to your library.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
