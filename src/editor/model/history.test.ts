import { describe, expect, it } from "vitest";
import { deepFreeze, fixture } from "./__fixtures__/fixtures";
import { moveItem, updateItem } from "./commands";
import {
  apply,
  canRedo,
  canUndo,
  COALESCE_WINDOW_MS,
  createHistory,
  HISTORY_LIMIT,
  redo,
  redoLabel,
  undo,
  undoLabel,
  type History,
} from "./history";
import type { MediaItem, Project } from "./schema";
import { findItem } from "./queries";

const opacity = (p: Project) => (findItem(p, "c1")?.item as MediaItem).opacity;
const setOpacity = (value: number) => (p: Project) => updateItem(p, { itemId: "c1", patch: { opacity: value } });

describe("history", () => {
  it("undoes and redoes in order with labels", () => {
    const base = deepFreeze(fixture());
    let h = createHistory(base);
    expect([canUndo(h), canRedo(h)]).toEqual([false, false]);
    h = apply(h, "Move clip", (p) => moveItem(p, { itemId: "c2", start: 7000 }), { now: 0 });
    h = apply(h, "Fade", setOpacity(0.5), { now: 10 });
    expect(undoLabel(h)).toBe("Fade");
    h = undo(h);
    expect(opacity(h.present)).toBe(1);
    expect([undoLabel(h), redoLabel(h)]).toEqual(["Move clip", "Fade"]);
    h = undo(h);
    expect(h.present).toBe(base);
    expect(canUndo(h)).toBe(false);
    expect(undo(h)).toBe(h);
    h = redo(h);
    h = redo(h);
    expect(opacity(h.present)).toBe(0.5);
    expect(redo(h)).toBe(h);
  });

  it("a new apply clears the redo stack", () => {
    let h = apply(createHistory(fixture()), "a", setOpacity(0.5), { now: 0 });
    h = undo(h);
    h = apply(h, "b", setOpacity(0.2), { now: 5 });
    expect(canRedo(h)).toBe(false);
  });

  it("coalesces same-key applies within the window into one entry", () => {
    const base = fixture();
    let h = createHistory(base);
    for (let i = 1; i <= 5; i++) {
      h = apply(h, "Opacity", setOpacity(i / 10), { coalesceKey: "opacity:c1", now: i * 100 });
    }
    expect(h.past).toHaveLength(1);
    expect(opacity(h.present)).toBe(0.5);
    expect(undo(h).present).toBe(base);
  });

  it("does not coalesce across keys, gaps longer than the window, or after undo", () => {
    let h = createHistory(fixture());
    h = apply(h, "o", setOpacity(0.1), { coalesceKey: "k", now: 0 });
    h = apply(h, "o", setOpacity(0.2), { coalesceKey: "k", now: COALESCE_WINDOW_MS + 1 });
    expect(h.past).toHaveLength(2);
    h = apply(h, "o", setOpacity(0.3), { coalesceKey: "other", now: COALESCE_WINDOW_MS + 2 });
    expect(h.past).toHaveLength(3);
    h = apply(h, "plain", setOpacity(0.4), { now: COALESCE_WINDOW_MS + 3 });
    h = apply(h, "o", setOpacity(0.5), { coalesceKey: "other", now: COALESCE_WINDOW_MS + 4 });
    expect(h.past).toHaveLength(5);
    h = undo(h);
    h = apply(h, "o", setOpacity(0.6), { coalesceKey: "other", now: COALESCE_WINDOW_MS + 5 });
    expect(h.past).toHaveLength(5);
  });

  it("caps the past at the limit, dropping the oldest", () => {
    let h: History = createHistory(fixture());
    for (let i = 0; i < HISTORY_LIMIT + 25; i++) {
      h = apply(h, `step ${i}`, setOpacity((i % 100) / 100 + 0.001), { now: i });
    }
    expect(h.past).toHaveLength(HISTORY_LIMIT);
    expect(h.past[0].label).toBe("step 25");
  });

  it("is a no-op when fn returns the same project and propagates errors", () => {
    const h = createHistory(deepFreeze(fixture()));
    expect(apply(h, "noop", (p) => p)).toBe(h);
    expect(() => apply(h, "bad", (p) => moveItem(p, { itemId: "c1", start: 3000 }))).toThrow(/overlap/);
    expect(h.past).toHaveLength(0);
  });

  it("uses Date.now by default", () => {
    const h = apply(createHistory(fixture()), "x", setOpacity(0.3), { coalesceKey: "k" });
    expect(h.last?.at).toBeGreaterThan(0);
  });
});
