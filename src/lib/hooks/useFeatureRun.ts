"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuthGate } from "@/components/auth/AuthGate";
import { uploadToR2 } from "./useJob";
import { followStream, streamEndMessage, type StreamEnd, type StreamHandle } from "./follow-stream";

/**
 * Submit hooks for feature pages. They auth-gate the submit, upload any File
 * inputs to R2, submit the job, follow its SSE stream, and resolve with the
 * real final state once the server reports one.
 *
 *   const fr = useFeatureRun("video");
 *   const final = await fr.run({ prompt, durationSeconds });
 *   // final.status, final.outputUrl, final.estCoins, final.finalCoins, final.errorMessage
 */
export type FeatureRunStatus = "idle" | "uploading" | "queued" | "running" | "completed" | "failed";

export type FeatureRunInput = Record<string, unknown>;

export type FeatureRunState = {
  status: FeatureRunStatus;
  jobId: string | null;
  outputUrl: string | null;
  outputJson: unknown;
  estCoins: number | null;
  finalCoins: number | null;
  errorMessage: string | null;
  modelSlug: string | null;
};

const INITIAL: FeatureRunState = {
  status: "idle",
  jobId: null,
  outputUrl: null,
  outputJson: null,
  estCoins: null,
  finalCoins: null,
  errorMessage: null,
  modelSlug: null,
};

/** Server-side job/run statuses (Prisma `status` columns). */
type ServerStatus = "planning" | "queued" | "running" | "completed" | "failed" | "cancelled" | string;

export function toRunStatus(s: ServerStatus | undefined, fallback: FeatureRunStatus): FeatureRunStatus {
  switch (s) {
    case "completed":
      return "completed";
    case "failed":
    case "cancelled":
      return "failed";
    case "queued":
      return "queued";
    case "planning":
    case "running":
      return "running";
    default:
      return fallback;
  }
}

/** Upload every File (or File[]) value to R2 and return the input with public URLs in their place. */
async function resolveUploads(input: FeatureRunInput): Promise<Record<string, unknown>> {
  const entries = await Promise.all(
    Object.entries(input).map(async ([key, value]): Promise<[string, unknown]> => {
      if (value instanceof File) return [key, (await uploadToR2(value)).publicUrl];
      if (Array.isArray(value) && value.length > 0 && value.every((x) => x instanceof File)) {
        const urls = await Promise.all((value as File[]).map(async (f) => (await uploadToR2(f)).publicUrl));
        return [key, urls];
      }
      return [key, value];
    }),
  );
  return Object.fromEntries(entries);
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

/** Shared lifecycle: upload, submit, follow the stream, resolve with the final state. */
function useRunLifecycle() {
  const [state, setState] = useState<FeatureRunState>(INITIAL);
  const streamRef = useRef<StreamHandle | null>(null);

  useEffect(() => () => streamRef.current?.close(), []);

  const stopStream = useCallback(() => {
    streamRef.current?.close();
    streamRef.current = null;
  }, []);

  const execute = useCallback(
    async <U,>(params: {
      input: FeatureRunInput;
      submit: (resolved: Record<string, unknown>) => Promise<FeatureRunState>;
      streamUrl: (id: string) => string;
      applyUpdate: (prev: FeatureRunState, update: U) => FeatureRunState;
    }): Promise<FeatureRunState> => {
      stopStream();
      setState({ ...INITIAL, status: "uploading" });

      let started: FeatureRunState;
      try {
        const resolved = await resolveUploads(params.input);
        setState((s) => ({ ...s, status: "queued" }));
        started = await params.submit(resolved);
      } catch (err) {
        const failed: FeatureRunState = { ...INITIAL, status: "failed", errorMessage: errorText(err, "Submit failed") };
        setState(failed);
        return failed;
      }
      setState(started);

      return new Promise<FeatureRunState>((resolve) => {
        let snapshot = started;
        streamRef.current = followStream<U>(params.streamUrl(started.jobId as string), {
          onUpdate: (u) => {
            snapshot = params.applyUpdate(snapshot, u);
            setState(snapshot);
          },
          onEnd: (reason: StreamEnd) => {
            streamRef.current = null;
            const note = streamEndMessage(reason);
            // "gave-up" keeps the real (unfinished) status: the job may still complete.
            const final: FeatureRunState =
              reason === "missing" || reason === "disconnected"
                ? { ...snapshot, status: snapshot.status === "completed" ? "completed" : "failed", errorMessage: snapshot.errorMessage ?? note }
                : { ...snapshot, errorMessage: snapshot.errorMessage ?? note };
            setState(final);
            resolve(final);
          },
        });
      });
    },
    [stopStream],
  );

  const reset = useCallback(() => {
    stopStream();
    setState(INITIAL);
  }, [stopStream]);

  return { state, execute, reset };
}

async function postJson(url: string, body: unknown, failLabel: string): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : `${failLabel} (${res.status})`);
  }
  return data;
}

