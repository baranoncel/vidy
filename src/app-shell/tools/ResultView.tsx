"use client";

import { ExpandButton } from "@/ui/lightbox";
import { Copy, Download, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { buildCues, fromElevenLabsWords, toSrt, toTxt, toVtt } from "@/lib/captions/subtitles";
import type { ToolOutput } from "@/lib/tools/fal-tools";
import { Button } from "@/ui/button";
import { AudioPlayer } from "@/ui/player/AudioPlayer";
import { VideoPlayer } from "@/ui/player/VideoPlayer";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** R2 is cross-origin, so the download attribute is ignored; fetch the bytes and save them instead. */
async function saveUrl(url: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const blob = await res.blob();
    const name = url.split("/").pop()?.split("?")[0] || "vidy-output";
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch {
    window.open(url, "_blank", "noopener");
  }
}

function Transcript({ json }: { json: unknown }) {
  const [copied, setCopied] = useState(false);
  const data = useMemo(() => {
    const raw = (json ?? {}) as { words?: unknown[]; language_code?: string };
    const words = fromElevenLabsWords((raw.words ?? []) as Parameters<typeof fromElevenLabsWords>[0]);
    return { words, cues: buildCues(words), text: toTxt(words), language: raw.language_code };
  }, [json]);

  if (!data.words.length) return <p className="text-sm text-ink-3">No speech was found in this file.</p>;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(data.text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          <Copy /> {copied ? "Copied" : "Copy text"}
        </Button>
        <Button size="sm" variant="outline" onClick={() => download("transcript.txt", data.text, "text/plain")}>
          <Download /> TXT
        </Button>
        <Button size="sm" variant="outline" onClick={() => download("subtitles.srt", toSrt(data.cues), "application/x-subrip")}>
          <Download /> SRT
        </Button>
        <Button size="sm" variant="outline" onClick={() => download("subtitles.vtt", toVtt(data.cues), "text/vtt")}>
          <Download /> VTT
        </Button>
        {data.language ? <span className="ml-auto text-[13px] text-ink-3">Language: {data.language}</span> : null}
      </div>
      <div className="max-h-[28rem] overflow-y-auto whitespace-pre-wrap rounded-panel border border-line bg-surface p-4 text-[15px] leading-relaxed scrollbar-thin">
        {data.text}
      </div>
    </div>
  );
}

interface ResultViewProps {
  output: ToolOutput;
  url: string | null;
  json: unknown;
  onAgain: () => void;
}

export function ResultView({ output, url, json, onAgain }: ResultViewProps) {
  return (
    <div className="grid gap-4">
      {output === "transcript" ? (
        <Transcript json={json} />
      ) : url ? (
        <div className="grid gap-3">
          <div className="group relative overflow-hidden rounded-feature border border-line bg-[repeating-conic-gradient(var(--surface-2)_0_25%,var(--surface)_0_50%)] bg-[length:20px_20px]">
            {output === "video" || output === "image" ? (
              <ExpandButton media={{ kind: output, src: url, title: "Your result" }} className="absolute right-3 top-3 z-10 opacity-100" />
            ) : null}
            {output === "video" ? (
              <VideoPlayer src={url} label="Your result" videoClassName="max-h-[60vh]" />
            ) : output === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element -- output host is our storage
              <img src={url} alt="Generated result" className="max-h-[60vh] w-full object-contain" />
            ) : (
              <div className="p-6">
                <AudioPlayer src={url} label="Your result" />
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void saveUrl(url)}>
              <Download /> Download
            </Button>
            <Button variant="outline" onClick={onAgain}>
              <RotateCcw /> Run again
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
