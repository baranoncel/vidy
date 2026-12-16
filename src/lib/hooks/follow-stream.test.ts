import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { followStream, streamEndMessage } from "./follow-stream";
import { toRunStatus } from "./useFeatureRun";

type Listener = (ev: MessageEvent<string>) => void;

/** Minimal stand-in for the browser EventSource, driven by the test. */
class FakeEventSource {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  static instances: FakeEventSource[] = [];

  readyState = FakeEventSource.OPEN;
  onerror: (() => void) | null = null;
  private listeners = new Map<string, Listener[]>();

  constructor(public url: string) {
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, fn: Listener) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }

  close() {
    this.readyState = FakeEventSource.CLOSED;
  }

  emit(type: string, data: unknown = {}) {
    const ev = { data: typeof data === "string" ? data : JSON.stringify(data) } as MessageEvent<string>;
    for (const fn of this.listeners.get(type) ?? []) fn(ev);
  }

  fail(closed: boolean) {
    this.readyState = closed ? FakeEventSource.CLOSED : FakeEventSource.CONNECTING;
    this.onerror?.();
  }
}

const latest = () => FakeEventSource.instances[FakeEventSource.instances.length - 1];

beforeEach(() => {
  FakeEventSource.instances = [];
  vi.stubGlobal("EventSource", FakeEventSource);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("followStream", () => {
  it("delivers parsed updates and ends with done", () => {
    const updates: unknown[] = [];
    const onEnd = vi.fn();
    followStream("/s", { onUpdate: (u) => updates.push(u), onEnd });

    latest().emit("update", { status: "running" });
    latest().emit("update", { status: "completed", outputUrl: "https://cdn/x.mp4" });
    latest().emit("done");

    expect(updates).toEqual([{ status: "running" }, { status: "completed", outputUrl: "https://cdn/x.mp4" }]);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith("done");
    expect(latest().readyState).toBe(FakeEventSource.CLOSED);
  });

  it("skips a malformed frame without ending", () => {
    const onUpdate = vi.fn();
    const onEnd = vi.fn();
    followStream("/s", { onUpdate, onEnd });

    latest().emit("update", "{not json");
    latest().emit("update", { status: "running" });

    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate).toHaveBeenCalledWith({ status: "running" });
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("reconnects after a server timeout while before the deadline", () => {
    const onEnd = vi.fn();
    followStream("/s", { onUpdate: () => {}, onEnd, deadlineMs: 60_000 });

    latest().emit("timeout");

    expect(FakeEventSource.instances).toHaveLength(2);
    expect(onEnd).not.toHaveBeenCalled();
    latest().emit("done");
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith("done");
  });

  it("gives up after the deadline instead of reconnecting", () => {
    vi.useFakeTimers();
    const onEnd = vi.fn();
    followStream("/s", { onUpdate: () => {}, onEnd, deadlineMs: 1_000 });

    vi.advanceTimersByTime(1_001);
    latest().emit("timeout");

    expect(FakeEventSource.instances).toHaveLength(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith("gave-up");
  });

  it("reports a missing job", () => {
    const onEnd = vi.fn();
    followStream("/s", { onUpdate: () => {}, onEnd });
    latest().emit("run-error", { message: "Job vanished" });
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith("missing");
  });

  it("ignores transient errors while the browser reconnects, ends once closed", () => {
    const onEnd = vi.fn();
    followStream("/s", { onUpdate: () => {}, onEnd });

    latest().fail(false);
    expect(onEnd).not.toHaveBeenCalled();

    latest().fail(true);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith("disconnected");
  });

  it("close() stops silently without calling onEnd", () => {
    const onEnd = vi.fn();
    const handle = followStream("/s", { onUpdate: () => {}, onEnd });
    handle.close();
    latest().emit("done");
    expect(onEnd).not.toHaveBeenCalled();
    expect(latest().readyState).toBe(FakeEventSource.CLOSED);
  });
});

describe("streamEndMessage", () => {
  it("has no message for a normal finish and a message for every other end", () => {
    expect(streamEndMessage("done")).toBeNull();
    for (const r of ["gave-up", "missing", "disconnected"] as const) {
      expect(streamEndMessage(r)).toMatch(/\w/);
    }
  });
});

describe("toRunStatus", () => {
  it("maps server statuses, treating cancelled as failed", () => {
    expect(toRunStatus("completed", "running")).toBe("completed");
    expect(toRunStatus("failed", "running")).toBe("failed");
    expect(toRunStatus("cancelled", "running")).toBe("failed");
    expect(toRunStatus("planning", "queued")).toBe("running");
    expect(toRunStatus("queued", "idle")).toBe("queued");
  });

  it("keeps the previous status for unknown or missing values", () => {
    expect(toRunStatus(undefined, "running")).toBe("running");
    expect(toRunStatus("weird", "queued")).toBe("queued");
  });
});
