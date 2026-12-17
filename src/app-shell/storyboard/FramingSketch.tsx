/**
 * A line sketch of the shot size the camera note names (wide, medium,
 * close-up, insert, over the shoulder), shown in a frame before it is drawn.
 * It shows the framing, never a fake picture of the scene.
 */
type Framing = "wide" | "medium" | "close" | "insert" | "ots";

export function framingOf(camera: string): Framing {
  const c = camera.toLowerCase();
  if (c.includes("over-the-shoulder") || c.includes("over the shoulder")) return "ots";
  if (c.includes("insert") || c.includes("detail") || c.includes("macro")) return "insert";
  if (c.includes("close")) return "close";
  if (c.includes("wide") || c.includes("establishing") || c.includes("long shot") || c.includes("aerial")) return "wide";
  return "medium";
}

const FIGURES: Record<Framing, React.ReactNode> = {
  wide: (
    <>
      <path d="M0 64 H160" />
      <circle cx="80" cy="44" r="3.5" />
      <path d="M73 63 Q80 49 87 63" />
      <path d="M20 64 V40 H44 V64 M116 64 V30 H140 V64" />
    </>
  ),
  medium: (
    <>
      <circle cx="80" cy="34" r="11" />
      <path d="M52 90 Q56 54 80 50 Q104 54 108 90" />
    </>
  ),
  close: (
    <>
      <circle cx="80" cy="44" r="27" />
      <path d="M38 90 Q44 74 62 70 M122 90 Q116 74 98 70" />
    </>
  ),
  insert: (
    <>
      <rect x="58" y="30" width="44" height="30" rx="4" />
      <path d="M30 90 Q40 62 64 58 M130 90 Q120 62 96 58" />
    </>
  ),
  ots: (
    <>
      <path d="M0 90 Q4 50 34 46 Q56 44 62 90" />
      <circle cx="30" cy="30" r="15" />
      <circle cx="112" cy="40" r="8" />
      <path d="M96 76 Q100 52 112 50 Q124 52 128 76" />
    </>
  ),
};

export function FramingSketch({ camera, className }: { camera: string; className?: string }) {
  return (
    <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid meet" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      {FIGURES[framingOf(camera)]}
    </svg>
  );
}
