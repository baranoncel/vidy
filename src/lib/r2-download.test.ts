import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { downloadToBuffer, DownloadTooLargeError } = await import("./r2");

function streamed(chunks: number[], headers: Record<string, string> = {}) {
  let pulled = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      if (pulled >= chunks.length) return c.close();
      c.enqueue(new Uint8Array(chunks[pulled++]));
    },
  });
  return { res: new Response(body, { status: 200, headers: { "content-type": "video/mp4", ...headers } }), pulled: () => pulled };
}

describe("downloadToBuffer", () => {
  it("returns the bytes and content type under the cap", async () => {
    const { res } = streamed([4, 4]);
    const out = await downloadToBuffer("https://v3.fal.media/a.mp4", { maxBytes: 10, fetcher: async () => res });
    expect(out.buffer.length).toBe(8);
    expect(out.contentType).toBe("video/mp4");
  });

  it("refuses up front when Content-Length is over the cap, without reading the body", async () => {
    const s = streamed([4], { "content-length": "11" });
    await expect(downloadToBuffer("https://x/a.mp4", { maxBytes: 10, fetcher: async () => s.res })).rejects.toBeInstanceOf(DownloadTooLargeError);
    expect(s.pulled()).toBeLessThanOrEqual(1);
  });

  it("stops streaming once the bytes pass the cap when the length is missing or wrong", async () => {
    const s = streamed([6, 6, 6, 6, 6], { "content-length": "5" });
    await expect(downloadToBuffer("https://x/a.mp4", { maxBytes: 10, fetcher: async () => s.res })).rejects.toBeInstanceOf(DownloadTooLargeError);
    expect(s.pulled()).toBeLessThan(5);
  });

  it("throws on an HTTP error", async () => {
    await expect(downloadToBuffer("https://x/a.mp4", { fetcher: async () => new Response("no", { status: 404 }) })).rejects.toThrow(/404/);
  });

  it("aborts a download that hangs past the timeout", async () => {
    const fetcher = (_: unknown, init?: RequestInit) =>
      new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));
    await expect(downloadToBuffer("https://x/a.mp4", { timeoutMs: 10, fetcher: fetcher as typeof fetch })).rejects.toThrow(/abort/);
  });
});
