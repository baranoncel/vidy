/**
 * Open live-status streams per user on this server instance. Every stream
 * polls the database (and the job stream polls fal) every 1.5 s until it
 * ends, so one account must not hold dozens open. The cross-instance cap is
 * the "stream" rate limit on opening them (rate-limit.ts).
 */
export const MAX_STREAMS_PER_USER = 6;

const open = new Map<string, number>();

/** Takes a slot, or null when the user already has the maximum open. Call the returned release exactly once. */
export function acquireStreamSlot(userId: string, max = MAX_STREAMS_PER_USER): (() => void) | null {
  const current = open.get(userId) ?? 0;
  if (current >= max) return null;
  open.set(userId, current + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const left = (open.get(userId) ?? 1) - 1;
    if (left > 0) open.set(userId, left);
    else open.delete(userId);
  };
}

export function openStreams(userId: string): number {
  return open.get(userId) ?? 0;
}
