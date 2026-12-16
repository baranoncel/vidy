import { Check, Sparkles } from "lucide-react";

/**
 * Illustration of an editing-agent session, drawn in HTML so it is crisp,
 * themeable and light. It is labelled as an example: the numbers in it are
 * part of the illustration, not claims about results.
 */

const WORDS: { w: string; cut?: boolean }[] = [
  { w: "So" , cut: true }, { w: "um,", cut: true }, { w: "the" }, { w: "first" }, { w: "three" }, { w: "seconds" },
  { w: "decide" }, { w: "whether" }, { w: "you", cut: true }, { w: "know,", cut: true }, { w: "people" }, { w: "keep" }, { w: "watching." },
];

const STEPS = [
  "Transcribed 2:41 of speech, word by word",
  "Cut 14 filler words and 3 long pauses",
  "Added captions in the Bold style",
  "Checked 12 frames: no clipped words",
];

export function AgentDemo() {
  return (
    <figure className="surface-editor relative isolate overflow-hidden rounded-media border border-line bg-paper text-ink shadow-3">
      <figcaption className="sr-only">
        Example of the Vidy editing agent removing filler words from a transcript and adding captions.
      </figcaption>
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <span className="size-2.5 rounded-full bg-surface-3" />
        <span className="size-2.5 rounded-full bg-surface-3" />
        <span className="size-2.5 rounded-full bg-surface-3" />
        <span className="ml-3 eyebrow">Example edit</span>
      </div>

      <div className="grid md:grid-cols-[1.45fr_1fr]">
        <div className="grid gap-4 border-line p-4 md:border-r">
          {/* Preview frame */}
          <div className="relative aspect-video overflow-hidden rounded-[14px] bg-[radial-gradient(120%_90%_at_30%_20%,oklch(34%_0.05_250),oklch(16%_0.01_260)_70%)]">
            <div className="absolute inset-x-[30%] bottom-0 top-[18%] rounded-t-full bg-[linear-gradient(180deg,oklch(42%_0.03_60),oklch(26%_0.02_40))] opacity-90" />
            <div className="absolute left-1/2 top-[10%] size-[17%] -translate-x-1/2 rounded-full bg-[oklch(55%_0.05_60)]" />
            <p className="absolute inset-x-0 bottom-[9%] text-center text-[clamp(0.8rem,2.2vw,1.3rem)] font-extrabold uppercase tracking-tight text-white [text-shadow:0_2px_0_oklch(0%_0_0/0.5)]">
              the first <span className="rounded-[4px] bg-signal px-1 text-signal-ink">three</span> seconds
            </p>
          </div>

          {/* Transcript */}
          <p className="flex flex-wrap gap-x-1.5 gap-y-1 text-[13px] leading-relaxed">
            {WORDS.map((t, i) =>
              t.cut ? (
                <span key={i} className="rounded-[4px] bg-danger-soft px-1 text-danger line-through decoration-danger/70">
                  {t.w}
                </span>
              ) : (
                <span key={i} className="text-ink-2">
                  {t.w}
                </span>
              ),
            )}
          </p>

          {/* Timeline */}
          <div className="relative grid gap-1.5 overflow-hidden rounded-[12px] bg-surface p-2.5">
            <div className="flex h-7 gap-1">
              <span className="w-[22%] rounded-[5px] bg-track-video/80" />
              <span className="w-[9%] rounded-[5px] border border-dashed border-signal/60" />
              <span className="w-[31%] rounded-[5px] bg-track-video/80" />
              <span className="w-[6%] rounded-[5px] border border-dashed border-signal/60" />
              <span className="flex-1 rounded-[5px] bg-track-video/80" />
            </div>
            <div className="flex h-4 gap-1">
              <span className="w-[22%] rounded-[4px] bg-track-caption/70" />
              <span className="w-[9%]" />
              <span className="w-[31%] rounded-[4px] bg-track-caption/70" />
              <span className="w-[6%]" />
              <span className="flex-1 rounded-[4px] bg-track-caption/70" />
            </div>
            <div className="flex h-4 gap-1">
              <span className="flex-1 rounded-[4px] bg-track-audio/60" />
            </div>
            <span aria-hidden="true" className="demo-playhead pointer-events-none absolute inset-y-1 left-[4%] w-full">
              <span className="block h-full w-0.5 rounded-full bg-signal shadow-[0_0_12px_var(--signal)]" />
            </span>
          </div>
        </div>

        {/* Agent chat */}
        <div className="grid content-start gap-3 p-4">
          <div className="ml-auto max-w-[90%] rounded-[14px] rounded-br-[4px] bg-surface-3 px-3.5 py-2.5 text-[13px] leading-snug">
            Cut the ums and long pauses, then add bold captions.
          </div>
          <div className="grid gap-2.5 rounded-[14px] rounded-bl-[4px] border border-line bg-surface px-3.5 py-3 text-[13px]">
            <p className="flex items-center gap-1.5 font-medium">
              <Sparkles className="size-3.5 text-signal" aria-hidden="true" /> Done. 2:41 is now 2:12.
            </p>
            <ul className="grid gap-1.5">
              {STEPS.map((s) => (
                <li key={s} className="flex gap-2 text-ink-2">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" />
                  {s}
                </li>
              ))}
            </ul>
            <div className="mt-1 flex gap-1.5">
              <span className="rounded-[7px] bg-signal px-2 py-1 text-[12px] font-medium text-signal-ink">Keep changes</span>
              <span className="rounded-[7px] border border-line-strong px-2 py-1 text-[12px] text-ink-2">Undo all</span>
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}
