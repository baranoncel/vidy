"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Segmented } from "@/ui/controls";
import { Input } from "@/ui/field";
import { formatTime } from "./format";
import { ASPECTS, type Aspect } from "./geometry";
import {
  MAX_GIF_SECONDS,
  OPS,
  type AudioFormat,
  type CompressLevel,
  type FlipAxis,
  type GifFps,
  type GifWidth,
  type ImageFormat,
  type OpId,
  type ResizePreset,
  type Rotation,
  type ShortSide,
  type SourceInfo,
  type Speed,
  type ToolOptions,
  type VideoContainer,
} from "./ops";
import { RESIZE_PRESETS } from "./plan";

interface OptionsPanelProps {
  op: OpId;
  options: ToolOptions;
  source: SourceInfo;
  onChange: (patch: Partial<ToolOptions>) => void;
  /** Current time of the input preview, when there is one. */
  currentTime: () => number | null;
  disabled?: boolean;
}

function Row({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="grid gap-2 sm:grid-cols-[8.5rem_1fr] sm:items-center sm:gap-4">
      <span className="text-[13px] font-medium text-ink-2">{label}</span>
      <div className="grid min-w-0 gap-1.5">
        {children}
        {hint ? <p className="text-[12.5px] leading-snug text-ink-3">{hint}</p> : null}
      </div>
    </div>
  );
}

function opts<T extends string>(values: readonly T[], label: (v: T) => ReactNode = (v) => v) {
  return values.map((value) => ({ value, label: label(value) }));
}

interface TimeInputProps {
  label: string;
  value: number;
  max: number;
  onValue: (v: number) => void;
  currentTime: () => number | null;
  disabled?: boolean;
}

function TimeInput({ label, value, max, onValue, currentTime, disabled }: TimeInputProps) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-[12px] font-medium uppercase tracking-[0.06em] text-ink-3">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <div className="relative w-28">
          <Input
            id={id}
            type="number"
            inputMode="decimal"
            min={0}
            max={Math.floor(max * 10) / 10}
            step={0.1}
            value={Number.isFinite(value) ? Math.round(value * 10) / 10 : 0}
            onChange={(e) => onValue(Number(e.target.value))}
            disabled={disabled}
            className="tabular pr-7"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-3">s</span>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            const t = currentTime();
            if (t !== null) onValue(Math.min(max, Math.round(t * 10) / 10));
          }}
          className="h-10 rounded-control px-3 text-[13px] font-medium text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-45"
        >
          Use player time
        </button>
      </div>
    </div>
  );
}

