import { describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

vi.mock("server-only", () => ({}));
let limited = false;
vi.mock("@/lib/api", () => ({
  requireUser: async () => ({ id: "u-stream" }),
  enforceLimit: async () => {
    if (limited) throw NextResponse.json({ code: "rate_limited" }, { status: 429 });
  },
  jsonError: (status: number, error: string, code?: string) => NextResponse.json({ error, code }, { status }),
}));
vi.mock("@/lib/db", () => ({ prisma: { job: { findUnique: async () => ({ id: "j1", userId: "u-stream", status: "running" }) } } }));
vi.mock("@/lib/jobs", () => ({ refreshJobStatus: async () => null }));

const { GET } = await import("./route");
const { MAX_STREAMS_PER_USER, openStreams } = await import("@/lib/stream-slots");
const params = { params: Promise.resolve({ id: "j1" }) };

describe("job status stream limits (L9)", () => {
  it("answers 429 when the open rate limit is hit", async () => {
    limited = true;
    expect((await GET(new NextRequest("https://x/api/jobs/j1/stream"), params)).status).toBe(429);
    limited = false;
  });

  it("caps open streams per user and frees the slot when the client disconnects", async () => {
    const controllers = Array.from({ length: MAX_STREAMS_PER_USER }, () => new AbortController());
    const responses = await Promise.all(controllers.map((c) => GET(new NextRequest("https://x/api/jobs/j1/stream", { signal: c.signal }), params)));
    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(openStreams("u-stream")).toBe(MAX_STREAMS_PER_USER);
    const extra = await GET(new NextRequest("https://x/api/jobs/j1/stream"), params);
    expect(extra.status).toBe(429);
    expect((await extra.json()).code).toBe("too_many_streams");

    controllers.forEach((c) => c.abort());
    await Promise.all(responses.map((r) => r.body!.cancel()));
    await vi.waitFor(() => expect(openStreams("u-stream")).toBe(0), { timeout: 4000 });
  });
});
