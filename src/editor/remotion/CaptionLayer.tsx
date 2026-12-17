import { Fragment, type CSSProperties } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { CaptionItem, CaptionStyle, Track } from "../model/schema";
import { itemEnd } from "../model/time";
import { captionLineAt } from "./animation";
import type { Size } from "./layout";

interface CaptionLayerProps {
  track: Track;
  fps: number;
  canvas: Size;
}

const JUSTIFY: Record<CaptionStyle["position"], CSSProperties["justifyContent"]> = {
  top: "flex-start",
  middle: "center",
  bottom: "flex-end",
};

function lineStyle(style: CaptionStyle, canvas: Size): CSSProperties {
  const base: CSSProperties = {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    color: style.color,
    fontWeight: 700,
    lineHeight: 1.25,
    textAlign: "center",
    maxWidth: canvas.width * 0.9,
    textShadow: "0 2px 8px rgba(0, 0, 0, 0.6)",
  };
  switch (style.preset) {
    case "bold-pop":
      return {
        ...base,
        fontWeight: 900,
        textTransform: "uppercase",
        WebkitTextStroke: `${Math.max(2, style.fontSize * 0.06)}px #000000`,
        paintOrder: "stroke fill",
      };
    case "karaoke":
      // A thin dark outline keeps light words readable over bright footage such as sky or stock B-roll.
      return {
        ...base,
        WebkitTextStroke: `${Math.max(1.5, style.fontSize * 0.045)}px rgba(0, 0, 0, 0.85)`,
        paintOrder: "stroke fill",
        textShadow: "0 2px 10px rgba(0, 0, 0, 0.7)",
      };
    case "clean":
      return { ...base, textShadow: "0 0 2px rgba(0, 0, 0, 0.9), 0 2px 12px rgba(0, 0, 0, 0.75)" };
    case "boxed":
      return {
        ...base,
        textShadow: undefined,
        backgroundColor: style.backgroundColor ?? "rgba(0, 0, 0, 0.65)",
        padding: `${style.fontSize * 0.2}px ${style.fontSize * 0.4}px`,
        borderRadius: style.fontSize * 0.2,
      };
    default:
      return base;
  }
}

/** How much the spoken word grows in bold-pop. Every word keeps room for it so neighbours never touch or reflow. */
const POP_SCALE = 1.08;

function wordStyle(style: CaptionStyle, isActive: boolean): CSSProperties {
  const base: CSSProperties = { display: "inline-block", ...(style.preset === "bold-pop" ? { margin: "0 0.12em" } : {}) };
  if (!isActive) return base;
  if (style.preset === "karaoke") return { ...base, color: style.highlightColor };
  if (style.preset === "bold-pop") return { ...base, color: style.highlightColor, transform: `scale(${POP_SCALE})` };
  return base;
}

/**
 * Renders the caption segment active at the current composition frame. Must be
 * rendered outside any <Sequence> because caption words use timeline-absolute ms.
 */
export function CaptionLayer({ track, fps, canvas }: CaptionLayerProps) {
  const frame = useCurrentFrame();
  const style = track.captionStyle;
  if (!style) return null;
  const ms = (frame * 1000) / fps;
  const segment = track.items.find(
    (i): i is CaptionItem => i.type === "caption" && i.start <= ms && ms < itemEnd(i),
  );
  if (!segment) return null;
  const line = captionLineAt(segment.words, ms, style.maxWordsPerLine);
  if (line.words.length === 0) return null;
  const pad = canvas.height * 0.08;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: JUSTIFY[style.position], padding: `${pad}px 0` }}>
      <div style={lineStyle(style, canvas)}>
        {line.words.map((w, i) => (
          <Fragment key={`${w.startMs}-${i}`}>
            {i > 0 ? " " : null}
            <span style={wordStyle(style, i === line.activeIndex)}>{w.text.trim()}</span>
          </Fragment>
        ))}
      </div>
    </AbsoluteFill>
  );
}