function ResizeChoice({ value, onChange, disabled }: { value: ResizePreset; onChange: (v: ResizePreset) => void; disabled?: boolean }) {
  const name = useId();
  return (
    <fieldset className="grid grid-cols-2 gap-2" disabled={disabled}>
      <legend className="sr-only">Size</legend>
      {(Object.keys(RESIZE_PRESETS) as ResizePreset[]).map((key) => {
        const p = RESIZE_PRESETS[key];
        const ratio = p.width / p.height;
        return (
          <label
            key={key}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-control border px-3 py-2.5 transition-[border-color,background-color] has-[:focus-visible]:shadow-[0_0_0_3px_var(--signal)]",
              value === key ? "border-signal bg-signal/[0.08]" : "border-line-strong hover:border-ink-3",
            )}
          >
            <input type="radio" name={name} value={key} checked={value === key} onChange={() => onChange(key)} className="sr-only" />
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center">
              <span className={cn("block rounded-[3px] border-2", value === key ? "border-signal" : "border-ink-3")} style={{ width: ratio >= 1 ? 28 : 28 * ratio, height: ratio >= 1 ? 28 / ratio : 28 }} />
            </span>
            <span className="grid min-w-0">
              <span className="text-[13px] font-semibold text-ink">
                {p.width}x{p.height}
              </span>
              <span className="truncate text-[12px] text-ink-3">{p.note}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

const COMPRESS_LABELS: Record<CompressLevel, string> = { small: "Smallest", balanced: "Balanced", quality: "Best quality" };
const SHORT_SIDE_LABELS: Record<ShortSide, string> = { 0: "Original", 1080: "1080p", 720: "720p", 480: "480p" };
const ROTATION_LABELS: Record<Rotation, string> = { 90: "90° right", 180: "180°", 270: "90° left" };

/** The controls an op needs, nothing more. */
export function OptionsPanel({ op, options: o, source, onChange, currentTime, disabled }: OptionsPanelProps) {
  const controls = OPS[op].controls;
  if (!controls.length) return null;
  const d = source.duration;
  const shortSides = ([0, 1080, 720, 480] as const).filter((s) => s === 0 || s < Math.min(source.video?.width ?? 0, source.video?.height ?? 0));

  return (
    <div className="grid gap-4">
      {controls.includes("container") ? (
        <Row label="Save as">
          <Segmented<VideoContainer> label="Output format" value={o.container} onValueChange={(container) => onChange({ container })} options={opts(["mp4", "webm", "mov"] as const, (v) => v.toUpperCase())} />
        </Row>
      ) : null}
      {controls.includes("audioFormat") ? (
        <Row label="Save as" hint={o.audioFormat === "wav" ? "Uncompressed, the largest file." : o.audioFormat === "m4a" ? "AAC audio. Copied without re-encoding when the source is already AAC." : "192 kbps MP3, plays everywhere."}>
          <Segmented<AudioFormat> label="Audio format" value={o.audioFormat} onValueChange={(audioFormat) => onChange({ audioFormat })} options={opts(["mp3", "m4a", "wav"] as const, (v) => v.toUpperCase())} />
        </Row>
      ) : null}
      {controls.includes("compress") ? (
        <Row label="Quality">
          <Segmented<CompressLevel> label="Compression level" value={o.compress} onValueChange={(compress) => onChange({ compress })} options={opts(["small", "balanced", "quality"] as const, (v) => COMPRESS_LABELS[v])} />
        </Row>
      ) : null}
      {controls.includes("shortSide") && shortSides.length > 1 ? (
        <Row label="Resolution">
          <Segmented<`${ShortSide}`>
            label="Maximum resolution"
            value={String(o.shortSide) as `${ShortSide}`}
            onValueChange={(v) => onChange({ shortSide: Number(v) as ShortSide })}
            options={shortSides.map((s) => ({ value: String(s) as `${ShortSide}`, label: SHORT_SIDE_LABELS[s] }))}
          />
        </Row>
      ) : null}
      {controls.includes("trim") ? (
        <Row label="Keep" hint={`${formatTime(o.start)} to ${formatTime(o.end ?? d)}, ${Math.max(0, (o.end ?? d) - o.start).toFixed(1)} s of ${d.toFixed(1)} s`}>
          <div className="flex flex-wrap gap-4">
            <TimeInput label="Start" value={o.start} max={d} onValue={(start) => onChange({ start })} currentTime={currentTime} disabled={disabled} />
            <TimeInput label="End" value={o.end ?? d} max={d} onValue={(end) => onChange({ end })} currentTime={currentTime} disabled={disabled} />
          </div>
        </Row>
      ) : null}
      {controls.includes("aspect") ? (
        <Row label="Crop to" hint="Keeps the center of the frame.">
          <Segmented<Aspect> label="Aspect ratio" value={o.aspect} onValueChange={(aspect) => onChange({ aspect })} options={opts(Object.keys(ASPECTS) as Aspect[])} />
        </Row>
      ) : null}
      {controls.includes("resize") ? (
        <Row label="Size">
          <ResizeChoice value={o.resize} onChange={(resize) => onChange({ resize })} disabled={disabled} />
        </Row>
      ) : null}
      {controls.includes("fit") ? (
        <Row label="Fit" hint={o.fit === "contain" ? "Shows the whole frame with black bars where the shape differs." : "Fills the frame and crops the edges that do not fit."}>
          <Segmented<"contain" | "cover"> label="Fit" value={o.fit} onValueChange={(fit) => onChange({ fit })} options={[{ value: "contain", label: "Fit with bars" }, { value: "cover", label: "Fill and crop" }]} />
        </Row>
      ) : null}
      {controls.includes("rotation") ? (
        <Row label="Rotate">
          <Segmented<`${Rotation}`> label="Rotation" value={String(o.rotation) as `${Rotation}`} onValueChange={(v) => onChange({ rotation: Number(v) as Rotation })} options={([90, 180, 270] as const).map((r) => ({ value: String(r) as `${Rotation}`, label: ROTATION_LABELS[r] }))} />
        </Row>
      ) : null}
      {controls.includes("flip") ? (
        <Row label="Flip">
          <Segmented<FlipAxis> label="Flip direction" value={o.flip} onValueChange={(flip) => onChange({ flip })} options={[{ value: "horizontal", label: "Mirror left to right" }, { value: "vertical", label: "Upside down" }]} />
        </Row>
      ) : null}
      {controls.includes("speed") ? (
        <Row label="Speed" hint="Sound changes speed with the picture, so voices sound higher when faster and lower when slower.">
          <Segmented<`${Speed}`> label="Playback speed" value={String(o.speed) as `${Speed}`} onValueChange={(v) => onChange({ speed: Number(v) as Speed })} options={([0.5, 0.75, 1.5, 2] as const).map((s) => ({ value: String(s) as `${Speed}`, label: `${s}x` }))} />
        </Row>
      ) : null}
      {controls.includes("gif") ? (
        <>
          <Row label="Clip" hint={`Up to ${MAX_GIF_SECONDS} seconds. Shorter and smaller GIFs load faster.`}>
            <div className="flex flex-wrap gap-4">
              <TimeInput label="Start" value={o.gifStart} max={d} onValue={(gifStart) => onChange({ gifStart })} currentTime={currentTime} disabled={disabled} />
              <LengthInput value={o.gifLength} onValue={(gifLength) => onChange({ gifLength })} disabled={disabled} />
            </div>
          </Row>
          <Row label="Width">
            <Segmented<`${GifWidth}`> label="GIF width" value={String(o.gifWidth) as `${GifWidth}`} onValueChange={(v) => onChange({ gifWidth: Number(v) as GifWidth })} options={([320, 480, 640] as const).map((w) => ({ value: String(w) as `${GifWidth}`, label: `${w} px` }))} />
          </Row>
          <Row label="Frame rate">
            <Segmented<`${GifFps}`> label="GIF frame rate" value={String(o.gifFps) as `${GifFps}`} onValueChange={(v) => onChange({ gifFps: Number(v) as GifFps })} options={[{ value: "10", label: "10 fps, lighter" }, { value: "20", label: "20 fps, smoother" }]} />
          </Row>
        </>
      ) : null}
      {controls.includes("frameTime") ? (
        <Row label="Frame at">
          <TimeInput label="Time" value={o.frameTime} max={d} onValue={(frameTime) => onChange({ frameTime })} currentTime={currentTime} disabled={disabled} />
        </Row>
      ) : null}
      {controls.includes("imageFormat") ? (
        <Row label="Save as" hint={o.imageFormat === "jpg" ? "Smallest for photos. Transparent areas turn white." : o.imageFormat === "png" ? "Lossless, keeps transparency." : "Small and sharp, keeps transparency."}>
          <Segmented<ImageFormat> label="Image format" value={o.imageFormat} onValueChange={(imageFormat) => onChange({ imageFormat })} options={opts(["png", "jpg", "webp"] as const, (v) => (v === "webp" ? "WebP" : v.toUpperCase()))} />
        </Row>
      ) : null}
    </div>
  );
}

function LengthInput({ value, onValue, disabled }: { value: number; onValue: (v: number) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-[12px] font-medium uppercase tracking-[0.06em] text-ink-3">
        Length
      </label>
      <div className="relative w-28">
        <Input id={id} type="number" inputMode="decimal" min={0.5} max={MAX_GIF_SECONDS} step={0.5} value={value} onChange={(e) => onValue(Number(e.target.value))} disabled={disabled} className="tabular pr-7" />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-3">s</span>
      </div>
    </div>
  );
}
