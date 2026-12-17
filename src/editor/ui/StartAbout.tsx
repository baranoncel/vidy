import { AudioLines, Captions, Clapperboard, Film, Mic, Music, Scissors, Smartphone, type LucideIcon } from "lucide-react";
import type { FaqItem } from "@/lib/seo";

/**
 * What the AI video agent is, below the start screen's first view: what it
 * does, how it works, what to ask and the FAQ. The same FAQ feeds the page's
 * FAQPage JSON-LD, so the answers on screen and in search stay identical.
 */
const CAPABILITIES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Scissors, title: "Cuts by what is said", text: "Every word is transcribed, so it removes ums, pauses, retakes or a whole topic, and cuts in the quiet between words." },
  { icon: Captions, title: "Word-timed captions", text: "Clean, bold, karaoke or boxed captions that follow each word, at the top, middle or bottom of the frame." },
  { icon: Smartphone, title: "Reels, Shorts and feed", text: "Reframes to 9:16, 1:1, 4:5 or 16:9, adds a hook at the top and punch-in zooms on the key moments." },
  { icon: Film, title: "Stock footage", text: "Finds real clips on Pexels for each line or beat and places them as B-roll. Stock clips cost no computational credits." },
  { icon: Mic, title: "Voiceover", text: "Writes a script to the length you ask and reads it with an ElevenLabs voice, captioned word by word." },
  { icon: Music, title: "Music", text: "Makes an original track to fit the mood and sets it under the voice, or uses the audio file you add." },
  { icon: AudioLines, title: "Sound effects", text: "Whooshes on cuts, pops on titles and ambience under a scene, generated for the moment." },
  { icon: Clapperboard, title: "Videos from a sentence", text: "No footage needed: describe the video and it builds the script, voice, visuals, captions and music on the timeline." },
];

const STEPS = [
  { title: "Drop a video or describe one", text: "Add footage, audio or images, or start from a template or a single sentence about the video you want." },
  { title: "Say the edit", text: "Ask in your own words. The agent plans the edit and makes it on a real timeline, listing every step it took." },
  { title: "Check, change, export", text: "Play it back, ask for changes, undo any turn or edit by hand, then export an MP4 from your browser." },
];

const ASKS = [
  "Cut the ums and long pauses, then add bold captions",
  "Find the strongest 30 seconds and make it a vertical clip",
  "Make a 20 second video about morning routines with a calm voice",
  "Add stock shots of the city over the part about moving",
  "Put quiet lo-fi music under the whole video",
  "Turn this into a square podcast clip with clean captions",
];

export const AGENT_FAQ: FaqItem[] = [
  {
    q: "What is an AI video agent?",
    a: "An AI that edits and makes videos from plain requests. In Vidy you drop a video or describe one, say what you want, and the agent cuts, captions, reframes and adds stock footage, voiceover, music and sound effects on a timeline you can check and change.",
  },
  {
    q: "Can it make a video without any footage?",
    a: "Yes. Describe the video, for example a 20 second explainer about a topic. The agent writes the script, adds a voiceover with captions, covers it with stock clips or AI visuals and puts music under it.",
  },
  {
    q: "What does it cost?",
    a: "Transcribing a clip and each AI turn use computational credits, and the amount is shown under every turn. Stock footage is free. A voiceover, music, sound effect or AI clip is priced in computational credits before it is added. Manual edits, playback and exporting are free, and a new account starts with 500 free computational credits.",
  },
  {
    q: "Can I use the stock footage in my videos?",
    a: "Yes. Stock clips come from Pexels, whose license allows free use in personal and commercial videos without attribution. The Media tab still names each clip's creator.",
  },
  {
    q: "Can I undo what the agent did?",
    a: "Yes. Each AI turn is one step in the project history. Undo removes the whole turn, and you can keep editing by hand in the same project.",
  },
  {
    q: "Which languages does it understand?",
    a: "You can write requests in your own language, and the speech in your video is transcribed in its own language for cuts and captions.",
  },
  {
    q: "How long can my video be?",
    a: "Files up to 500 MB on the Free plan and 2 GB on paid plans. If a recording's transcript is too long for one AI turn, the agent says so and you can split it into shorter projects.",
  },
  {
    q: "Where is the video rendered?",
    a: "In your browser. The export is encoded on your computer and downloads as an MP4; a recent Chrome, Edge or Safari on a computer works best.",
  },
];

export function StartAbout() {
  return (
    <div className="grid gap-24 border-t border-line pt-20">
      <section aria-labelledby="about-heading" className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div className="grid content-start gap-4 lg:sticky lg:top-8">
          <p className="eyebrow text-signal-text">AI video agent</p>
          <h2 id="about-heading" className="display text-balance text-[clamp(1.9rem,1.3rem+2.2vw,3.1rem)] leading-[1]">
            An editor that does the work you describe
          </h2>
          <p className="max-w-[44ch] text-[15px] leading-relaxed text-ink-2">
            Vidy&apos;s AI video agent edits real footage and makes new videos on the same timeline, with the tools a video editor uses and the AI models that fill the gaps.
          </p>
        </div>
        <ul className="grid gap-px overflow-hidden rounded-feature border border-line bg-line sm:grid-cols-2">
          {CAPABILITIES.map((c, i) => (
            <li key={c.title} className="grid content-start gap-3 bg-surface p-5 transition-colors hover:bg-surface-2">
              <span className="flex items-center justify-between">
                <c.icon className="size-5 text-signal-text" aria-hidden="true" />
                <span className="font-mono text-[11px] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
              </span>
              <h3 className="text-[15px] font-semibold">{c.title}</h3>
              <p className="text-[13.5px] leading-relaxed text-ink-3">{c.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="how-heading" className="grid gap-8">
        <h2 id="how-heading" className="display text-[clamp(1.6rem,1.2rem+1.6vw,2.4rem)] leading-none">
          How it works
        </h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative grid content-start gap-3 overflow-hidden rounded-feature border border-line bg-surface p-6">
              <span aria-hidden="true" className="display pointer-events-none absolute -right-2 -top-6 text-[7rem] leading-none text-surface-3">
                {i + 1}
              </span>
              <h3 className="relative text-[16px] font-semibold">{s.title}</h3>
              <p className="relative text-[14px] leading-relaxed text-ink-2">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="ask-heading" className="grid gap-6">
        <h2 id="ask-heading" className="display text-[clamp(1.6rem,1.2rem+1.6vw,2.4rem)] leading-none">
          Things to ask it
        </h2>
        <ul className="flex flex-wrap gap-2">
          {ASKS.map((a) => (
            <li key={a} className="rounded-full border border-line bg-surface px-4 py-2 text-[14px] text-ink-2">
              &ldquo;{a}&rdquo;
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="faq-heading" className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <h2 id="faq-heading" className="display text-[clamp(1.6rem,1.2rem+1.6vw,2.4rem)] leading-none">
          Questions
        </h2>
        <div className="grid divide-y divide-line border-y border-line">
          {AGENT_FAQ.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15.5px] font-medium [&::-webkit-details-marker]:hidden">
                <h3>{f.q}</h3>
                <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full border border-line text-ink-3 transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="pt-3 text-[14.5px] leading-relaxed text-ink-2">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
