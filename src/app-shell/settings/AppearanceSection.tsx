"use client";

import { cn } from "@/lib/utils";
import { setThemeChoice, useThemeChoice } from "@/ui/theme";
import { SectionHeading, SettingsBlock, THEME_OPTIONS } from "./SettingsDialog";

export function AppearanceSection() {
  const choice = useThemeChoice();
  return (
    <div className="grid gap-5">
      <SectionHeading title="Appearance" description="How Vidy looks on this device. The video editor always uses its dark workspace." />
      <SettingsBlock title="Theme">
        <div role="radiogroup" aria-label="Theme" className="grid gap-3 sm:grid-cols-3">
          {THEME_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={choice === o.value}
              onClick={() => setThemeChoice(o.value)}
              className={cn(
                "grid gap-3 rounded-panel border p-3 text-left transition-[border-color,box-shadow]",
                choice === o.value ? "border-signal shadow-[0_0_0_3px_color-mix(in_oklab,var(--signal)_18%,transparent)]" : "border-line hover:border-line-strong",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "grid h-16 grid-cols-[1fr_2fr] gap-1.5 overflow-hidden rounded-[10px] p-1.5 ring-1 ring-line",
                  o.value === "dark" ? "bg-[#141416]" : o.value === "light" ? "bg-[#f6f5f1]" : "bg-[linear-gradient(110deg,#f6f5f1_50%,#141416_50%)]",
                )}
              >
                <span className="rounded-[5px] bg-current opacity-10" />
                <span className="grid content-start gap-1">
                  <span className="h-2 w-3/4 rounded-full bg-[#DFFF1A]" />
                  <span className="h-1.5 w-1/2 rounded-full bg-current opacity-20" />
                </span>
              </span>
              <span className="flex items-center gap-2 text-[13.5px] font-medium">
                <o.icon className="size-4 text-ink-3" aria-hidden="true" /> {o.label}
              </span>
            </button>
          ))}
        </div>
      </SettingsBlock>
    </div>
  );
}
