"use client";

import { create } from "zustand";
import { apply, canRedo, canUndo, createHistory, redo, undo, type History, type Project } from "@/editor/model";

export type SaveState = "saved" | "dirty" | "saving" | "error";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  steps?: { tool: string; summary: string; ok: boolean }[];
  charged?: number;
  /** Computational credits held by generations this turn started. */
  generationCoins?: number;
  error?: boolean;
  /** When it was written, ms since epoch. */
  at?: number;
  /** The full request when it differs from the text shown (a template plan), for a retry. */
  request?: string;
}

interface EditorState {
  history: History;
  selection: string[];
  /** Playhead in timeline ms, mirrored from the player. */
  currentMs: number;
  saveState: SaveState;
  messages: ChatMessage[];
  /** Pixels per second on the timeline. */
  zoom: number;
  /**
   * Makes sure the project exists on the server before something is spent on
   * it. A visitor starts on a local project (id LOCAL_PROJECT_ID); the
   * workspace replaces this once they sign in.
   */
  ensureProject: () => Promise<boolean>;
  setEnsureProject: (fn: () => Promise<boolean>) => void;
  /** Starts editing a project. `messages` is its saved conversation; without it the copy kept in this browser is used. */
  init: (project: Project, messages?: ChatMessage[]) => void;
  /** Runs one undoable edit. Returns false (and changes nothing) if the command throws. */
  edit: (label: string, fn: (p: Project) => Project, coalesceKey?: string) => boolean;
  undo: () => void;
  redo: () => void;
  select: (ids: string[]) => void;
  setCurrentMs: (ms: number) => void;
  setSaveState: (s: SaveState) => void;
  addMessage: (m: ChatMessage) => void;
  updateMessage: (id: string, patch: Partial<ChatMessage>) => void;
  setZoom: (z: number) => void;
  /** The request typed on the start screen, sent once its files are ready. */
  queued: QueuedStart | null;
  setQueued: (q: QueuedStart | null) => void;
}

export interface QueuedStart {
  text: string;
  styleId?: string;
  templateId?: string;
  /** Files were added with it, so it waits until they are uploaded and transcribed. */
  withFiles: boolean;
}

export const LOCAL_PROJECT_ID = "local";

/** Chat turns kept per project in this browser, so a reload keeps the AI conversation. */
const MAX_SAVED_MESSAGES = 40;
const chatKey = (projectId: string) => `vidy-editor-chat:${projectId}`;
const keepsChat = (projectId: string) => projectId !== LOCAL_PROJECT_ID && projectId !== "loading";

function isChatMessage(m: unknown): m is ChatMessage {
  if (!m || typeof m !== "object") return false;
  const c = m as Partial<ChatMessage>;
  return typeof c.id === "string" && (c.role === "user" || c.role === "assistant") && typeof c.text === "string";
}

function loadChat(projectId: string): ChatMessage[] {
  if (!keepsChat(projectId) || typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(chatKey(projectId)) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isChatMessage).slice(-MAX_SAVED_MESSAGES) : [];
  } catch {
    return [];
  }
}

function saveChat(projectId: string, messages: ChatMessage[]) {
  if (!keepsChat(projectId) || typeof window === "undefined") return;
  // A reply still being written is not worth keeping.
  const done = messages.filter((m) => m.role === "user" || m.text !== "").slice(-MAX_SAVED_MESSAGES);
  try {
    window.localStorage.setItem(chatKey(projectId), JSON.stringify(done));
  } catch {
    // Storage full or blocked: the chat simply is not kept across reloads.
  }
}

export const MIN_ZOOM = 8;
export const MAX_ZOOM = 400;

export const useEditor = create<EditorState>((set, get) => ({
  history: createHistory({ schemaVersion: 1, id: "loading", name: "", width: 1920, height: 1080, fps: 30, backgroundColor: "#000000", durationMode: "auto", assets: {}, tracks: [] }),
  selection: [],
  currentMs: 0,
  saveState: "saved",
  messages: [],
  zoom: 60,
  ensureProject: async () => true,
  setEnsureProject: (fn) => set({ ensureProject: fn }),
  init: (project, messages) =>
    set({ history: createHistory(project), selection: [], currentMs: 0, saveState: "saved", messages: messages?.length ? messages : loadChat(project.id) }),
  edit: (label, fn, coalesceKey) => {
    try {
      const next = apply(get().history, label, fn, coalesceKey ? { coalesceKey } : {});
      if (next === get().history) return true;
      const live = new Set(allItemIds(next.present));
      set({ history: next, saveState: "dirty", selection: get().selection.filter((id) => live.has(id)) });
      return true;
    } catch {
      return false;
    }
  },
  undo: () => {
    const h = get().history;
    if (canUndo(h)) set({ history: undo(h), saveState: "dirty" });
  },
  redo: () => {
    const h = get().history;
    if (canRedo(h)) set({ history: redo(h), saveState: "dirty" });
  },
  select: (ids) => set({ selection: ids }),
  setCurrentMs: (ms) => set({ currentMs: ms }),
  setSaveState: (s) => set({ saveState: s }),
  addMessage: (m) => {
    const messages = [...get().messages, m];
    set({ messages });
    saveChat(get().history.present.id, messages);
  },
  updateMessage: (id, patch) => {
    const messages = get().messages.map((m) => (m.id === id ? { ...m, ...patch } : m));
    set({ messages });
    saveChat(get().history.present.id, messages);
  },
  setZoom: (z) => set({ zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z)) }),
  queued: null,
  setQueued: (q) => set({ queued: q }),
}));

export function allItemIds(project: Project): string[] {
  return project.tracks.flatMap((t) => t.items.map((i) => i.id));
}

export const useProject = () => useEditor((s) => s.history.present);
