import { Captions, Clapperboard, Scissors, Sparkles, Wand2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getServerUser } from "@/lib/session";
import { EditorBeforeAfter } from "@/site/editor/EditorShowcase";
import { Button } from "@/ui/button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "AI video editor", robots: { index: false, follow: false } };

const CAN_DO = [
  { icon: Scissors, title: "Cuts by what is said", text: "Removes ums, long pauses, retakes and any sentence you name, straight from the transcript." },
  { icon: Captions, title: "Word-timed captions", text: "Clean, bold, karaoke or boxed captions that follow every word, in any position." },
  { icon: Clapperboard, title: "Reframes for every platform", text: "9:16 for Reels and TikTok, 1:1, 4:5 or 16:9, filling the frame or keeping it whole." },
  { icon: Wand2, title: "Hooks, zooms and looks", text: "Title text, punch-in zooms on key moments, speed, volume, fades and color looks." },
];

const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.round((ms % 60000) / 1000)).padStart(2, "0")}`;

export default async function EditorHome() {
  const user = await getServerUser();
  const projects = user
    ? await prisma.editorProject.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" }, take: 60, select: { id: true, name: true, durationMs: true, updatedAt: true } })
    : [];
  return (
    <div className="grid gap-12">
      <section className="relative grid gap-10 overflow-hidden rounded-feature border border-line bg-surface p-8 md:p-12 xl:grid-cols-[1fr_minmax(0,30rem)] xl:items-center">
        <div className="grid content-start gap-6">
        <div aria-hidden="true" className="absolute -right-24 -top-24 size-80 rounded-full bg-signal/15 blur-3xl" />
        <p className="eyebrow flex items-center gap-2">
          <Sparkles className="size-3.5 text-signal-text" aria-hidden="true" /> AI video editor
        </p>
        <h1 className="h1 max-w-[18ch]">Tell it the edit. Watch it happen.</h1>
        <p className="lead max-w-[56ch]">
          Upload a talking video. Vidy transcribes every word, then the AI editor cuts, captions and reframes it from a sentence like &ldquo;make this a tight Reel with bold captions&rdquo;. Every change lands on a real timeline you can tweak, undo and export.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="signal" size="lg">
            <Link href="/app/editor/new">Start a new edit</Link>
          </Button>
        </div>
        </div>
        <EditorBeforeAfter />
      </section>

      <section aria-labelledby="can-heading" className="grid gap-5">
        <h2 id="can-heading" className="h3">
          What the AI editor does
        </h2>
        <ul className="grid gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
          {CAN_DO.map((c) => (
            <li key={c.title} className="grid content-start gap-2 bg-surface p-5">
              <c.icon className="size-5 text-signal-text" aria-hidden="true" />
              <h3 className="font-semibold">{c.title}</h3>
              <p className="text-sm text-ink-3">{c.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {projects.length ? (
        <section aria-labelledby="projects-heading" className="grid gap-4">
          <h2 id="projects-heading" className="h3">
            Your projects
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/app/editor/${p.id}`} className="grid gap-1 rounded-panel border border-line bg-surface p-4 transition-colors hover:border-signal">
                  <span className="truncate font-medium">{p.name}</span>
                  <span className="tabular text-[13px] text-ink-3">
                    {fmt(p.durationMs)} · edited {p.updatedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
