export type ComposerTone = "dark" | "light";

export interface ComposerSkin {
  card: string;
  chip: string;
  muted: string;
  panel: string;
  divider: string;
  pillOn: string;
  pillOff: string;
  optionOn: string;
  optionHover: string;
  tag: string;
  barOff: string;
}

const DARK: ComposerSkin = {
  card: "border-white/12 bg-[#121214]/85 text-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.06)] focus-within:border-white/28",
  chip: "border-white/12 bg-white/[0.06] text-white hover:border-white/25 hover:bg-white/[0.1] data-[state=open]:border-white/30 data-[state=open]:bg-white/[0.12]",
  muted: "text-white/55",
  panel: "border-white/12 bg-[#161618]/95 text-white backdrop-blur-2xl shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85)]",
  divider: "border-white/10",
  pillOn: "bg-white text-[#0a0a0b]",
  pillOff: "bg-white/[0.06] text-white/70 hover:bg-white/[0.12] hover:text-white",
  optionOn: "bg-white/[0.09]",
  optionHover: "hover:bg-white/[0.06] focus-visible:bg-white/[0.08]",
  tag: "bg-white/[0.08] text-white/70",
  barOff: "bg-white/18",
};

const LIGHT: ComposerSkin = {
  card: "border-line-strong bg-surface text-ink shadow-3 focus-within:border-ink-3",
  chip: "border-line-strong bg-surface text-ink hover:bg-surface-2 data-[state=open]:bg-surface-2",
  muted: "text-ink-3",
  panel: "border-line bg-surface text-ink",
  divider: "border-line",
  pillOn: "bg-ink text-ink-inverse",
  pillOff: "bg-surface-2 text-ink-2 hover:text-ink",
  optionOn: "bg-surface-2",
  optionHover: "hover:bg-surface-2 focus-visible:bg-surface-2",
  tag: "bg-surface-2 text-ink-2",
  barOff: "bg-line-strong",
};

export function composerSkin(tone: ComposerTone): ComposerSkin {
  return tone === "dark" ? DARK : LIGHT;
}
