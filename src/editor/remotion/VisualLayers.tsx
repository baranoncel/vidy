import type { CSSProperties } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { ShapeItem, TextItem } from "../model/schema";
import { revealText, textMotion } from "./animation";
import { cropClipPath, textStyleCss, transformCss, type Size } from "./layout";

const centered: CSSProperties = { alignItems: "center", justifyContent: "center" };

interface TextLayerProps {
  item: TextItem;
  fps: number;
  canvas: Size;
}

/** Must render inside a <Sequence> that starts at the item's start. */
export function TextLayer({ item, fps, canvas }: TextLayerProps) {
  const frame = useCurrentFrame();
  const motion = textMotion(item, (frame * 1000) / fps);
  const style: CSSProperties = {
    ...textStyleCss(item.style),
    maxWidth: canvas.width * 0.9,
    opacity: item.opacity * motion.opacity,
    transform: transformCss(item.transform, canvas, { dy: motion.offsetY * canvas.height, scale: motion.scale }),
    clipPath: cropClipPath(item.transform.crop),
  };
  return (
    <AbsoluteFill style={centered}>
      <div style={style}>{revealText(item.text, motion.reveal)}</div>
    </AbsoluteFill>
  );
}

interface ShapeLayerProps {
  item: ShapeItem;
  canvas: Size;
}

export function ShapeLayer({ item, canvas }: ShapeLayerProps) {
  const style: CSSProperties = {
    width: item.width * canvas.width,
    height: item.height * canvas.height,
    flexShrink: 0,
    boxSizing: "border-box",
    backgroundColor: item.fill,
    borderRadius: item.shape === "ellipse" ? "50%" : item.radius,
    border: item.stroke && item.stroke.width > 0 ? `${item.stroke.width}px solid ${item.stroke.color}` : undefined,
    opacity: item.opacity,
    transform: transformCss(item.transform, canvas),
    clipPath: cropClipPath(item.transform.crop),
  };
  return (
    <AbsoluteFill style={centered}>
      <div style={style} />
    </AbsoluteFill>
  );
}

interface WatermarkProps {
  canvas: Size;
}

export function Watermark({ canvas }: WatermarkProps) {
  const fontSize = Math.max(14, Math.round(Math.min(canvas.width, canvas.height) * 0.028));
  const style: CSSProperties = {
    position: "absolute",
    right: fontSize,
    bottom: fontSize,
    padding: `${fontSize * 0.3}px ${fontSize * 0.6}px`,
    borderRadius: fontSize * 0.4,
    backgroundColor: "rgba(0, 0, 0, 0.35)",
    color: "rgba(255, 255, 255, 0.9)",
    fontFamily: "Inter, Arial, sans-serif",
    fontSize,
    fontWeight: 600,
    letterSpacing: 0.2,
    pointerEvents: "none",
  };
  return (
    <AbsoluteFill>
      <div style={style}>Made with Vidy</div>
    </AbsoluteFill>
  );
}
