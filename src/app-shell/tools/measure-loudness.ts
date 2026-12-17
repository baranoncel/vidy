import { ENVELOPE_FRAME_MS, encodeEnvelope, envelopeFromSamples } from "@/lib/editor/envelope";

/** Longest source measured (ms); longer ones keep the transcript-only cuts. */
const MAX_MEASURE_MS = 100 * 60 * 1000;

/**
 * Decodes a file's sound in the browser (a local file, or a stored one by URL
 * with range requests) and returns its loudness envelope, base64, for clean
 * speech cuts. Null when the file has no sound or cannot be decoded.
 */
export async function measureLoudness(source: Blob | string, durationMs?: number): Promise<string | null> {
  if (durationMs !== undefined && durationMs > MAX_MEASURE_MS) return null;
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: typeof source === "string" ? new mb.UrlSource(source) : new mb.BlobSource(source), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track || !(await track.canDecode())) return null;
    const sink = new mb.AudioBufferSink(track);
    const frames: number[] = [];
    let rate = 0;
    // Each decoded chunk is reduced to 10 ms loudness frames as it arrives, so long files never sit in memory.
    let carry = new Float32Array(0);
    for await (const { buffer } of sink.buffers()) {
      rate = buffer.sampleRate;
      const mono = new Float32Array(buffer.length);
      for (let c = 0; c < buffer.numberOfChannels; c++) {
        const data = buffer.getChannelData(c);
        for (let i = 0; i < data.length; i++) mono[i] += data[i] / buffer.numberOfChannels;
      }
      const joined = new Float32Array(carry.length + mono.length);
      joined.set(carry);
      joined.set(mono, carry.length);
      const per = Math.round((rate * ENVELOPE_FRAME_MS) / 1000);
      const whole = Math.floor(joined.length / per) * per;
      if (whole > 0) for (const v of envelopeFromSamples(joined.subarray(0, whole), rate)) frames.push(v);
      carry = joined.slice(whole);
    }
    if (carry.length && rate) for (const v of envelopeFromSamples(carry, rate)) frames.push(v);
    return frames.length ? encodeEnvelope(Uint8Array.from(frames)) : null;
  } catch {
    return null;
  } finally {
    input.dispose();
  }
}
