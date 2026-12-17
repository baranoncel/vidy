"use client";

import { Lock, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/ui/button";
import { Notice, Progress, Spinner } from "@/ui/feedback";
import { DropZone } from "./DropZone";
import { NO_WEBCODECS, ToolCanceledError, codecName, explainError, missingWebCodecs } from "./errors";
import { formatBytes, formatTime } from "./format";
import { OptionsPanel } from "./OptionsPanel";
import { OPS, initialOptions, isOpId, maxBytesFor, optionsFor, validate, type OpId, type SourceInfo, type ToolOptions } from "./ops";
import { ResultPanel } from "./ResultPanel";
import { probe, requiredApis, runOp, type ToolResult } from "./run";
import { useObjectUrl } from "./useObjectUrl";
import { AudioPlayer } from "@/ui/player/AudioPlayer";
import { VideoPlayer } from "@/ui/player/VideoPlayer";

type Phase = "empty" | "probing" | "ready" | "running" | "done";

const noSubscribe = () => () => {};

/** A free tool that runs entirely in the browser. Renders nothing for an unknown op. */
export function BrowserTool({ op }: { op: string }) {
  return isOpId(op) ? <Tool op={op} /> : null;
}

function Tool({ op }: { op: OpId }) {
  const spec = OPS[op];
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState<SourceInfo | null>(null);
  const [options, setOptions] = useState<ToolOptions>(() => initialOptions(op));
  const [phase, setPhase] = useState<Phase>("empty");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ToolResult | null>(null);
  const controller = useRef<AbortController | null>(null);
  const pickId = useRef(0);
  const preview = useRef<HTMLMediaElement | null>(null);
  const inputUrl = useObjectUrl(file);
  const unsupported = useSyncExternalStore(noSubscribe, () => missingWebCodecs(window, requiredApis(op)), () => false);
  const maxBytes = maxBytesFor(op);

  useEffect(() => () => controller.current?.abort(), []);

  async function pick(next: File) {
    controller.current?.abort();
    const id = ++pickId.current;
    setResult(null);
    setError(null);
    if (next.size > maxBytes) {
      setError(`This file is ${formatBytes(next.size)}. Files up to ${formatBytes(maxBytes)} work here.`);
      return;
    }
    setFile(next);
    setSource(null);
    setPhase("probing");
    try {
      const info = await probe(op, next);
      if (id !== pickId.current) return;
      setSource(info);
      setOptions((prev) => optionsFor(op, info, prev));
      setPhase("ready");
    } catch (e) {
      if (id !== pickId.current) return;
      console.error("[browser-tool] could not read file", e);
      setFile(null);
      setPhase("empty");
      setError(explainError(e));
    }
  }

  async function run() {
    if (!file || !source) return;
    const problem = validate(op, options, source);
    if (problem) {
      setError(problem);
      return;
    }
    const ac = new AbortController();
    controller.current = ac;
    setError(null);
    setProgress(0);
    setPhase("running");
    try {
      const out = await runOp(op, file, options, source, { signal: ac.signal, onProgress: setProgress });
      if (ac.signal.aborted) return;
      setResult(out);
      setPhase("done");
    } catch (e) {
      if (e instanceof ToolCanceledError || ac.signal.aborted) {
        setPhase("ready");
        return;
      }
      console.error(`[browser-tool] ${op} failed`, e);
      setError(explainError(e));
      setPhase("ready");
    }
  }

  function reset() {
    controller.current?.abort();
    pickId.current += 1;
    setFile(null);
    setSource(null);
    setResult(null);
    setError(null);
    setPhase("empty");
  }

  const busy = phase === "running";

  return (
    <section aria-label={spec.action} className="relative rounded-feature border border-white/10 bg-surface p-1.5 text-ink shadow-3" data-op={op} data-phase={phase}>
      <header className="flex items-center justify-between gap-3 px-3.5 pb-2 pt-1.5">
        <span className="tabular flex items-center gap-2 text-[11.5px] uppercase tracking-[0.08em] text-ink-3">
          <span className="size-1.5 rounded-full bg-signal shadow-[0_0_10px_var(--signal)]" aria-hidden="true" />
          Runs on this device
        </span>
        <span className="flex items-center gap-1.5 text-[12px] text-ink-3">
          <Lock className="size-3.5" aria-hidden="true" /> Nothing is uploaded
        </span>
      </header>

      <div className="grid gap-5 rounded-[18px] border border-line bg-surface-2/50 p-4 sm:p-5">
        {unsupported ? <Notice tone="warning">{NO_WEBCODECS}</Notice> : null}

        {phase === "empty" ? <DropZone input={spec.input} maxLabel={formatBytes(maxBytes)} onFile={pick} /> : null}

        {phase === "probing" ? (
          <div className="grid min-h-[17rem] place-items-center rounded-panel border border-line bg-paper/60">
            <span className="flex items-center gap-3 text-sm text-ink-2">
              <Spinner label="Reading file" /> Reading {file?.name}
            </span>
          </div>
        ) : null}

        {(phase === "ready" || phase === "running") && file && source ? (
          <>
            <FileHeader file={file} source={source} onFile={pick} onClear={reset} disabled={busy} op={op} />
            <InputPreview op={op} url={inputUrl} source={source} mediaRef={preview} />
            <OptionsPanel
              op={op}
              options={options}
              source={source}
              onChange={(patch) => setOptions((prev) => ({ ...prev, ...patch }))}
              currentTime={() => preview.current?.currentTime ?? null}
              disabled={busy}
            />
            {busy ? (
              <div className="grid gap-3 rounded-panel border border-line bg-paper/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <span role="status" className="tabular text-sm text-ink-2">
                    Working on this device&hellip; {Math.round(progress * 100)}%
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => controller.current?.abort()}>
                    Cancel
                  </Button>
                </div>
                <Progress value={progress} label="Progress" className="h-2 [&>div]:bg-signal" />
              </div>
            ) : (
              <Button size="xl" variant="signal" onClick={run} disabled={unsupported} className="w-full">
                {spec.action}
              </Button>
            )}
          </>
        ) : null}

        {phase === "done" && result && file ? (
          <ResultPanel
            result={result}
            inputBytes={file.size}
            onAgain={() => {
              setResult(null);
              setPhase("ready");
            }}
            onReset={reset}
          />
        ) : null}

        {error ? (
          <Notice tone="danger" title="That did not work">
            {error}
          </Notice>
        ) : null}
      </div>
    </section>
  );
}

