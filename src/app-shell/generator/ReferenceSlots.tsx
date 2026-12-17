"use client";

import { cleanReferenceName, isReferenceName } from "@/lib/tools/generator";
import { cn } from "@/lib/utils";
import { libraryPic, PictureSlot, startUpload } from "./PictureSlot";
import type { Library, Pic, RefSlot } from "./types";

/** A free @name: the preferred one if unused, else image1, image2 and so on. */
export function freeName(slots: RefSlot[], preferred?: string): string {
  const taken = new Set(slots.map((s) => s.name));
  if (preferred && isReferenceName(preferred) && !taken.has(preferred)) return preferred;
  for (let i = 1; ; i++) if (!taken.has(`image${i}`)) return `image${i}`;
}

interface ReferenceSlotsProps {
  slots: RefSlot[];
  setSlots: (update: (prev: RefSlot[]) => RefSlot[]) => void;
  limit: number;
  library: Library;
  disabled: boolean;
  /** "Add a character or product" for video, "Add an image" for images. */
  addLabel: string;
  error?: string;
  /** Called when a picture is placed, so the generator can move to a model that takes references. */
  onPlace?: () => void;
}

/** The reference pictures, each with the @name the prompt uses for it. */
export function ReferenceSlots({ slots, setSlots, limit, library, disabled, addLabel, error, onPlace }: ReferenceSlotsProps) {
  const patchPic = (slotId: string, p: Partial<Pic>) => setSlots((prev) => prev.map((s) => (s.id === slotId && s.pic ? { ...s, pic: { ...s.pic, ...p } } : s)));

  const fill = (slotId: string, pic: Pic) => {
    setSlots((prev) => prev.map((s) => (s.id === slotId ? { ...s, pic } : s)));
    onPlace?.();
  };

  const add = (pic: (slotId: string) => Pic, preferred?: string) => {
    const id = crypto.randomUUID();
    setSlots((prev) => [...prev, { id, name: freeName(prev, preferred), label: "Reference", kind: "character", pic: pic(id), fixed: false }]);
    onPlace?.();
  };

  const remove = (slot: RefSlot) => {
    if (slot.pic && !slot.pic.libraryId) URL.revokeObjectURL(slot.pic.previewUrl);
    setSlots((prev) => (slot.fixed ? prev.map((s) => (s.id === slot.id ? { ...s, pic: null } : s)) : prev.filter((s) => s.id !== slot.id)));
  };

  const rename = (slot: RefSlot, raw: string) => setSlots((prev) => prev.map((s) => (s.id === slot.id ? { ...s, name: cleanReferenceName(raw) } : s)));

  /** On blur an empty or repeated name falls back to a free one. */
  const settleName = (slot: RefSlot) =>
    setSlots((prev) => {
      const others = prev.filter((s) => s.id !== slot.id);
      const current = prev.find((s) => s.id === slot.id)!;
      const ok = isReferenceName(current.name) && !others.some((s) => s.name === current.name);
      return ok ? prev : prev.map((s) => (s.id === slot.id ? { ...s, name: freeName(others) } : s));
    });

  const filled = slots.filter((s) => s.pic).length;

  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-3">
        {slots.map((slot) => (
          <PictureSlot
            key={slot.id}
            label={slot.label}
            kind={slot.kind}
            pic={slot.pic}
            library={library}
            disabled={disabled}
            error={Boolean(error) && !slot.pic}
            onUpload={(file) => fill(slot.id, startUpload(file, (p) => patchPic(slot.id, p)))}
            onLibrary={(p) => fill(slot.id, libraryPic(p))}
            onRemove={() => remove(slot)}
            footer={
              <label className={cn("flex h-7 items-center rounded-[8px] border border-line bg-surface px-2 text-[12px] focus-within:border-ink-3", !slot.pic && "opacity-70")}>
                <span className="text-ink-3">@</span>
                <input
                  value={slot.name}
                  onChange={(e) => rename(slot, e.target.value)}
                  onBlur={() => settleName(slot)}
                  disabled={disabled}
                  aria-label={`Name for ${slot.label} in the prompt`}
                  className="w-full min-w-0 bg-transparent font-medium text-ink outline-none"
                />
              </label>
            }
          />
        ))}
        {filled < limit && slots.length < limit ? (
          <PictureSlot
            label={addLabel}
            kind="character"
            pic={null}
            library={library}
            disabled={disabled}
            onUpload={(file) => add((id) => startUpload(file, (p) => patchPic(id, p)))}
            onLibrary={(p) => add(() => libraryPic(p), p.name)}
            onRemove={() => undefined}
          />
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
