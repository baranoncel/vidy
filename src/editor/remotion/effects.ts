/**
 * What the Remotion composition actually renders. The UI and the AI agent
 * should read this before offering an effect.
 *
 * chromaKey is stored and validated in the model but NOT rendered: a correct
 * key needs per-pixel color distance (canvas/WebGL on every frame), which CSS
 * and SVG filters cannot express for an arbitrary key color. Clips with a
 * chromaKey render unkeyed until a canvas-based implementation lands.
 */
export const SUPPORTED_EFFECTS = {
  transform: true,
  crop: true,
  opacity: true,
  filters: true,
  fades: true,
  transitionIn: true,
  textAnimations: true,
  captions: true,
  chromaKey: false,
} as const;

export type EffectName = keyof typeof SUPPORTED_EFFECTS;
