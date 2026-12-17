import type { Metadata } from "next";
import { ExpandButton } from "@/ui/lightbox";
import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { ALL_TOOLS } from "@/content/tools";
import { prisma } from "@/lib/db";
import { SignInPanel } from "@/app-shell/SignInPanel";
import { getServerUser } from "@/lib/session";
import { getFalTool, getToolModel } from "@/lib/tools/fal-tools";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/feedback";
import { AudioPlayer } from "@/ui/player/AudioPlayer";
import { VideoPlayer } from "@/ui/player/VideoPlayer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Library", robots: { index: false, follow: false } };

const LIBRARY_SIZE = 60;
const TOOL_PREFIX = "tool:";
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

type Kind = "video" | "image" | "audio" | "transcript" | "file";

function kindOf(url: string | null, output: string | undefined): Kind {
  if (!url) return output === "transcript" ? "transcript" : "file";
  const ext = url.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  if (["mp4", "webm", "mov"].includes(ext)) return "video";
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return "image";
  if (["mp3", "wav", "m4a", "ogg", "flac"].includes(ext)) return "audio";
  return "file";
}

/** Prompt or transcript text to show under a result, when there is one. */
function textOf(job: { inputJson: unknown; outputJson: unknown }, kind: Kind): string | null {
  if (kind === "transcript") {
    const text = (job.outputJson as { text?: unknown } | null)?.text;
    return typeof text === "string" ? text : null;
  }
  const input = job.inputJson as { prompt?: unknown; values?: { prompt?: unknown } } | null;
  const prompt = input?.values?.prompt ?? input?.prompt;
  return typeof prompt === "string" && prompt ? prompt : null;
}

export default async function LibraryPage() {
  const user = await getServerUser();
  if (!user) {
    return (
      <div className="grid gap-8">
        <h1 className="h2">Library</h1>
        <SignInPanel title="Your library" text="Everything you generate is saved here. Create a free account to start, with 500 computational credits." />
      </div>
    );
  }
  const jobs = await prisma.job.findMany({
    where: { userId: user.id, status: "completed", feature: { startsWith: TOOL_PREFIX } },
    orderBy: { createdAt: "desc" },
    take: LIBRARY_SIZE,
    select: { id: true, feature: true, modelSlug: true, outputUrl: true, outputJson: true, inputJson: true, createdAt: true, finalCoins: true, estCoins: true },
  });

  const items = jobs.map((job) => {
    const toolId = job.feature.slice(TOOL_PREFIX.length);
    const fal = getFalTool(toolId);
    const page = ALL_TOOLS.find((t) => t.runner.kind === "fal" && t.runner.toolId === toolId);
    const kind = kindOf(job.outputUrl, fal?.output);
    const model = fal?.models.some((m) => m.slug === job.modelSlug) ? getToolModel(fal, job.modelSlug).label : job.modelSlug;
    return { job, kind, model, toolName: page?.name ?? toolId, toolSlug: page?.slug, text: textOf(job, kind) };
  });

  return (
    <div className="grid gap-8">
      <header className="grid gap-1.5">
        <h1 className="h2">Library</h1>
        <p className="max-w-2xl text-ink-2">Everything you made with the AI tools, newest first.</p>
      </header>
      {items.length === 0 ? (
        <EmptyState
          title="Nothing here yet"
          action={
            <Button asChild>
              <Link href="/app/tools">Open the AI tools</Link>
            </Button>
          }
        >
          Videos, images and transcripts you make appear here.
        </EmptyState>
      ) : (
        <ul className="columns-1 gap-5 sm:columns-2 xl:columns-3 [&>li]:mb-5 [&>li]:break-inside-avoid">
          {items.map(({ job, kind, model, toolName, toolSlug, text }) => (
            <li key={job.id} className="group relative overflow-hidden rounded-panel border border-line bg-surface shadow-1">
              {(kind === "video" || kind === "image") && job.outputUrl ? (
                <ExpandButton media={{ kind, src: job.outputUrl, title: text ?? `${toolName} result`, caption: text ?? undefined }} className="absolute right-2.5 top-2.5 z-10" />
              ) : null}
              {kind === "video" && job.outputUrl ? (
                <VideoPlayer src={job.outputUrl} label={text ?? `${toolName} result`} />
              ) : kind === "image" && job.outputUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- user output of unknown size
                <img src={job.outputUrl} alt={text ?? `${toolName} result`} loading="lazy" decoding="async" className="checkerboard block h-auto w-full" />
              ) : kind === "audio" && job.outputUrl ? (
                <AudioPlayer src={job.outputUrl} label={text ?? `${toolName} result`} preload="none" className="m-3" />
              ) : (
                <div className="flex items-center gap-2 p-4 text-sm text-ink-2">
                  <FileText className="size-4 text-ink-3" aria-hidden="true" /> {kind === "transcript" ? "Transcript" : "File"}
                </div>
              )}
              <div className="grid gap-2 p-4">
                <div className="flex items-center justify-between gap-3 text-[13px] text-ink-3">
                  <span className="truncate">
                    {toolSlug ? (
                      <Link href={`/app/tools/${toolSlug}`} className="font-medium text-ink hover:underline">
                        {toolName}
                      </Link>
                    ) : (
                      <span className="font-medium text-ink">{toolName}</span>
                    )}{" "}
                    · {model}
                  </span>
                  <span className="tabular shrink-0">{date.format(job.createdAt)}</span>
                </div>
                {text ? <p className="line-clamp-3 text-sm leading-relaxed text-ink-2">{text}</p> : null}
                {job.outputUrl ? (
                  <a href={job.outputUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink">
                    <Download className="size-4" aria-hidden="true" /> Open full file
                  </a>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
