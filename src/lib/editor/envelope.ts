/**
 * An asset's loudness every 10 ms, one byte per frame, stored base64 on the
 * asset. Cuts use it to land in the quietest spot between words, so no piece
 * of a neighbouring word ("mm", a breath, a consonant) survives a cut.
 */

export const ENVELOPE_FRAME_MS = 10;
/** Quieter than this (about -60 dBFS) counts as silence; louder maps up to 255 at 0 dBFS. */
const FLOOR_DB = -60;
/** How far a cut may move from the transcript's word edge to find silence (word timings are only that accurate). */
export const SNAP_REACH_MS = 90;

/** Loudness bytes from mono samples: RMS per 10 ms frame, on a dB scale from FLOOR_DB (0) to 0 dBFS (255). */
export function envelopeFromSamples(samples: Float32Array, sampleRate: number): Uint8Array {
  const per = Math.max(1, Math.round((sampleRate * ENVELOPE_FRAME_MS) / 1000));
  const frames = Math.ceil(samples.length / per);
  const out = new Uint8Array(frames);
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    const end = Math.min(samples.length, (f + 1) * per);
    for (let i = f * per; i < end; i++) sum += samples[i] * samples[i];
    const rms = Math.sqrt(sum / Math.max(1, end - f * per));
    const db = rms > 0 ? 20 * Math.log10(rms) : FLOOR_DB;
    out[f] = Math.round(Math.min(1, Math.max(0, (db - FLOOR_DB) / -FLOOR_DB)) * 255);
  }
  return out;
}

export function encodeEnvelope(env: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < env.length; i += 0x8000) bin += String.fromCharCode(...env.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function decodeEnvelope(text: string | undefined): Uint8Array | null {
  if (!text) return null;
  try {
    const bin = atob(text);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

/**
 * The quietest moment between fromMs and toMs (source time), as a cut point.
 * Ties go to the moment nearest `preferMs`. Returns preferMs when the
 * envelope does not cover the window.
 */
export function quietestPoint(env: Uint8Array, fromMs: number, toMs: number, preferMs: number): number {
  const a = Math.max(0, Math.floor(Math.min(fromMs, toMs) / ENVELOPE_FRAME_MS));
  const b = Math.min(env.length - 1, Math.ceil(Math.max(fromMs, toMs) / ENVELOPE_FRAME_MS));
  if (b < a) return preferMs;
  let best = -1;
  let bestLevel = Infinity;
  let bestDistance = Infinity;
  for (let f = a; f <= b; f++) {
    // Average with the neighbours so a single quiet frame inside a word does not win.
    const level = (env[f] * 2 + (env[f - 1] ?? env[f]) + (env[f + 1] ?? env[f])) / 4;
    const center = f * ENVELOPE_FRAME_MS + ENVELOPE_FRAME_MS / 2;
    const distance = Math.abs(center - preferMs);
    if (level < bestLevel - 0.5 || (Math.abs(level - bestLevel) <= 0.5 && distance < bestDistance)) {
      best = f;
      bestLevel = level;
      bestDistance = distance;
    }
  }
  return best < 0 ? preferMs : Math.round(best * ENVELOPE_FRAME_MS + ENVELOPE_FRAME_MS / 2);
}
