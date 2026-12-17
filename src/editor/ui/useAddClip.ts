"use client";

import { useCallback, useEffect } from "react";
import { create } from "zustand";
import { addAsset, addItem, newMediaItem, removeAsset, setCanvas, updateAsset, type Project } from "@/editor/model";
import { applyCaptions, captionStyleFor } from "@/lib/editor/agent-tools";
import { applyGeneratedMedia } from "@/editor/generated";
import { extractAudio, NoAudioError } from "@/app-shell/tools/extract-audio";
import { measureLoudness } from "@/app-shell/tools/measure-loudness";
import { localMediaInfo, uploadFile } from "@/app-shell/tools/upload";
import { useAuthGate } from "@/auth/AuthGate";
import { wordsFromScribe } from "@/lib/editor/transcript";
import { useEditor } from "./store";

export type ClipStage = "uploading" | "generating" | "transcribing" | "ready" | "error";

export interface ClipStatus {
  name: string;
  stage: ClipStage;
  progress: number;
  message?: string;
  /** "info" is a passing note (no speech in a music file), not a failure. */
  tone?: "info";
}

const SCRIBE = "fal-ai/elevenlabs/speech-to-text";
const POLL_MS = 2500;
/** Longest a transcription may take before the editor stops waiting (the job still finishes in the library). */
const TRANSCRIBE_TIMEOUT_MS = 15 * 60 * 1000;

const even = (n: number) => Math.max(16, Math.round(n / 2) * 2);

/** A canvas with the clip's shape, at most 1920 on the long side. */
function canvasFor(width: number, height: number) {
  const scale = Math.min(1, 1920 / Math.max(width, height));
  return { width: even(width * scale), height: even(height * scale) };
}

async function waitForJob(jobId: string): Promise<{ outputJson: unknown }> {
  const started = Date.now();
  while (Date.now() - started < TRANSCRIBE_TIMEOUT_MS) {
    await new Promise((r) => setTimeout(r, POLL_MS));
    const res = await fetch(`/api/jobs/${jobId}`);
    if (!res.ok) continue;
    const { job } = (await res.json()) as { job: { status: string; outputJson: unknown; errorMessage: string | null } };
    if (job.status === "completed") return job;
    if (job.status === "failed" || job.status === "cancelled") throw new Error("Transcription failed. Your computational credits were refunded.");
  }
  throw new Error("Transcription is taking too long. Try again later.");
}

/** Longest a generation may take before the editor stops waiting. */
const GENERATE_TIMEOUT_MS = 20 * 60 * 1000;

async function waitForOutput(jobId: string): Promise<string> {
  const started = Date.now();
  while (Date.now() - started < GENERATE_TIMEOUT_MS) {
    await new Promise((r) => setTimeout(r, POLL_MS));
    const res = await fetch(`/api/jobs/${jobId}`);
    if (!res.ok) continue;
    const { job } = (await res.json()) as { job: { status: string; outputUrl: string | null; errorMessage: string | null } };
    if (job.status === "completed" && job.outputUrl) return job.outputUrl;
    if (job.status === "failed" || job.status === "cancelled") throw new Error("The generation failed. Your computational credits were refunded.");
  }
  throw new Error("The generation is taking too long. It will appear in your library when it finishes.");
}

/** Length and size of a finished file, read by the browser. */
function remoteMediaInfo(url: string, kind: "video" | "audio" | "image"): Promise<{ durationMs?: number; width?: number; height?: number }> {
  return new Promise((resolve) => {
    if (kind === "image") {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => resolve({});
      img.src = url;
      return;
    }
    const el = document.createElement(kind === "video" ? "video" : "audio");
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      const v = el as HTMLVideoElement;
      resolve({
        durationMs: Number.isFinite(el.duration) && el.duration > 0 ? Math.round(el.duration * 1000) : undefined,
        ...(kind === "video" && v.videoWidth ? { width: v.videoWidth, height: v.videoHeight } : {}),
      });
    };
    el.onerror = () => resolve({});
    el.src = url;
  });
}

