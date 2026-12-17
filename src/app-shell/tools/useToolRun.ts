"use client";

import { useAuthGate } from "@/auth/AuthGate";
import { useCallback, useEffect, useRef, useState } from "react";
import { followStream, streamEndMessage, toRunStatus, type RunStatus, type StreamHandle } from "@/lib/hooks/follow-stream";
import type { Values } from "@/lib/tools/fal-tools";

export interface JobView {
  id: string;
  status: RunStatus;
  outputUrl: string | null;
  outputJson: unknown;
  estCoins: number | null;
  errorMessage: string | null;
}

export type RunError =
  | { kind: "coins"; required: number; balance: number }
  | { kind: "fields"; fields: Record<string, string> }
  | { kind: "message"; message: string };

type JobUpdate = { status?: string; outputUrl?: string | null; errorMessage?: string | null; estCoins?: number };

async function fetchJob(id: string): Promise<Partial<JobView>> {
  const res = await fetch(`/api/jobs/${id}`);
  if (!res.ok) return {};
  const { job } = (await res.json()) as { job: { status: string; outputUrl: string | null; outputJson: unknown; estCoins: number; errorMessage: string | null } };
  return { status: toRunStatus(job.status, "running"), outputUrl: job.outputUrl, outputJson: job.outputJson, estCoins: job.estCoins, errorMessage: job.errorMessage };
}

/** Submit one fal tool run and follow it to the end. */
const SIGN_IN_REASON = "Create a free account to generate. It comes with 500 computational credits.";

export function useToolRun(toolId: string, onSettled?: () => void) {
  const { requireAuth, requireCredits } = useAuthGate();
  const [job, setJob] = useState<JobView | null>(null);
  const [error, setError] = useState<RunError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const stream = useRef<StreamHandle | null>(null);
  const lastRun = useRef<[string, Values, string | undefined] | null>(null);

  useEffect(() => () => stream.current?.close(), []);

  const follow = useCallback(
    (id: string) => {
      stream.current?.close();
      stream.current = followStream<JobUpdate>(`/api/jobs/${id}/stream`, {
        onUpdate: (u) =>
          setJob((prev) =>
            prev && prev.id === id
              ? { ...prev, status: toRunStatus(u.status, prev.status), outputUrl: u.outputUrl ?? prev.outputUrl, errorMessage: u.errorMessage ?? prev.errorMessage }
              : prev,
          ),
        onEnd: async (reason) => {
          const final = await fetchJob(id);
          setJob((prev) => {
            if (!prev || prev.id !== id) return prev;
            const merged = { ...prev, ...final } as JobView;
            if (reason !== "done" && merged.status !== "completed" && merged.status !== "failed") {
              return reason === "gave-up" ? merged : { ...merged, status: "failed", errorMessage: streamEndMessage(reason) };
            }
            return merged;
          });
          onSettled?.();
        },
      });
    },
    [onSettled],
  );

  const run = useCallback(
    /** toolOverride sends the run to another tool, for the generator that picks its endpoint per run. */
    async (model: string, values: Values, toolOverride?: string) => {
      lastRun.current = [model, values, toolOverride];
      setError(null);
      if (!(await requireAuth(SIGN_IN_REASON))) return;
      setSubmitting(true);
      try {
        const send = () =>
          fetch(`/api/tools/${toolOverride ?? toolId}/run`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ model, values }),
          });
        type RunBody = {
          jobId?: string;
          estCoins?: number;
          error?: string;
          code?: string;
          details?: { required?: number; balance?: number; fields?: Record<string, string> };
        };
        let res = await send();
        // The session ended while the page was open: sign in again in place, then retry once.
        if (res.status === 401 && (await requireAuth("Your session ended. Sign in again to run this."))) res = await send();
        let body = (await res.json().catch(() => ({}))) as RunBody;
        // Not enough computational credits: top up in place, then run the same request again.
        if (res.status === 402 && (await requireCredits({ required: body.details?.required ?? 0, balance: body.details?.balance }))) {
          res = await send();
          body = (await res.json().catch(() => ({}))) as RunBody;
        }
        if (res.status === 402) {
          setError({ kind: "coins", required: body.details?.required ?? 0, balance: body.details?.balance ?? 0 });
          return;
        }
        if (res.status === 422 && body.details?.fields) {
          setError({ kind: "fields", fields: body.details.fields });
          return;
        }
        if (!res.ok || !body.jobId) {
          setError({ kind: "message", message: res.status === 401 ? "Your session ended. Sign in again." : body.error || "The run could not start." });
          return;
        }
        setJob({ id: body.jobId, status: "running", outputUrl: null, outputJson: null, estCoins: body.estCoins ?? null, errorMessage: null });
        follow(body.jobId);
        onSettled?.();
      } catch {
        setError({ kind: "message", message: "Network error. Check your connection and try again." });
      } finally {
        setSubmitting(false);
      }
    },
    [toolId, follow, onSettled, requireAuth, requireCredits],
  );

  /** After a refusal for computational credits: top up in place, then send the same run again. */
  const topUpAndRetry = useCallback(async () => {
    const last = lastRun.current;
    if (!last || error?.kind !== "coins") return;
    if (await requireCredits({ required: error.required, balance: error.balance })) await run(...last);
  }, [error, requireCredits, run]);

  const reset = useCallback(() => {
    stream.current?.close();
    setJob(null);
    setError(null);
  }, []);

  return { job, error, submitting, run, reset, topUpAndRetry };
}
