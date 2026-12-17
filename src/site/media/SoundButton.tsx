"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Fired when a clip turns its sound on, so every other clip goes quiet. */
const SOUND_EVENT = "vidy:sound-on";

/**
 * Turns on the soundtrack of the LoopVideo in the same [data-media] box.
 * Previews are silent copies, so the first press swaps in the full file at
 * the same moment. Only one clip on the page plays sound at a time.
 */
export function SoundButton({ label, className }: { label: string; className?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [on, setOn] = useState(false);

  const video = () => ref.current?.closest("[data-media]")?.querySelector<HTMLVideoElement>("video[data-sound-src]") ?? null;

  useEffect(() => {
    const quiet = (e: Event) => {
      const v = video();
      if (!v || (e as CustomEvent<HTMLVideoElement>).detail === v) return;
      v.muted = true;
      setOn(false);
    };
    window.addEventListener(SOUND_EVENT, quiet);
    return () => window.removeEventListener(SOUND_EVENT, quiet);
  }, []);

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const v = video();
    if (!v) return;
    if (on) {
      v.muted = true;
      setOn(false);
      return;
    }
    const full = v.dataset.soundSrc!;
    if (!v.currentSrc.endsWith(full) && v.src !== full) {
      const at = v.currentTime;
      v.src = full;
      v.addEventListener("loadedmetadata", () => (v.currentTime = Math.min(at, v.duration || at)), { once: true });
    }
    v.muted = false;
    void v.play().catch(() => undefined);
    window.dispatchEvent(new CustomEvent(SOUND_EVENT, { detail: v }));
    setOn(true);
  };

  return (
    <button
      ref={ref}
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? `Mute ${label}` : `Play ${label} with sound`}
      className={cn(
        "z-10 flex h-8 items-center gap-1.5 rounded-full bg-black/60 px-2.5 text-[12px] font-medium text-white backdrop-blur-md transition-colors hover:bg-black/80",
        on && "bg-signal text-signal-ink hover:bg-signal-hover",
        className,
      )}
    >
      {on ? <Volume2 className="size-3.5" aria-hidden="true" /> : <VolumeX className="size-3.5" aria-hidden="true" />}
      <span>{on ? "Sound on" : "Sound"}</span>
    </button>
  );
}
