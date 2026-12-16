import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge the design-token names so that, for example,
// `rounded-control` and `rounded-panel` conflict and the later one wins.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      radius: ["chip", "control", "panel", "feature", "media"],
      shadow: ["1", "2", "3"],
      color: [
        "paper", "surface", "surface-2", "surface-3", "overlay", "line", "line-strong",
        "ink", "ink-2", "ink-3", "ink-inverse", "signal", "signal-hover", "signal-ink",
        "signal-soft", "signal-text", "danger", "danger-soft", "success", "success-soft",
        "warning", "warning-soft",
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
