import { createEmptyProject, newCaptionItem, newMediaItem, newShapeItem, newTextItem, newTrack } from "../factory";
import type { Asset, CaptionWord, Item, Project, Track } from "../schema";
import type { IdFactory } from "../types";

export function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}

export function without<T extends object>(obj: T, key: keyof T): T {
  return Object.fromEntries(Object.entries(obj).filter(([k]) => k !== key)) as T;
}

export function seqIds(prefix = "id"): IdFactory {
  let n = 0;
  return () => `${prefix}-${++n}`;
}

export function word(text: string, startMs: number, endMs: number): CaptionWord {
  return { text, startMs, endMs, timestampMs: (startMs + endMs) / 2, confidence: 1 };
}

export const VIDEO: Asset = {
  id: "vid",
  kind: "video",
  name: "talk.mp4",
  src: "https://cdn.example.com/talk.mp4",
  durationMs: 10_000,
  width: 1920,
  height: 1080,
  hasAudio: true,
  transcript: {
    language: "en",
    words: [word("hello", 0, 400), word("um", 500, 700), word("world", 800, 1200), word("again", 2000, 2400)],
  },
};

export const AUDIO: Asset = {
  id: "aud",
  kind: "audio",
  name: "music.mp3",
  src: "https://cdn.example.com/music.mp3",
  durationMs: 20_000,
};

export const IMAGE: Asset = {
  id: "img",
  kind: "image",
  name: "logo.png",
  src: "/logo.png",
  width: 500,
  height: 500,
};

export function media(id: string, start: number, duration: number, extra: Partial<Item> = {}): Item {
  return { ...newMediaItem({ assetId: "vid", start, duration }), id, ...extra } as Item;
}

export function text(id: string, start: number, duration: number, extra: Partial<Item> = {}): Item {
  return { ...newTextItem({ text: "Title", start, duration }), id, ...extra } as Item;
}

export function shape(id: string, start: number, duration: number): Item {
  return { ...newShapeItem({ start, duration }), id } as Item;
}

export function caption(id: string, start: number, duration: number, words: CaptionWord[]): Item {
  return { ...newCaptionItem({ start, duration, words }), id } as Item;
}

export function track(kind: Track["kind"], id: string, items: Item[], extra: Partial<Track> = {}): Track {
  return { ...newTrack(kind, id), items, ...extra };
}

/**
 * v1: c1 [0,4000) src 1000-5000 at 1x, c2 [4000,6000) src 0-4000 at 2x.
 * text: x1 [1000,4000). audio: a1 [0,8000). captions: cap1 [0,2000).
 */
export function fixture(): Project {
  return {
    ...createEmptyProject({ id: "p1", name: "Fixture" }),
    assets: { vid: VIDEO, aud: AUDIO, img: IMAGE },
    tracks: [
      track("video", "v1", [media("c1", 0, 4000, { trimStart: 1000 }), media("c2", 4000, 2000, { speed: 2 })]),
      track("text", "t1", [text("x1", 1000, 3000)]),
      track("audio", "au1", [{ ...newMediaItem({ assetId: "aud", duration: 8000 }), id: "a1" }]),
      track("caption", "cc1", [caption("cap1", 0, 2000, [word("hi", 100, 500), word("there", 600, 1500)])]),
    ],
  };
}