type JobUpdate = {
  status?: ServerStatus;
  outputUrl?: string | null;
  finalCoins?: number | null;
  estCoins?: number | null;
  errorMessage?: string | null;
};

export function useFeatureRun(feature: string) {
  const { requireAuth } = useAuthGate();
  const { state, execute, reset } = useRunLifecycle();

  const run = useCallback(
    async (input: FeatureRunInput, opts: { modelSlug?: string } = {}): Promise<FeatureRunState> => {
      const result = await requireAuth(() =>
        execute<JobUpdate>({
          input,
          submit: async (resolved) => {
            const data = await postJson(`/api/feature/${feature}`, { input: resolved, modelSlug: opts.modelSlug }, "Submit failed");
            return {
              ...INITIAL,
              status: data.status === "running" ? "running" : "queued",
              jobId: String(data.jobId),
              estCoins: typeof data.estCoins === "number" ? data.estCoins : null,
              modelSlug: typeof data.modelSlug === "string" ? data.modelSlug : null,
            };
          },
          streamUrl: (id) => `/api/jobs/${id}/stream`,
          applyUpdate: (prev, u) => ({
            ...prev,
            status: toRunStatus(u.status, prev.status),
            outputUrl: u.outputUrl ?? prev.outputUrl,
            finalCoins: u.finalCoins ?? prev.finalCoins,
            estCoins: u.estCoins ?? prev.estCoins,
            errorMessage: u.errorMessage ?? prev.errorMessage,
          }),
        }),
      );
      // undefined only when the user closed the sign-in dialog without signing in
      return result ?? { ...INITIAL, errorMessage: "Sign in to continue" };
    },
    [feature, requireAuth, execute],
  );

  return { ...state, run, reset };
}

type AgentUpdate = {
  status?: ServerStatus;
  finalOutputUrl?: string | null;
  steps?: unknown;
  errorMessage?: string | null;
  totalEstCoins?: number;
  totalFinalCoins?: number | null;
};

/** Same shape, for multi-step pipelines on `/api/agent/runs` (UGC promo, dubbing, stories, clips…). */
export function useAgentRun(templateId?: string) {
  const { requireAuth } = useAuthGate();
  const { state, execute, reset } = useRunLifecycle();

  const run = useCallback(
    async (
      input: FeatureRunInput,
      opts: { prompt?: string; templateId?: string } = {},
    ): Promise<FeatureRunState> => {
      const chosenTemplate = opts.templateId ?? templateId;
      const result = await requireAuth(() =>
        execute<AgentUpdate>({
          input,
          submit: async (resolved) => {
            const data = await postJson(
              "/api/agent/runs",
              { prompt: opts.prompt ?? "", templateId: chosenTemplate, inputs: resolved },
              "Agent submit failed",
            );
            const plan = data.plan as { totalEstCoins?: number } | undefined;
            return {
              ...INITIAL,
              status: "running",
              jobId: String(data.runId),
              estCoins: plan?.totalEstCoins ?? null,
              modelSlug: chosenTemplate ?? null,
            };
          },
          streamUrl: (id) => `/api/agent/runs/${id}/stream`,
          applyUpdate: (prev, u) => ({
            ...prev,
            status: toRunStatus(u.status, prev.status),
            outputUrl: u.finalOutputUrl ?? prev.outputUrl,
            outputJson: u.steps ?? prev.outputJson,
            errorMessage: u.errorMessage ?? prev.errorMessage,
            estCoins: u.totalEstCoins ?? prev.estCoins,
            finalCoins: u.totalFinalCoins ?? prev.finalCoins,
          }),
        }),
      );
      return result ?? { ...INITIAL, errorMessage: "Sign in to continue" };
    },
    [templateId, requireAuth, execute],
  );

  return { ...state, run, reset };
}