interface FileHeaderProps {
  op: OpId;
  file: File;
  source: SourceInfo;
  onFile: (f: File) => void;
  onClear: () => void;
  disabled: boolean;
}

function FileHeader({ op, file, source, onFile, onClear, disabled }: FileHeaderProps) {
  const meta = [
    formatBytes(file.size),
    source.duration > 0 ? formatTime(source.duration) : null,
    source.video ? `${source.video.width}x${source.video.height}` : null,
    source.video?.codec ? codecName(source.video.codec) : null,
    source.audio ? codecName(source.audio.codec) : OPS[op].input === "image" ? null : "no sound",
  ].filter(Boolean);
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="grid min-w-0 gap-1">
        <p className="truncate font-semibold tracking-tight text-ink">{file.name}</p>
        <p className="tabular text-[12.5px] leading-relaxed text-ink-3">{meta.join(" · ")}</p>
      </div>
      {disabled ? null : (
        <div className="flex shrink-0 items-center gap-1">
          <DropZone input={OPS[op].input} maxLabel="" onFile={onFile} compact />
          <Button size="icon" variant="ghost" onClick={onClear} aria-label="Remove file">
            <X />
          </Button>
        </div>
      )}
    </div>
  );
}

interface InputPreviewProps {
  op: OpId;
  url: string | null;
  source: SourceInfo;
  mediaRef: React.RefObject<HTMLMediaElement | null>;
}

function InputPreview({ op, url, source, mediaRef }: InputPreviewProps) {
  if (!url) return null;
  const frame = "overflow-hidden rounded-panel bg-black ring-1 ring-white/10";
  if (OPS[op].input === "image") {
    return (
      <div className={frame}>
        {/* eslint-disable-next-line @next/next/no-img-element -- local object URL of the picked file */}
        <img src={url} alt="The picked image" className="checkerboard mx-auto block max-h-56 w-auto max-w-full object-contain" />
      </div>
    );
  }
  if (!source.video) {
    return <AudioPlayer src={url} label="The picked file" mediaRef={(el) => void (mediaRef.current = el)} />;
  }
  return (
    <div className={frame}>
      <VideoPlayer src={url} muted label="Preview of the picked video" videoClassName="mx-auto max-h-56" compact mediaRef={(el) => void (mediaRef.current = el)} />
    </div>
  );
}
