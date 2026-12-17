import type { ElementKind, LibraryPicture } from "@/content/elements";
import type { MediaFrame, Values } from "@/lib/tools/fal-tools";

/** One picture in the form: uploading, uploaded, or picked from the library. */
export interface Pic {
  id: string;
  previewUrl: string;
  /** The URL the run sends; null while uploading. */
  url: string | null;
  progress: number;
  error: string | null;
  frame: MediaFrame | null;
  /** Set for library pictures, which need no upload. */
  libraryId?: string;
}

/** What a reference slot is for, which decides its empty-state wording and library tab. */
export type SlotKind = ElementKind | "photo";

export interface SlotSpec {
  /** The @name used in the prompt. */
  name: string;
  /** "Your product", shown on the empty slot. */
  label: string;
  kind: SlotKind;
  /** The template's own words for this subject, used when no picture is added. */
  fallback?: string;
  /** The run cannot start without this picture. */
  required?: boolean;
}

export interface RefSlot extends SlotSpec {
  id: string;
  pic: Pic | null;
  /** Slots a template asked for stay when their picture is removed. */
  fixed: boolean;
}

/** Where the generator starts: from a template, a link, or nothing. */
export interface GeneratorStart {
  family: string;
  prompt: string;
  settings: Values;
  refSlots: SlotSpec[];
  /** A frame slot a template asks for, e.g. "Your property", with the @name its prompt uses. */
  startSlot?: SlotSpec;
  endSlot?: SlotSpec;
  template?: { name: string; href: string };
}

export type Library = LibraryPicture[];
