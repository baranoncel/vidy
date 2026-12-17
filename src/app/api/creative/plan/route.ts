import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { enforceLimit, jsonError, requireUser, withErrors } from "@/lib/api";
import { chargedPlan } from "@/lib/creative/charge";
import { CREATIVE_ASPECTS, MAX_CREATIVE_ITEMS, planCreative } from "@/lib/creative/planner";
import { openaiConfigured } from "@/lib/openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_HISTORY = 12;

const Item = z.object({
  id: z.string().min(1).max(24),
  kind: z.enum(["image", "video"]),
  title: z.string().min(1).max(60),
  prompt: z.string().min(1).max(1800),
  aspect: z.enum(CREATIVE_ASPECTS),
  from: z.string().max(24),
  model: z.string().max(40).optional(),
});

const Body = z.object({
  brief: z.string().trim().min(3).max(3000),
  references: z.array(z.string().trim().min(1).max(120)).max(6).default([]),
  history: z
    .array(z.object({ role: z.enum(["user", "agent"]), text: z.string().max(3000) }))
    .max(MAX_HISTORY * 2)
    .default([]),
  current: z.array(Item).max(MAX_CREATIVE_ITEMS).default([]),
});

/** One turn of the creative agent: the brief (or a follow-up) in, a reply and the updated plan out. */
export const POST = withErrors(async (req: NextRequest) => {
  const user = await requireUser(req);
  await enforceLimit(req, "agent", user.id);
  if (!openaiConfigured()) return jsonError(503, "The creative agent is unavailable right now.", "planner_unavailable");
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "Write what you want to make in a few words, then try again.", "invalid_body");
  const { brief, references, history, current } = parsed.data;
  const plan = await chargedPlan(user.id, "creative agent plan", () => planCreative({ brief, references, history: history.slice(-MAX_HISTORY), current }));
  return NextResponse.json({ plan });
});
