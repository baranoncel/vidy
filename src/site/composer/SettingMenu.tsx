"use client";

import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, Clock3, Gem, MonitorPlay, Volume2, VolumeX } from "lucide-react";
import type { ToolField } from "@/lib/tools/fal-tools";
import { cn } from "@/lib/utils";
import { resolutionLabel } from "./model-facts";
import { composerSkin, type ComposerTone } from "./skin";

type SelectField = Extract<ToolField, { kind: "select" }>;

/** A rectangle drawn in the ratio itself, so 9:16 reads as tall before the numbers are read. */
export function AspectGlyph({ ratio, className }: { ratio: string; className?: string }) {
  const [w, h] = ratio.split(":").map(Number);
  if (!w || !h) return null;
  const max = 14;
  const width = w >= h ? max : Math.max(6, (max * w) / h);
  const height = h >= w ? max : Math.max(6, (max * h) / w);
  return (
    <span aria-hidden="true" className={cn("grid size-4 shrink-0 place-items-center", className)}>
      <span className="rounded-[2.5px] border-[1.5px] border-current" style={{ width, height }} />
    </span>
  );
}

function FieldIcon({ field, value }: { field: SelectField; value: string }) {
  if (field.name === "aspect") return <AspectGlyph ratio={value} />;
  if (field.name === "duration") return <Clock3 className="size-3.5" aria-hidden="true" />;
  if (field.name === "quality") return <Gem className="size-3.5" aria-hidden="true" />;
  return <MonitorPlay className="size-3.5" aria-hidden="true" />;
}

function optionText(field: SelectField, value: string, label: string): string {
  if (field.name === "resolution" || field.name === "size") return resolutionLabel(value);
  if (field.name === "duration") return `${Number.parseInt(value, 10)} s`;
  return label;
}

interface SettingMenuProps {
  field: SelectField;
  value: string;
  onChange: (value: string) => void;
  tone: ComposerTone;
}

/** One setting of the prompt bar as a compact chip that opens its choices. */
export function SettingMenu({ field, value, onChange, tone }: SettingMenuProps) {
  const skin = composerSkin(tone);
  const current = field.options.find((o) => o.value === value) ?? field.options[0];
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={`${field.label}: ${optionText(field, current.value, current.label)}`}
        className={cn("flex h-10 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors", skin.chip)}
      >
        <span className={skin.muted}>
          <FieldIcon field={field} value={current.value} />
        </span>
        {optionText(field, current.value, current.label)}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className={cn(
            "z-50 min-w-44 rounded-[16px] border p-1.5 outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[side=bottom]:slide-in-from-top-1",
            skin.panel,
          )}
        >
          <Menu.Label className={cn("px-2.5 pb-1.5 pt-1 text-[11px] font-medium uppercase tracking-[0.08em]", skin.muted)}>{field.label}</Menu.Label>
          <Menu.RadioGroup value={current.value} onValueChange={onChange} className={cn(field.name === "aspect" && field.options.length > 4 && "grid grid-cols-2 gap-0.5")}>
            {field.options.map((o) => (
              <Menu.RadioItem
                key={o.value}
                value={o.value}
                className={cn(
                  "flex cursor-pointer select-none items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13px] outline-none transition-colors data-[highlighted]:bg-white/[0.08] data-[state=checked]:font-semibold",
                  tone === "light" && "data-[highlighted]:bg-surface-2",
                )}
              >
                <span className={cn("w-4", skin.muted)}>
                  <FieldIcon field={field} value={o.value} />
                </span>
                <span className="flex-1">{optionText(field, o.value, o.label)}</span>
                <Menu.ItemIndicator>
                  <Check className="size-3.5 text-signal" aria-hidden="true" />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** The sound switch, shown as a chip that says what it will do. */
export function SoundChip({ on, onToggle, tone }: { on: boolean; onToggle: () => void; tone: ComposerTone }) {
  const skin = composerSkin(tone);
  return (
    <button type="button" aria-pressed={on} onClick={onToggle} className={cn("flex h-10 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors", skin.chip)}>
      {on ? <Volume2 className="size-3.5 text-signal" aria-hidden="true" /> : <VolumeX className={cn("size-3.5", skin.muted)} aria-hidden="true" />}
      {on ? "Sound on" : "Sound off"}
    </button>
  );
}
