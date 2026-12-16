/** Display and naming helpers for the in-browser tools. Pure, no DOM. */

const UNITS = ["B", "KB", "MB", "GB"] as const;

/** 1536 -> "1.5 KB", 2 GiB -> "2 GB". Up to two decimals below 10, one below 100, none above; trailing zeros dropped. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = unit === 0 ? 0 : value < 10 ? 2 : value < 100 ? 1 : 0;
  return `${Number(value.toFixed(digits))} ${UNITS[unit]}`;
}

/** 65.25 -> "1:05.2", 3725 -> "1:02:05.0". */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const tenths = Math.floor((s * 10) % 10);
  const whole = Math.floor(s);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const sec = whole % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  const ss = String(sec).padStart(2, "0");
  return `${h > 0 ? `${h}:` : ""}${mm}:${ss}.${tenths}`;
}

/** How the output size compares to the input, e.g. "62% smaller" or "1.4x larger". */
export function sizeChange(inputBytes: number, outputBytes: number): string {
  if (inputBytes <= 0 || outputBytes <= 0) return "";
  const ratio = outputBytes / inputBytes;
  if (Math.abs(1 - ratio) < 0.01) return "about the same size";
  if (ratio < 1) return `${Math.round((1 - ratio) * 100)}% smaller`;
  return ratio < 2 ? `${Math.round((ratio - 1) * 100)}% larger` : `${ratio.toFixed(1)}x larger`;
}

const MAX_BASE_LENGTH = 80;

/** "My Clip (1).mov" + "trimmed" + "mp4" -> "My Clip (1)-trimmed.mp4". Strips path separators and control characters. */
export function outputFilename(inputName: string, suffix: string, extension: string): string {
  const base =
    inputName
      .replace(/\.[^./\\]+$/, "")
      .replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, "")
      .trim()
      .slice(0, MAX_BASE_LENGTH) || "vidy";
  return `${base}${suffix ? `-${suffix}` : ""}.${extension}`;
}
