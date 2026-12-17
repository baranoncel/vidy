import { STORYBOARD_EXAMPLE } from "@/content/storyboard-example";
import { StepRow } from "../creative/StepRow";

const STEPS = [
  { title: "Nine shots, written for you", text: "Your idea becomes a shot list with varied framing. Change any line before it is drawn." },
  { title: "One sheet, one look", text: "All nine panels are drawn together, so the characters and places match." },
  { title: "Frames that move", text: "The sheet is cut into nine frames. Download them, or turn any one into a clip." },
];

/** Before a plan exists: a real sheet and clip made with this tool, and how it goes. */
export function StoryboardEmpty() {
  const ex = STORYBOARD_EXAMPLE;
  return (
    <div className="grid gap-12 sm:gap-16">
      {ex ? (
        <figure className="relative pb-10 sm:pb-0">
          <div className="stage relative overflow-hidden rounded-feature shadow-3 ring-1 ring-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element -- CDN media with known size */}
            <img src={ex.image} width={ex.width} height={ex.height} alt={`Storyboard sheet made from the idea: ${ex.idea}`} className="block h-auto w-full" />
            <figcaption className="absolute inset-x-0 bottom-0 grid gap-2 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-5 pt-20 sm:pr-[38%]">
              <span className="w-fit rounded-full bg-signal px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-signal-ink">Made with Storyboard 3x3</span>
              <span className="text-balance text-[17px] font-semibold leading-snug text-white sm:text-[20px]">“{ex.idea}”</span>
            </figcaption>
          </div>
          <div className="absolute -bottom-2 right-4 w-[46%] rotate-[1.5deg] overflow-hidden rounded-panel bg-black shadow-3 ring-4 ring-paper sm:-bottom-8 sm:-right-2 sm:w-[32%]">
            <video src={ex.clip.video} poster={ex.clip.poster} autoPlay loop muted playsInline aria-label={`Frame ${ex.clip.frame}, animated`} className="block aspect-video w-full object-cover" />
            <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-white backdrop-blur">Frame {ex.clip.frame}, animated</span>
          </div>
        </figure>
      ) : null}
      <StepRow steps={STEPS} label="How the storyboard works" />
    </div>
  );
}
