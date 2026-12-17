import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/api", () => ({
  requireUser: async () => ({ id: "u1", plan: "sub_studio" }),
  enforceLimit: async () => {},
  jsonError: (status: number, error: string, code?: string, details?: unknown) => NextResponse.json({ error, code, details }, { status }),
  withErrors: <T,>(h: T) => h,
}));
const findUnique = vi.fn();
vi.mock("@/lib/db", () => ({ prisma: { user: { findUnique } } }));
const presignPut = vi.fn(async () => "https://r2.example.com/put");
vi.mock("@/lib/r2", () => ({ presignPut, publicUrlFor: (k: string) => `https://cdn.example.com/${k}`, userUploadKey: (u: string, id: string, ext: string) => `users/${u}/uploads/${id}.${ext}` }));

const { POST } = await import("./route");
const MB = 1024 ** 2;
const ask = (size: number) => POST(new NextRequest("https://www.example.com/api/uploads/presign", { method: "POST", body: JSON.stringify({ ext: "mp4", size }) }));

describe("presign upload limit by plan (L8)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("refuses a file over the Free plan's 500 MB, using the plan in the database, not the session", async () => {
    findUnique.mockResolvedValue({ plan: "free" });
    const res = await ask(501 * MB);
    expect(res.status).toBe(413);
    const body = await res.json();
    expect(body.code).toBe("too_large_for_plan");
    expect(body.error).toMatch(/500 MB/);
    expect(presignPut).not.toHaveBeenCalled();
  });

  it("allows a Free upload at the limit", async () => {
    findUnique.mockResolvedValue({ plan: "free" });
    expect((await ask(500 * MB)).status).toBe(200);
    expect(presignPut).toHaveBeenCalledWith(expect.any(String), "video/mp4", 3600, 500 * MB);
  });

  it("lets a Starter subscriber upload up to the 2 GB ceiling", async () => {
    findUnique.mockResolvedValue({ plan: "sub_starter" });
    expect((await ask(1500 * MB)).status).toBe(200);
  });

  it("keeps the 2 GB ceiling for plans that list more", async () => {
    findUnique.mockResolvedValue({ plan: "sub_studio" });
    const res = await ask(2 * 1024 * MB + 1);
    expect(res.status).toBe(413);
    expect((await res.json()).code).toBe("too_large");
  });
});
