/**
 * Follows a server-sent-events stream from our job/agent stream routes until
 * it reaches a terminal state.
 *
 * Server contract (see src/app/api/jobs/[id]/stream and agent/runs/[id]/stream):
 *   event: update     data: JSON snapshot
 *   event: done       terminal; the last update is final
 *   event: timeout    the server stopped polling, but the job may still be running
 *   event: run-error  the job/run no longer exists
 *
 * A server `timeout` (or a platform cutting the function short) is not a
 * failure: long video jobs outlive one stream, so we reconnect until
 * `deadlineMs` passes. EventSource also reconnects by itself after a dropped
 * connection, so a browser `error` only counts once the source is CLOSED.
 */
export type StreamEnd = "done" | "gave-up" | "missing" | "disconnected";

export interface FollowStreamOptions<U> {
  onUpdate: (update: U) => void;
  /** Called exactly once, when following stops for any reason. */
  onEnd: (reason: StreamEnd) => void;
  /** How long to keep reconnecting after server timeouts. Default 45 minutes. */
  deadlineMs?: number;
}

export interface StreamHandle {
  close: () => void;
}

const DEFAULT_DEADLINE_MS = 45 * 60 * 1000;

export function followStream<U>(
  url: string,
  { onUpdate, onEnd, deadlineMs = DEFAULT_DEADLINE_MS }: FollowStreamOptions<U>,
): StreamHandle {
  const giveUpAt = Date.now() + deadlineMs;
  let current: EventSource | null = null;
  let ended = false;

  const end = (reason: StreamEnd) => {
    if (ended) return;
    ended = true;
    current?.close();
    current = null;
    onEnd(reason);
  };

  const open = () => {
    const es = new EventSource(url);
    current = es;

    es.addEventListener("update", (ev) => {
      let parsed: U;
      try {
        parsed = JSON.parse((ev as MessageEvent<string>).data) as U;
      } catch {
        return; // one malformed frame is not fatal; the next update or done carries state
      }
      onUpdate(parsed);
    });
    es.addEventListener("done", () => end("done"));
    es.addEventListener("run-error", () => end("missing"));
    es.addEventListener("timeout", () => {
      es.close();
      if (Date.now() >= giveUpAt) end("gave-up");
      else if (!ended) open();
    });
    es.onerror = () => {
      if (es.readyState === EventSource.CLOSED) end("disconnected");
    };
  };

  open();

  return {
    // Silent close (unmount / reset): stop without calling onEnd.
    close: () => {
      ended = true;
      current?.close();
      current = null;
    },
  };
}

/** User-facing note for a stream that stopped before the job finished. */
export function streamEndMessage(reason: StreamEnd): string | null {
  switch (reason) {
    case "done":
      return null;
    case "gave-up":
      return "This is taking longer than usual. It will appear in your history when it finishes.";
    case "missing":
      return "This job no longer exists.";
    case "disconnected":
      return "Lost connection. Refresh to see the latest status.";
  }
}

export type RunStatus = "idle" | "uploading" | "queued" | "running" | "completed" | "failed";

/** Map a server job/run status to the client's run status; unknown values keep the fallback. */
export function toRunStatus(s: string | undefined, fallback: RunStatus): RunStatus {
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
