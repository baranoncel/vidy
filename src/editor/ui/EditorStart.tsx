"use client";

import { ArrowUp, Captions, ChevronLeft, Clapperboard, FileText, ImagePlus, Mic, Music, Scissors, Smartphone, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useRef, useState, type KeyboardEvent } from "react";
import { EDITOR_STYLES } from "@/editor/styles";
import { EDITOR_TEMPLATES, templateMedia, type TemplateInput } from "@/editor/templates";
import { cn } from "@/lib/utils";
import { LoopVideo } from "@/site/media/LoopVideo";
import { ScrollRow } from "@/site/ScrollRow";
import { SoundButton } from "@/site/media/SoundButton";
import { DropOverlay, useWindowFileDrag } from "@/ui/file-drop";
import { LogoMark } from "@/ui/logo";
import { PROMPT_TRANSITION } from "./AgentPanel";
import { StartAbout } from "./StartAbout";

const ACCEPT = "video/mp4,video/quicktime,video/webm,audio/mpeg,audio/mp4,audio/wav,audio/x-m4a,image/png,image/jpeg,image/webp";
const MAX_FILES = 10;

interface QuickAction {
  icon: LucideIcon;
  label: string;
  prompt: string;
  /** Needs the user's own video; picking it opens the file picker when none is added. */
  needsMedia: boolean;
  styleId?: string;
}

const ACTIONS: QuickAction[] = [
  { icon: Smartphone, label: "Make a Reel", prompt: "Turn this into a tight vertical Reel with bold captions, a hook and punch-in zooms.", needsMedia: true, styleId: "bold-reel" },
  { icon: Captions, label: "Add captions", prompt: "Add bold, easy-to-read captions that highlight each word as it is spoken.", needsMedia: true },
  { icon: Scissors, label: "Remove ums and pauses", prompt: "Remove the ums, uhs and long pauses so it feels tight.", needsMedia: true },
  { icon: Clapperboard, label: "Clip the best part", prompt: "Find the strongest 30 seconds and cut it into a clip with captions.", needsMedia: true },
  { icon: FileText, label: "Video from a script", prompt: "Make a 30 second vertical video about ", needsMedia: false },
  { icon: Mic, label: "Add a voiceover", prompt: "Write and add a short voiceover that explains what happens in this video, with captions.", needsMedia: true },
  { icon: Music, label: "Add music", prompt: "Add fitting background music under the whole video, quiet enough for the voice.", needsMedia: true },
];

const EXAMPLES = [
  "Make this a 30 second Reel with bold captions",
  "Make a 30 second video about early mornings with a calm voiceover",
  "Cut the ums and add captions that pop",
  "Turn this podcast into a square clip of the best minute",
];

export interface RecentProject {
  id: string;
  name: string;
  durationMs: number;
  updatedAt: string;
  /** The project's first video or image. */
  thumb?: { kind: "video" | "image"; src: string } | null;
  /** The first request made to the AI editor in this project. */
  prompt?: string | null;
  /** How many requests the AI editor has had in it. */
  turns?: number;
}

