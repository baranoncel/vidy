"use client";

import { Clapperboard, ImageIcon, ImagePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { defaultValues, getFalTool, getToolModel, type ToolField, type Values } from "@/lib/tools/fal-tools";
import { prefillQuery } from "@/lib/tools/prefill";
import { cn } from "@/lib/utils";
import { RunButton } from "@/ui/run-button";
import type { ComposerPrice } from "./model-facts";
import { ModelMenu } from "./ModelMenu";
import { SettingMenu, SoundChip } from "./SettingMenu";
import { composerSkin, type ComposerTone } from "./skin";

export type { ComposerPrice } from "./model-facts";

export interface ComposerMode {
  /** fal tool id, e.g. "text-to-video". */
  toolId: string;
  /** Public slug of the app tool page the composer opens. */
  slug: string;
  label: string;
  /** A second way in that starts from the user's own file, e.g. a photo to animate. */
  attach?: { label: string; toolId: string; slug: string; defaultModel?: string };
  /** The model picked at first, when it is not the tool's first model. */
  defaultModel?: string;
}

interface PromptComposerProps {
  modes: ComposerMode[];
  prices: ComposerPrice[];
  /** Ideas shown under the box; clicking one fills the prompt. */
  suggestions?: string[];
  tone?: ComposerTone;
  className?: string;
  /** The model the first mode starts on, e.g. on a model's own page. */
  initialModel?: string;
}

type SelectField = Extract<ToolField, { kind: "select" }>;
const SETTING_FIELDS = ["duration", "aspect", "resolution", "size", "quality"];

function modeIcon(toolId: string) {
  return toolId.includes("image") && !toolId.includes("video") ? ImageIcon : Clapperboard;
}

/** The prompt bar on public pages: pick a model and settings, then continue in the app with everything carried over. */
export function PromptComposer({ modes, prices, suggestions = [], tone = "dark", className, initialModel }: PromptComposerProps) {
  const router = useRouter();
  const skin = composerSkin(tone);
  const [modeIndex, setModeIndex] = useState(0);
  const mode = modes[modeIndex];
  const tool = getFalTool(mode.toolId)!;
  const [modelSlug, setModelSlug] = useState(() => startModel(tool.models, initialModel ?? mode.defaultModel));
  const model = tool.models.some((m) => m.slug === modelSlug) ? getToolModel(tool, modelSlug) : tool.models[0];
  const [settings, setSettings] = useState<Values>({});
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const promptRef = useRef<HTMLTextAreaElement>(null);

  const values: Values = { ...defaultValues(model), ...settings, prompt };
  const promptField = model.fields.find((f) => f.kind === "prompt");
  const selects = SETTING_FIELDS.map((name) => model.fields.find((f): f is SelectField => f.kind === "select" && f.name === name)).filter(
    (f): f is SelectField => !!f && f.options.length > 1,
  );
  const sound = model.fields.find((f) => f.kind === "toggle" && f.name === "audio");
  const needsMedia = model.fields.find((f) => f.kind === "media");
  const maxLength = promptField?.kind === "prompt" ? promptField.maxLength : 2500;
  const placeholder = promptField?.kind === "prompt" && promptField.placeholder ? promptField.placeholder : "Describe what you want to see";
  const promptOptional = promptField?.kind !== "prompt" || !promptField.required;

  const switchMode = (i: number) => {
    setModeIndex(i);
    setModelSlug(startModel(getFalTool(modes[i].toolId)!.models, modes[i].defaultModel));
    setSettings({});
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    // Nothing is charged here: the app opens with the prompt filled in and the
    // price shown. An empty box carries the example it shows, so one click works.
    const example = promptField?.kind === "prompt" ? promptField.placeholder : undefined;
    const text = prompt.trim() || example || "";
    if (!text && !promptOptional) {
      promptRef.current?.focus();
      return;
    }
    setBusy(true);
    const carried: Record<string, string | number | boolean> = {};
    for (const [k, v] of Object.entries(values)) if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") carried[k] = v;
    router.push(`/app/tools/${mode.slug}?${prefillQuery(model.slug, { ...carried, prompt: text })}`);
  };

  const startFromFile = () => {
    const attach = mode.attach;
    const target = attach ? getFalTool(attach.toolId) : undefined;
    if (!attach || !target) return;
    const carried: Record<string, string> = prompt.trim() ? { prompt: prompt.trim() } : {};
    router.push(`/app/tools/${attach.slug}?${prefillQuery(startModel(target.models, attach.defaultModel), carried)}`);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  return (
    <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-3", className)}>
      <form onSubmit={submit} aria-label="Describe what to create" className={cn("@container relative grid gap-1 rounded-[26px] border p-2 backdrop-blur-xl transition-colors", skin.card)}>
        {modes.length > 1 || mode.attach ? (
          <div className="flex items-center justify-between gap-2 px-1.5 pt-1">
            {modes.length > 1 ? (
              <div role="tablist" aria-label="What to create" className={cn("flex gap-0.5 rounded-full p-0.5", tone === "dark" ? "bg-white/[0.06]" : "bg-surface-2")}>
                {modes.map((m, i) => {
                  const Icon = modeIcon(m.toolId);
                  const on = i === modeIndex;
                  return (
                    <button
                      key={m.toolId}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => switchMode(i)}
                      className={cn("flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors sm:px-3.5", on ? skin.pillOn : cn(skin.muted, "hover:text-current"))}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span />
            )}
            {mode.attach ? (
              <button type="button" onClick={startFromFile} className={cn("flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-[12.5px] font-medium transition-colors sm:px-3", skin.muted, "hover:text-current")}>
                <ImagePlus className="size-4" aria-hidden="true" />
                <span className="hidden @[26rem]:inline">{mode.attach.label}</span>
                <span className="@[26rem]:hidden">Use a photo</span>
              </button>
            ) : null}
          </div>
        ) : null}

        <label className="sr-only" htmlFor="composer-prompt">
          Prompt
        </label>
        <textarea
          id="composer-prompt"
          ref={promptRef}
          rows={3}
          value={prompt}
          maxLength={maxLength}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className={cn(
            "min-h-[6.5rem] w-full resize-none bg-transparent px-3 pb-2 pt-2.5 text-[17px] leading-relaxed outline-none focus-visible:shadow-none focus-visible:outline-none sm:text-[18px]",
            tone === "dark" ? "placeholder:text-white/35" : "placeholder:text-ink-3",
          )}
        />

        <div className="grid gap-2 @[30rem]:flex @[30rem]:items-end">
          <div className="hide-scrollbar -mx-2 flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto whitespace-nowrap px-2 [&>*]:shrink-0 @[30rem]:mx-0 @[30rem]:flex-wrap @[30rem]:overflow-visible @[30rem]:px-0">
          {tool.models.length > 1 ? (
            <ModelMenu
              models={tool.models}
              prices={prices}
              value={model.slug}
              onChange={(slug) => {
                setModelSlug(slug);
                setSettings({});
              }}
              tone={tone}
            />
          ) : null}
          {needsMedia ? (
            <span className={cn("flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-dashed px-3.5 text-[13px]", tone === "dark" ? "border-white/25 text-white/70" : "border-line-strong text-ink-3")}>
              <ImagePlus className="size-3.5" aria-hidden="true" /> {needsMedia.label} next
            </span>
          ) : null}
          {selects.map((f) => (
            <SettingMenu key={f.name} field={f} value={String(values[f.name] ?? f.default)} onChange={(v) => setSettings((s) => ({ ...s, [f.name]: v }))} tone={tone} />
          ))}
          {sound ? <SoundChip on={values.audio === true} onToggle={() => setSettings((s) => ({ ...s, audio: values.audio !== true }))} tone={tone} /> : null}
          </div>
          <RunButton
            type="submit"
            size="md"
            busy={busy}
            className="h-12 w-full rounded-full pr-5 @[30rem]:w-auto [&>span:nth-child(2)]:flex-1 [&>span:nth-child(2)]:text-center @[30rem]:[&>span:nth-child(2)]:flex-none"
            label={
              <>
                <span className="hidden @[40rem]:inline">{tool.action}</span>
                <span className="@[40rem]:hidden">{tool.action.split(" ")[0]}</span>
              </>
            }
          />
        </div>
      </form>

      {suggestions.length ? (
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className={skin.muted}>Try</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setPrompt(s)}
              className={cn(
                "max-w-[22rem] truncate rounded-full border px-3 py-1 transition-colors",
                tone === "dark" ? "border-white/12 text-white/75 hover:border-white/35 hover:text-white" : "border-line text-ink-2 hover:border-ink-3",
              )}
            >
              {s}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function startModel(models: { slug: string }[], wanted?: string): string {
  return wanted && models.some((m) => m.slug === wanted) ? wanted : models[0].slug;
}
