import { CREATIVE_EXAMPLE } from "@/content/creative-example";
import { StepRow } from "./StepRow";

const STEPS = [
  { title: "Brief it", text: "Say what you are launching and where it will be posted. Add product or character photos to keep them exact." },
  { title: "Check the plan", text: "The agent plans a matching set of images and short videos, each with its price, before anything runs." },
  { title: "Make it and refine", text: "Make the whole set in one click, then ask for changes in the chat: only what you name is redone." },
];

/** Before a plan exists: a real set made with the agent, and how it works. */
export function CreativeEmpty() {
  return (
    <div className="grid gap-10">
      {CREATIVE_EXAMPLE ? (
        <figure className="grid gap-4">
          <figcaption className="relative max-w-[46ch] rounded-[18px] rounded-bl-[6px] bg-ink px-4 py-3 text-[15px] font-medium leading-snug text-ink-inverse shadow-2">
            “{CREATIVE_EXAMPLE.brief}”
          </figcaption>
          <ul className="grid grid-cols-2 items-start gap-4">
            {CREATIVE_EXAMPLE.items.map((x, i) => (
              <li key={x.url} className={`relative overflow-hidden rounded-feature shadow-3 ring-1 ring-line ${i % 2 ? "translate-y-6 rotate-[1.5deg]" : "-rotate-[1deg]"}`} style={{ aspectRatio: x.aspect.replace(":", " / ") }}>
                {x.kind === "video" ? (
                  <video src={x.url} poster={x.poster} autoPlay loop muted playsInline className="size-full object-cover" aria-label={x.title} />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- CDN media
                  <img src={x.url} alt={x.title} loading="lazy" className="size-full object-cover" />
                )}
                <span className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-white backdrop-blur">
                  {x.kind} · {x.aspect}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-6 flex items-center gap-2 text-sm text-ink-3">
            <span className="rounded-full bg-signal px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-signal-ink">Real result</span>
            Planned and made by the creative agent from the brief above.
          </p>
        </figure>
      ) : null}
      <StepRow steps={STEPS} label="How the creative agent works" />
    </div>
  );
}
