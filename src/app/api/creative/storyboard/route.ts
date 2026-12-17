import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { enforceLimit, jsonError, requireUser, withErrors } from "@/lib/api";
import { chargedPlan } from "@/lib/creative/charge";
import { planStoryboard } from "@/lib/creative/planner";
import { openaiConfigured } from "@/lib/openai";
import { MAX_REFERENCES, STORYBOARD_ASPECTS, STORYBOARD_STYLES } from "@/lib/tools/models/storyboard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const Body = z.object({
  idea: z.string().trim().min(3).max(2000),
  style: z.enum(STORYBOARD_STYLES.map((s) => s.id) as [string, ...string[]]),
  aspect: z.enum(STORYBOARD_ASPECTS),
  references: z.array(z.string().trim().min(1).max(120)).max(MAX_REFERENCES).default([]),
});

/** Writes the nine shots of a storyboard from an idea. The drawing is a normal tool run afterwards. */
export const POST = withErrors(async (req: NextRequest) => {
  const user = await requireUser(req);
  await enforceLimit(req, "agent", user.id);
  if (!openaiConfigured()) return jsonError(503, "Writing shots is unavailable right now.", "planner_unavailable");
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "Describe the story in a few words, then try again.", "invalid_body");
  const style = STORYBOARD_STYLES.find((s) => s.id === parsed.data.style)!;
  const plan = await chargedPlan(user.id, "storyboard shots", () => planStoryboard({ idea: parsed.data.idea, style: style.label, aspect: parsed.data.aspect, references: parsed.data.references }));
  return NextResponse.json({ plan });
});