const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.round((ms % 60000) / 1000)).padStart(2, "0")}`;

export interface StartRequest {
  text: string;
  files: File[];
  styleId?: string;
  templateId?: string;
}

const kindOf = (f: File) => (f.type.startsWith("video/") ? "Video" : f.type.startsWith("audio/") ? "Audio" : "Image");

/**
 * The editor's first screen: one prompt box, quick actions and styles. On
 * send, the workspace takes over and this box glides into the chat panel.
 */
interface EditorStartProps {
  onStart: (r: StartRequest) => void;
  recent: RecentProject[];
  initialPrompt?: string;
}

export function EditorStart({ onStart, recent, initialPrompt }: EditorStartProps) {
  const [text, setText] = useState(initialPrompt ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const [styleId, setStyleId] = useState<string | undefined>();
  const [templateId, setTemplateId] = useState<string | undefined>();
  const [filter, setFilter] = useState<TemplateInput | "all">("all");
  const [hint, setHint] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const style = styleId ? EDITOR_STYLES.find((s) => s.id === styleId) : undefined;
  const template = templateId ? EDITOR_TEMPLATES.find((t) => t.id === templateId) : undefined;
  // A topic template can go out as it is: the agent then makes its example brief.
  const canSend = text.trim().length > 0 || files.length > 0 || template?.input === "topic";

  const addFiles = useCallback((list: FileList | File[] | null) => {
    const picked = Array.from(list ?? []).filter((f) => /^(video|audio|image)\//.test(f.type));
    if (picked.length) setFiles((prev) => [...prev, ...picked].slice(0, MAX_FILES));
  }, []);
  // A file dropped anywhere on the page joins the prompt.
  const dragging = useWindowFileDrag(addFiles);

  const submit = () => {
    if (!canSend) return;
    // A style alone with a video means "apply it"; text alone with no files means "make it from scratch".
    onStart({ text: text.trim(), files, styleId: template ? undefined : styleId, templateId });
  };

  const pickTemplate = (id: string) => {
    const next = id === templateId ? undefined : id;
    setTemplateId(next);
    const t = EDITOR_TEMPLATES.find((x) => x.id === next);
    if (t) setStyleId(undefined);
    setHint(t?.input === "footage" && files.length === 0 ? "Add your video, then send." : null);
    if (!t) return;
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    area.current?.focus({ preventScroll: true });
  };

  const pickAction = (a: QuickAction) => {
    setTemplateId(undefined);
    setText(a.prompt);
    if (a.styleId) setStyleId(a.styleId);
    setHint(a.needsMedia && files.length === 0 ? "Add the video to edit, then send." : null);
    if (a.needsMedia && files.length === 0) input.current?.click();
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(a.prompt.length, a.prompt.length);
    });
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="surface-editor relative min-h-dvh overflow-x-hidden bg-paper text-ink">
      <DropOverlay show={dragging} title="Drop to add to your video" hint="MP4, MOV or WebM video, MP3 or WAV audio, PNG, JPG or WebP images. Up to 10 files." kinds={["video", "audio", "image"]} />
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[-18rem] -z-0 size-[44rem] -translate-x-1/2 rounded-full bg-signal/10 blur-[140px]" />
      <header className="relative flex h-14 items-center px-3">
        <Link href="/app" className="flex items-center gap-1 rounded-control px-1.5 py-1 text-ink-3 hover:text-ink" aria-label="Back to Vidy">
          <ChevronLeft className="size-4" />
          <LogoMark className="size-6" />
        </Link>
      </header>

      <main className="relative mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)] gap-14 px-4 pb-20 pt-[clamp(2rem,8vh,6rem)]">
        <section aria-labelledby="start-heading" className="mx-auto grid w-full max-w-3xl justify-items-center gap-8 text-center">
          <h1 id="start-heading" className="display text-balance text-[clamp(2.2rem,1.4rem+3.6vw,4.25rem)] leading-[0.95]">
            Say the edit. <span className="text-signal-text">Get the video.</span>
          </h1>
          <p className="lead max-w-[54ch] text-ink-2">
            Drop a video and say what you want, or describe a video and the AI editor makes it: cuts, captions, voiceover, music and AI clips on a real timeline.
          </p>

          <form
            onSubmit={(e) => (e.preventDefault(), submit())}
            style={{ viewTransitionName: PROMPT_TRANSITION }}
            className={cn(
              "grid w-full gap-2 rounded-[22px] border bg-surface p-3 text-left shadow-[0_30px_80px_-30px_rgba(0,0,0,0.7)] transition-[border-color,box-shadow]",
              dragging ? "border-signal shadow-[0_0_0_4px_color-mix(in_oklab,var(--signal)_25%,transparent)]" : "border-line-strong focus-within:border-signal/70",
            )}
          >
            <label htmlFor="start-prompt" className="sr-only">
              What should the video be?
            </label>
            <textarea
              id="start-prompt"
              ref={area}
              rows={3}
              maxLength={2000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKey}
              placeholder={template?.ask ?? EXAMPLES[1]}
              className="min-h-[5.5rem] w-full resize-none bg-transparent px-2 pt-1.5 text-[17px] leading-relaxed outline-none placeholder:text-ink-3 focus-visible:shadow-none focus-visible:outline-none"
            />
            {files.length || style || template ? (
              <ul className="flex flex-wrap gap-1.5 px-1" aria-label="Added">
                {files.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="flex h-8 max-w-[16rem] items-center gap-2 rounded-full border border-line bg-surface-2 pl-3 pr-1 text-[12.5px]">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-ink-3">{kindOf(f)}</span>
                    <span className="truncate">{f.name}</span>
                    <button type="button" onClick={() => setFiles((prev) => prev.filter((_, k) => k !== i))} aria-label={`Remove ${f.name}`} className="grid size-6 place-items-center rounded-full text-ink-3 hover:bg-surface-3 hover:text-ink">
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
                {template ? (
                  <li className="flex h-8 items-center gap-2 rounded-full border border-signal/40 bg-signal/10 pl-3 pr-1 text-[12.5px]">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-signal-text">Template</span>
                    {template.name}
                    <button type="button" onClick={() => pickTemplate(template.id)} aria-label={`Remove the ${template.name} template`} className="grid size-6 place-items-center rounded-full text-ink-3 hover:bg-surface-3 hover:text-ink">
                      <X className="size-3.5" />
                    </button>
                  </li>
                ) : null}
                {style && !template ? (
                  <li className="flex h-8 items-center gap-2 rounded-full border border-signal/40 bg-signal/10 pl-3 pr-1 text-[12.5px]">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-signal-text">Style</span>
                    {style.name}
                    <button type="button" onClick={() => setStyleId(undefined)} aria-label={`Remove the ${style.name} style`} className="grid size-6 place-items-center rounded-full text-ink-3 hover:bg-surface-3 hover:text-ink">
                      <X className="size-3.5" />
                    </button>
                  </li>
                ) : null}
              </ul>
            ) : null}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => input.current?.click()}
                className="flex h-9 items-center gap-2 rounded-full border border-line px-3.5 text-[13px] font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
              >
                <ImagePlus className="size-4" aria-hidden="true" /> Add media
              </button>
              <span className="hidden text-[12px] text-ink-3 sm:inline">{hint ?? "Video, audio or images, or drop them here"}</span>
              <button
                type="submit"
                disabled={!canSend}
                aria-label="Start editing"
                className="ml-auto grid size-10 place-items-center rounded-full bg-signal text-signal-ink shadow-[0_8px_30px_-6px_color-mix(in_oklab,var(--signal)_60%,transparent)] transition-[transform,opacity] active:scale-95 disabled:opacity-35 disabled:shadow-none"
              >
                <ArrowUp className="size-5" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>

        <section aria-label="Quick starts">
          <ScrollRow label="quick starts">
            {ACTIONS.map((a) => (
              <li key={a.label} className="shrink-0">
                <button
                  type="button"
                  onClick={() => pickAction(a)}
                  className="grid min-h-[7.25rem] w-[11.5rem] content-between gap-5 rounded-panel border border-line bg-surface p-4 text-left transition-[border-color,transform] hover:-translate-y-0.5 hover:border-line-strong"
                >
                  <a.icon className="size-5 text-ink-2" aria-hidden="true" />
                  <span className="text-[14px] font-medium">{a.label}</span>
                </button>
              </li>
            ))}
          </ScrollRow>
        </section>

        <section aria-labelledby="templates-heading" className="grid gap-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="grid gap-1">
              <h2 id="templates-heading" className="text-[15px] font-semibold">
                Templates for social video
              </h2>
              <p className="text-[12.5px] text-ink-3">Every example was made in this editor from the template&apos;s plan. Pick one, add your video or a topic, send.</p>
            </div>
            <div role="radiogroup" aria-label="Show templates" className="flex rounded-full border border-line bg-surface p-1">
              {(
                [
                  ["all", "All"],
                  ["footage", "Edit your video"],
                  ["topic", "From a topic"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={filter === id}
                  onClick={() => setFilter(id)}
                  className={cn("rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors", filter === id ? "bg-surface-3 text-ink" : "text-ink-3 hover:text-ink")}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
            {EDITOR_TEMPLATES.filter((t) => filter === "all" || t.input === filter).map((t) => {
              const media = templateMedia(t);
              const on = t.id === templateId;
              return (
                <li key={t.id} data-media className="relative">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => pickTemplate(t.id)}
                    className={cn("group grid w-full gap-2.5 text-left", on && "[&_.frame]:ring-2 [&_.frame]:ring-signal")}
                  >
                    <span className="frame relative block aspect-[9/16] overflow-hidden rounded-media bg-surface-2 ring-1 ring-line transition-transform duration-300 group-hover:-translate-y-1">
                      <LoopVideo
                        src={media.video}
                        poster={media.poster}
                        width={media.width}
                        height={media.height}
                        label={`${t.name} example made in the Vidy editor`}
                        soundSrc={media.soundSrc}
                        className={cn("size-full", t.aspect === "9:16" ? "object-cover" : "object-contain")}
                      />
                      <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10.5px] font-medium text-white backdrop-blur-md">
                        {t.input === "footage" ? "Your video" : "From a topic"}
                      </span>
                    </span>
                    <span className="grid gap-1 px-0.5">
                      <span className="text-[13.5px] font-semibold">{t.name}</span>
                      <span className="line-clamp-2 text-[12px] leading-snug text-ink-3">{t.description}</span>
                    </span>
                  </button>
                  {media.soundSrc ? <SoundButton label={`${t.name} example`} className="absolute right-2 top-2" /> : null}
                </li>
              );
            })}
          </ul>
        </section>

        {recent.length ? (
          <section aria-labelledby="recent-heading" className="grid gap-4">
            <h2 id="recent-heading" className="text-[15px] font-semibold">
              Your projects
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((p) => (
                <li key={p.id}>
                  <Link href={`/app/editor/${p.id}`} className="group flex gap-3.5 rounded-panel border border-line bg-surface p-3 transition-[border-color,background-color] hover:border-line-strong hover:bg-surface-2">
                    <span className="relative grid h-20 w-14 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-surface-3 ring-1 ring-line">
                      {p.thumb?.kind === "video" ? (
                        <video src={`${p.thumb.src}#t=0.5`} preload="metadata" muted playsInline aria-hidden="true" className="size-full object-cover" />
                      ) : p.thumb?.kind === "image" ? (
                        // eslint-disable-next-line @next/next/no-img-element -- user media on the CDN, any size
                        <img src={p.thumb.src} alt="" loading="lazy" className="size-full object-cover" />
                      ) : (
                        <Clapperboard className="size-5 text-ink-3" aria-hidden="true" />
                      )}
                    </span>
                    <span className="grid min-w-0 content-center gap-1">
                      <span className="truncate text-[14px] font-medium">{p.name}</span>
                      {p.prompt ? <span className="line-clamp-2 text-[12.5px] leading-snug text-ink-2">{p.prompt}</span> : null}
                      <span className="tabular text-[11.5px] text-ink-3">
                        {clock(p.durationMs)}
                        {p.turns ? ` · ${p.turns} ${p.turns === 1 ? "request" : "requests"}` : ""} · edited {new Date(p.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <StartAbout />
      </main>
      <input ref={input} type="file" accept={ACCEPT} multiple className="sr-only" onChange={(e) => (addFiles(e.target.files), (e.target.value = ""))} />
    </div>
  );
}