/**
 * Adds a video or audio file to the project: uploads it, places it at the end
 * of the timeline, then transcribes its speech (ElevenLabs Scribe, billed like
 * any transcription run) so the agent and the transcript editor can use it.
 */
/** Jobs this tab is already polling, so a re-render or a second hook never polls twice. */
const polling = new Set<string>();
/** Assets whose loudness this tab has measured or is measuring. */
const measured = new Set<string>();

type StatusMap = Record<string, ClipStatus>;

/**
 * Upload and transcription progress, outside any component: the workspace can
 * remount mid-upload (the refresh after sign-in does that) without losing it.
 */
const useClipStatus = create<{ status: StatusMap; setStatus: (fn: (prev: StatusMap) => StatusMap) => void }>((set) => ({
  status: {},
  setStatus: (fn) => set((s) => ({ status: fn(s.status) })),
}));

export function useAddClip() {
  const { requireAuth, requireCredits } = useAuthGate();
  const status = useClipStatus((s) => s.status);
  const setStatus = useClipStatus((s) => s.setStatus);
  const edit = useEditor((s) => s.edit);

  const patch = useCallback((id: string, p: Partial<ClipStatus>) => setStatus((prev) => ({ ...prev, [id]: { ...prev[id], ...p } })), [setStatus]);

  const finishTranscription = useCallback(
    async (assetId: string, jobId: string) => {
      if (polling.has(jobId)) return;
      polling.add(jobId);
      try {
        const job = await waitForJob(jobId);
        const words = wordsFromScribe(job.outputJson);
        const language = (job.outputJson as { language_code?: string } | null)?.language_code || "en";
        let kind: string | undefined;
        edit("Transcribe", (p) => {
          kind = p.assets[assetId]?.kind;
          if (!p.assets[assetId]) return p;
          const preset = p.assets[assetId].autoCaptions;
          let next = updateAsset(p, { assetId, patch: { transcript: { language: language.slice(0, 32), words }, transcriptJobId: undefined, autoCaptions: undefined } });
          // A generated voiceover asked for captions: add them now that its words are timed.
          if (preset && words.length) {
            try {
              next = applyCaptions(next, captionStyleFor(next, preset)).project;
            } catch {
              // No captionable words after all; the voiceover itself is still added.
            }
          }
          return next;
        }, `add-${assetId}`);
        patch(assetId, {
          stage: "ready",
          progress: 1,
          tone: words.length ? undefined : "info",
          message: words.length ? undefined : kind === "audio" ? "No speech in it, so it plays as music or sound." : "No speech found, so captions and speech cuts do not apply to it.",
        });
      } catch (err) {
        edit("Transcription failed", (p) => (p.assets[assetId] ? updateAsset(p, { assetId, patch: { transcriptJobId: undefined, autoCaptions: undefined } }) : p), `add-${assetId}`);
        patch(assetId, { stage: "error", message: err instanceof Error ? err.message : "Transcription failed." });
      } finally {
        polling.delete(jobId);
      }
    },
    [edit, patch],
  );

  /** Starts transcribing a file that is already stored, and waits for the words. */
  const transcribeUrl = useCallback(
    async (id: string, audioUrl: string) => {
      const start = () =>
        fetch("/api/tools/transcribe/run", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ model: SCRIBE, values: { source: audioUrl, speakers: false } }),
        });
      type StartBody = { jobId?: string; error?: string; details?: { required?: number; balance?: number } };
      let run = await start();
      let body = (await run.json().catch(() => ({}))) as StartBody;
      // Not enough computational credits: top up in place, then transcribe the same clip.
      if (run.status === 402 && (await requireCredits({ required: body.details?.required ?? 0, balance: body.details?.balance }))) {
        run = await start();
        body = (await run.json().catch(() => ({}))) as StartBody;
      }
      if (run.status === 402) throw new Error("Not enough computational credits to transcribe this clip.");
      if (!run.ok || !body.jobId) throw new Error(body.error || "Transcription could not start.");
      const jobId = body.jobId;
      // Saved with the project, so a reload mid-transcription picks the job up again.
      edit("Transcribe", (p) => (p.assets[id] ? updateAsset(p, { assetId: id, patch: { transcriptJobId: jobId } }) : p), `add-${id}`);
      await finishTranscription(id, jobId);
    },
    [edit, finishTranscription, requireCredits],
  );

  /** Waits for a generation the AI editor started, then swaps the finished file in at its real length. */
  const finishGeneration = useCallback(
    async (assetId: string, jobId: string, name: string) => {
      if (polling.has(jobId)) return;
      polling.add(jobId);
      patch(assetId, { name, stage: "generating", progress: 0 });
      try {
        const url = await waitForOutput(jobId);
        const asset = useEditor.getState().history.present.assets[assetId];
        if (!asset) return;
        const info = await remoteMediaInfo(url, asset.kind);
        const swapped = edit(`Generated ${asset.name}`, (p) => applyGeneratedMedia(p, assetId, url, info), `gen-${assetId}`);
        if (!swapped) throw new Error("The generated file could not be placed on the timeline.");
        patch(assetId, { stage: "ready", progress: 1 });
        if (asset.autoCaptions) {
          patch(assetId, { stage: "transcribing", progress: 0 });
          try {
            await transcribeUrl(assetId, url);
            patch(assetId, { stage: "ready", progress: 1 });
          } catch (err) {
            // The voiceover itself is fine: keep it, drop only the caption request.
            edit("Captions failed", (p) => (p.assets[assetId] ? updateAsset(p, { assetId, patch: { autoCaptions: undefined, transcriptJobId: undefined } }) : p), `gen-${assetId}`);
            patch(assetId, { stage: "error", message: err instanceof Error ? err.message : "Captions could not be made for this voiceover." });
          }
        }
      } catch (err) {
        edit("Generation failed", (p) => (p.assets[assetId] ? removeAsset(p, { assetId }) : p), `gen-${assetId}`);
        patch(assetId, { stage: "error", message: err instanceof Error ? err.message : "The generation failed. Your computational credits were refunded." });
      } finally {
        polling.delete(jobId);
      }
    },
    [edit, patch, transcribeUrl],
  );

  // Generations the AI editor started, including ones still running from before a reload.
  const assets = useEditor((s) => s.history.present.assets);
  useEffect(() => {
    for (const asset of Object.values(assets)) {
      const jobId = asset.generationJobId;
      if (!jobId || polling.has(jobId)) continue;
      // Sets state only after awaiting the job, never during this effect.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void finishGeneration(asset.id, jobId, asset.name);
    }
  }, [assets, finishGeneration]);

  // Picks up transcriptions that were still running when the page was left.
  const project = useEditor((s) => s.history.present);
  useEffect(() => {
    for (const asset of Object.values(project.assets)) {
      const jobId = asset.transcriptJobId;
      if (!jobId || asset.transcript || polling.has(jobId)) continue;
      // Sets state only after awaiting the job, never during this effect.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void finishTranscription(asset.id, jobId);
    }
  }, [project.assets, finishTranscription]);

  // Clips transcribed before loudness was measured (or by another tab): measure once, so cuts land in silence.
  useEffect(() => {
    for (const asset of Object.values(project.assets)) {
      if (measured.has(asset.id) || asset.envelope || asset.generationJobId || asset.kind === "image" || asset.hasAudio === false) continue;
      if (!asset.transcript?.words.length || !/^https:\/\//.test(asset.src)) continue;
      measured.add(asset.id);
      void measureLoudness(asset.src, asset.durationMs).then((envelope) => {
        if (envelope) edit("Measure sound", (p) => (p.assets[asset.id] && !p.assets[asset.id].envelope ? updateAsset(p, { assetId: asset.id, patch: { envelope } }) : p), `sound-${asset.id}`);
      });
    }
  }, [project.assets, edit]);

  const add = useCallback(
    async (file: File, opts: { transcribe: boolean } = { transcribe: true }) => {
      if (!(await requireAuth("Create a free account to edit your video. It comes with 500 computational credits."))) return;
      if (!(await useEditor.getState().ensureProject())) return;
      const kind = file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : file.type.startsWith("image/") ? "image" : null;
      if (!kind) return;
      const id = crypto.randomUUID();
      setStatus((prev) => ({ ...prev, [id]: { name: file.name, stage: "uploading", progress: 0 } }));
      try {
        const info = await localMediaInfo(file);
        const durationMs = kind === "image" ? 5000 : Math.round((info.seconds ?? 0) * 1000);
        if (kind !== "image" && durationMs <= 0) throw new Error("We could not read this file's length. Try an MP4, MOV or WebM file.");
        const { url } = await uploadFile(file, (progress) => patch(id, { progress }));

        let hasAudio = kind !== "image";
        let audioFile: File | null = null;
        if (kind === "video" && opts.transcribe) {
          try {
            audioFile = await extractAudio(file, file.name);
          } catch (err) {
            if (err instanceof NoAudioError) hasAudio = false;
            else throw err;
          }
        }

        edit(`Add ${file.name}`, (p: Project) => {
          let next = p;
          const first = Object.keys(p.assets).length === 0;
          if (first && info.frame && kind !== "audio") next = setCanvas(next, canvasFor(info.frame.width, info.frame.height));
          next = addAsset(next, {
            asset: {
              id,
              kind,
              name: file.name.slice(0, 300),
              src: url,
              ...(kind === "image" ? {} : { durationMs }),
              ...(info.frame ? { width: info.frame.width, height: info.frame.height } : {}),
              ...(kind === "image" ? {} : { hasAudio }),
            },
          });
          const end = next.tracks.filter((t) => t.kind === (kind === "audio" ? "audio" : "video")).flatMap((t) => t.items).reduce((m, i) => Math.max(m, i.start + i.duration), 0);
          return addItem(next, { item: newMediaItem({ assetId: id, duration: durationMs, start: kind === "audio" ? 0 : end, fit: "contain" }), placement: "first-free" });
        }, `add-${id}`);

        if (!opts.transcribe || !hasAudio || kind === "image") {
          patch(id, { stage: "ready", progress: 1 });
          return;
        }

        patch(id, { stage: "transcribing", progress: 0 });
        const audio = audioFile ?? file;
        // Loudness for clean cuts, measured from the local file while the transcript is made.
        measured.add(id);
        void measureLoudness(audio, durationMs).then((envelope) => {
          if (envelope) edit(`Add ${file.name}`, (p) => (p.assets[id] ? updateAsset(p, { assetId: id, patch: { envelope } }) : p), `add-${id}`);
        });
        const { url: audioUrl } = await uploadFile(audio, (progress) => patch(id, { progress: progress * 0.3 }));
        await transcribeUrl(id, audioUrl);
      } catch (err) {
        patch(id, { stage: "error", message: err instanceof Error ? err.message : "Something went wrong." });
      }
    },
    [requireAuth, edit, transcribeUrl, patch, setStatus],
  );

  // A transcription resumed after a reload has no status of its own yet; show it as running.
  const resumed = Object.fromEntries(
    Object.values(project.assets)
      .filter((a) => a.transcriptJobId && !a.transcript && !status[a.id])
      .map((a): [string, ClipStatus] => [a.id, { name: a.name, stage: "transcribing", progress: 0 }]),
  );
  return { add, status: { ...resumed, ...status } };
}
