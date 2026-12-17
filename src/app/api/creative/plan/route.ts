import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { enforceLimit, jsonError, requireUser, withErrors } from "@/lib/api";
import { chargedPlan } from "@/lib/creative/charge";
import { fitPlanHistory, MAX_BRIEF_CHARS, MAX_HISTORY_MESSAGES, MAX_HISTORY_USER_CHARS, MAX_PLAN_REFERENCES, MAX_REFERENCE_CHARS } from "@/lib/creative/plan-input";
import { CREATIVE_ASPECTS, MAX_CREATIVE_ITEMS, planCreative } from "@/lib/creative/planner";
import { openaiConfigured } from "@/lib/openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const Item = z.object({
  id: z.string().min(1).max(24),
  kind: z.enum(["image", "video"]),
  title: z.string().min(1).max(60),
  prompt: z.string().min(1).max(1800),
  aspect: z.enum(CREATIVE_ASPECTS),
  from: z.string().max(24),
  model: z.string().max(40).optional(),
});

// Every field is capped, and fitPlanHistory caps their sum: a plan is a flat fee (see plan-input.ts).
const Body = z.object({
  brief: z.string().trim().min(3).max(MAX_BRIEF_CHARS),
  references: z.array(z.string().trim().min(1).max(MAX_REFERENCE_CHARS)).max(MAX_PLAN_REFERENCES).default([]),
  history: z
    .array(z.object({ role: z.enum(["user", "agent"]), text: z.string().max(MAX_HISTORY_USER_CHARS) }))
    .max(MAX_HISTORY_MESSAGES * 2)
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
  const { brief, references, current } = parsed.data;
  const history = fitPlanHistory({ brief, references, history: parsed.data.history, currentJson: JSON.stringify(current) });
  if (!history) return jsonError(413, "This plan is too long for one turn. Start a new plan.", "too_long");
  const plan = await chargedPlan(user.id, "creative agent plan", () => planCreative({ brief, references, history, current }));
  return NextResponse.json({ plan });
});
