import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { LoopVideo } from "@/site/media/LoopVideo";
import { Button } from "@/ui/button";

const CDN = "https://cdn.vidy.ai/site/editor-demo";

/**
 * A real AI editor run: the prompts below were typed into the editor, the
 * step lines are what it reported, and "after" is its unretouched export.
 */
const TURNS = [
  { ask: "Remove the ums and uhs.", did: ["Removed 2 filler words (1.2 s)"] },
  {
    ask: "Make it a vertical Reel: bold captions that highlight each word, a short hook at the top, one punch-in zoom on the last sentence.",
    did: ["Changed the shape to 9:16 (fills the frame)", "Added bold-pop captions (4 lines)", "Added text “I edit by talking” at 0.0 s", "Added 1 punch-in zoom"],
  },
];

export function EditorShowcase({ headingLevel = "h2" }: { headingLevel?: "h1" | "h2" }) {
  const Heading = headingLevel;
  return (
    <section aria-labelledby="editor-showcase-heading" className="stage relative isolate overflow-hidden">
      <div aria-hidden="true" className="absolute -left-40 top-1/3 -z-10 size-[40rem] rounded-full bg-signal/10 blur-3xl" />
      <div className="page grid gap-14 py-[var(--space-section)] lg:grid-cols-[1fr_1.05fr] lg:items-center">
        <div className="grid content-start gap-7">
          <p className="eyebrow">AI video editor</p>
          <Heading id="editor-showcase-heading" className="h2 max-w-[14ch] text-balance text-white">
            Say the edit. <span className="text-signal">Watch it happen.</span>
          </Heading>
          <p className="lead max-w-[50ch]">
            Upload a talking video and Vidy transcribes every word. Then tell the AI editor what you want: it cuts, captions, reframes and zooms on a real timeline you can undo.
          </p>
          <ol className="grid gap-4" aria-label="A real AI editor conversation">
            {TURNS.map((t) => (
              <li key={t.ask} className="grid gap-2">
                <p className="ml-auto max-w-[88%] rounded-panel rounded-br-[4px] bg-white/10 px-4 py-2.5 text-[15px] text-white">{t.ask}</p>
                <ul className="grid max-w-[88%] gap-1.5 rounded-panel border border-white/10 bg-black/40 p-3">
                  {t.did.map((d) => (
                    <li key={d} className="flex items-start gap-2 text-sm text-white/75">
                      <Check className="mt-0.5 size-4 shrink-0 text-signal" aria-hidden="true" />
                      {d}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild variant="signal" size="lg">
              <Link href="/app/editor/new">
                Open the AI editor <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="lg" className="text-white hover:bg-white/10">
              <Link href="/tools/ai-video-editor">What it can do</Link>
            </Button>
          </div>
        </div>

        <EditorBeforeAfter />
      </div>
    </section>
  );
}

/** The real before clip and the AI editor's exported Reel, overlapped. */
export function EditorBeforeAfter() {
  return (
    <figure className="grid gap-5">
      {/* A fixed-ratio stage: the Reel (40% wide, 9:16) is 0.71 of the width tall, so 0.75 always holds both. */}
      <div className="relative aspect-[4/3]">
        <div className="absolute bottom-[6%] left-0 w-[66%]">
          <div className="overflow-hidden rounded-media shadow-3 ring-1 ring-white/10">
            <LoopVideo src={`${CDN}/before.mp4`} poster={`${CDN}/before.jpg`} width={1280} height={720} label="Before: the original 8 second clip, with ums and uhs, in 16:9" />
          </div>
          <span className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-white/80">Before · 16:9 · 8.0 s</span>
        </div>
        <div className="absolute right-0 top-[3%] w-[40%]">
          <div className="overflow-hidden rounded-[1.4rem] shadow-3 ring-4 ring-[#0a0a0b]">
            <LoopVideo src={`${CDN}/after.mp4`} poster={`${CDN}/after.jpg`} width={720} height={1280} label="After: the AI editor's 9:16 Reel with captions, a hook title and a zoom" />
          </div>
          <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-signal px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-signal-ink">After · 9:16 · 6.8 s</span>
        </div>
      </div>
      <figcaption className="text-[13px] text-white/55">
        The original clip was generated with Veo 3.1 Fast. The Reel is the AI editor&rsquo;s unretouched export after two requests: remove the ums and uhs, then make it a vertical Reel with captions, a hook and a zoom.
      </figcaption>
    </figure>
  );
}
