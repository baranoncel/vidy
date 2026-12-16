import type { CSSProperties } from "react";
import type { Filters, MediaItem, TextStyle, Transform } from "../model/schema";

export interface Size {
  width: number;
  height: number;
}

/**
 * Pixel size of a media element on the canvas for a fit mode. With unknown
 * intrinsic size the box is the whole canvas and CSS object-fit does the work,
 * which means crop then applies to the canvas box rather than the media pixels.
 */
export function mediaBox(canvas: Size, intrinsic: Partial<Size>, fit: MediaItem["fit"]): Size & { exact: boolean } {
  const { width: w, height: h } = intrinsic;
  if (!w || !h || fit === "fill") return { ...canvas, exact: fit === "fill" };
  const ratio = fit === "contain" ? Math.min(canvas.width / w, canvas.height / h) : Math.max(canvas.width / w, canvas.height / h);
  return { width: w * ratio, height: h * ratio, exact: true };
}

/** Center offset in px: x = 1 puts the item's center on the right edge, y = 1 on the bottom edge. */
export function offsetPx(transform: Transform, canvas: Size): { x: number; y: number } {
  return { x: (transform.x * canvas.width) / 2, y: (transform.y * canvas.height) / 2 };
}

export interface ExtraMotion {
  /** px */
  dx?: number;
  /** px */
  dy?: number;
  scale?: number;
}

export function transformCss(transform: Transform, canvas: Size, extra: ExtraMotion = {}): string {
  const { x, y } = offsetPx(transform, canvas);
  const scale = transform.scale * (extra.scale ?? 1);
  return `translate(${x + (extra.dx ?? 0)}px, ${y + (extra.dy ?? 0)}px) rotate(${transform.rotation}deg) scale(${scale})`;
}

export function cropClipPath(crop: Transform["crop"]): string | undefined {
  const { top, right, bottom, left } = crop;
  if (top === 0 && right === 0 && bottom === 0 && left === 0) return undefined;
  const pct = (v: number) => `${+(v * 100).toFixed(4)}%`;
  return `inset(${pct(top)} ${pct(right)} ${pct(bottom)} ${pct(left)})`;
}

export function filterCss(filters: Filters): string | undefined {
  const parts: string[] = [];
  if (filters.brightness !== 1) parts.push(`brightness(${filters.brightness})`);
  if (filters.contrast !== 1) parts.push(`contrast(${filters.contrast})`);
  if (filters.saturation !== 1) parts.push(`saturate(${filters.saturation})`);
  if (filters.blur !== 0) parts.push(`blur(${filters.blur}px)`);
  if (filters.hue !== 0) parts.push(`hue-rotate(${filters.hue}deg)`);
  return parts.length > 0 ? parts.join(" ") : undefined;
}

export function textStyleCss(style: TextStyle): CSSProperties {
  const css: CSSProperties = {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    fontWeight: style.fontWeight,
    color: style.color,
    textAlign: style.align,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
    whiteSpace: "pre-wrap",
    overflowWrap: "break-word",
  };
  if (style.backgroundColor) {
    css.backgroundColor = style.backgroundColor;
    css.padding = `${style.fontSize * 0.15}px ${style.fontSize * 0.3}px`;
    css.borderRadius = style.fontSize * 0.15;
  }
  if (style.strokeColor && style.strokeWidth) {
    css.WebkitTextStroke = `${style.strokeWidth}px ${style.strokeColor}`;
    css.paintOrder = "stroke fill";
  }
  if (style.shadow) {
    const s = style.shadow;
    css.textShadow = `${s.offsetX}px ${s.offsetY}px ${s.blur}px ${s.color}`;
  }
  return css;
}
