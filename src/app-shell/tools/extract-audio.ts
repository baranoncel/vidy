/**
 * Take the sound out of a video in the browser, for models that accept audio
 * files only (ElevenLabs speech-to-text rejects .mp4). AAC is copied into an
 * .m4a without re-encoding; any other codec is decoded to 16 kHz mono WAV,
 * which speech models read well and every browser with WebCodecs can produce.
 */
export class NoAudioError extends Error {
  constructor() {
    super("This video has no sound.");
    this.name = "NoAudioError";
  }
}

const SPEECH_SAMPLE_RATE = 16_000;

export async function extractAudio(file: Blob, name: string, onProgress?: (fraction: number) => void): Promise<File> {
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new NoAudioError();
    const copy = track.codec === "aac";
    const output = new mb.Output({ format: copy ? new mb.Mp4OutputFormat() : new mb.WavOutputFormat(), target: new mb.BufferTarget() });
    const conversion = await mb.Conversion.init({
      input,
      output,
      video: { discard: true },
      audio: copy ? {} : { numberOfChannels: 1, sampleRate: SPEECH_SAMPLE_RATE },
    });
    if (!conversion.isValid) throw new Error("We could not read the sound in this video.");
    if (onProgress) conversion.onProgress = (p) => onProgress(p);
    await conversion.execute();
    const bytes = output.target.buffer;
    if (!bytes) throw new Error("We could not read the sound in this video.");
    const base = name.replace(/\.[^.]+$/, "") || "audio";
    return copy ? new File([bytes], `${base}.m4a`, { type: "audio/mp4" }) : new File([bytes], `${base}.wav`, { type: "audio/wav" });
  } finally {
    input.dispose();
  }
}
