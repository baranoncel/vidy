import type { CSSProperties } from "react";
import { Audio as MediaAudio, Video as MediaVideo } from "@remotion/media";
import { AbsoluteFill, Html5Audio, Html5Video, Img, useCurrentFrame, useRemotionEnvironment } from "remotion";
import type { Asset, MediaItem, Track } from "../model/schema";
import { msToFrames } from "../model/time";
import { mediaGain, transitionMotion } from "./animation";
import { cropClipPath, filterCss, mediaBox, transformCss, type Size } from "./layout";

interface MediaLayerProps {
  item: MediaItem;
  asset: Asset;
  track: Track;
  fps: number;
  canvas: Size;
}

/**
 * Sound ramps in and out over this long wherever a clip starts or ends in the
 * middle of its source file (every cut), so a join never clicks and the edge
 * of a neighbouring word cannot slip through.
 */
const JOIN_RAMP_MS = 45;

/** 0..1 gain for the cut edges of a clip at localMs (the time at the start of this frame). */
export function joinGain(item: MediaItem, asset: Asset, localMs: number, frameMs: number): number {
  let gain = 1;
  if (item.trimStart > 0) gain = Math.min(gain, localMs / JOIN_RAMP_MS);
  const sourceEnd = item.trimStart + item.duration * item.speed;
  if (asset.durationMs !== undefined && sourceEnd < asset.durationMs - frameMs) gain = Math.min(gain, (item.duration - localMs - frameMs) / JOIN_RAMP_MS);
  return Math.max(0, Math.min(1, gain));
}

/** Must render inside a <Sequence> that starts at the item's start. */
export function MediaLayer({ item, asset, track, fps, canvas }: MediaLayerProps) {
  const frame = useCurrentFrame();
  const { isRendering } = useRemotionEnvironment();
  const muted = item.muted || track.muted || asset.hasAudio === false;
  const localMs = (frame * 1000) / fps;
  // HTMLMediaElement volume is capped at 1; only the server render can amplify.
  // Gain is computed from this Sequence's own frame (not a volume callback) so
  // fades follow the item's timeline position whatever trimBefore or speed is.
  const volume = Math.min(isRendering ? 2 : 1, mediaGain(item, localMs) * joinGain(item, asset, localMs, 1000 / fps));
  const trimFrames = asset.kind === "image" ? 0 : msToFrames(item.trimStart, fps);
  // Pass the key only when set: Html5Audio spreads an explicit undefined onto the <audio> tag.
  const trim = trimFrames > 0 ? { trimBefore: trimFrames } : {};

  // Still being generated: nothing to play yet. Visuals show a quiet placeholder with what is coming.
  if (asset.generationJobId) {
    if (track.kind === "audio" || asset.kind === "audio") return null;
    return <GeneratingCard name={asset.name} canvas={canvas} />;
  }

  if (track.kind === "audio" || asset.kind === "audio") {
    // Rendering (the in-browser export) decodes with WebCodecs via @remotion/media;
    // the live preview keeps the plain <audio> tag, which streams and seeks cheaply.
    if (isRendering) {
      return <MediaAudio src={asset.src} {...trim} playbackRate={item.speed} volume={volume} muted={muted} />;
    }
    return (
      <Html5Audio
        src={asset.src}
        {...trim}
        playbackRate={item.speed}
        volume={volume}
        muted={muted}
        allowAmplificationDuringRender
        pauseWhenBuffering
      />
    );
  }

  const motion = transitionMotion(item.transitionIn, localMs);
  const box = mediaBox(canvas, { width: asset.width, height: asset.height }, item.fit);
  const fill: CSSProperties = { width: "100%", height: "100%", objectFit: item.fit, display: "block" };
  const outer: CSSProperties = {
    alignItems: "center",
    justifyContent: "center",
    opacity: item.opacity * motion.opacity,
    clipPath: motion.wipe > 0 ? `inset(0 ${motion.wipe * 100}% 0 0)` : undefined,
  };
  const inner: CSSProperties = {
    width: box.width,
    height: box.height,
    flexShrink: 0,
    overflow: "hidden",
    transform: transformCss(item.transform, canvas, { dx: motion.offsetX * canvas.width, scale: motion.scale }),
    clipPath: cropClipPath(item.transform.crop),
    filter: filterCss(item.filters),
  };

  let element;
  if (asset.kind === "image") {
    element = <Img src={asset.src} style={fill} />;
  } else if (isRendering) {
    element = (
      <MediaVideo
        src={asset.src}
        {...trim}
        playbackRate={item.speed}
        volume={volume}
        muted={muted}
        objectFit={item.fit}
        style={fill}
      />
    );
  } else {
    element = (
      // The player waits while a clip seeks into a long source after a cut, instead of letting picture and captions drift apart.
      <Html5Video src={asset.src} {...trim} playbackRate={item.speed} volume={volume} muted={muted} style={fill} pauseWhenBuffering />
    );
  }

  return (
    <AbsoluteFill style={outer}>
      <div style={inner}>{element}</div>
    </AbsoluteFill>
  );
}

function GeneratingCard({ name, canvas }: { name: string; canvas: Size }) {
  const frame = useCurrentFrame();
  const pulse = 0.55 + 0.25 * Math.sin(frame / 8);
  const size = Math.round(Math.min(canvas.width, canvas.height) * 0.04);
  return (
    <AbsoluteFill style={{ background: "#121214", alignItems: "center", justifyContent: "center", padding: size * 2 }}>
      <div style={{ display: "grid", gap: size * 0.6, justifyItems: "center", textAlign: "center", fontFamily: "Inter, sans-serif", color: "white" }}>
        <div style={{ width: size * 1.4, height: size * 1.4, borderRadius: "50%", background: "#DFFF1A", opacity: pulse }} />
        <div style={{ fontSize: size, fontWeight: 700 }}>Generating</div>
        <div style={{ fontSize: size * 0.7, opacity: 0.6, maxWidth: canvas.width * 0.8 }}>{name}</div>
      </div>
    </AbsoluteFill>
  );
}
