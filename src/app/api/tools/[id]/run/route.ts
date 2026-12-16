import { NextResponse, type NextRequest } from "next/server";
import { enforceLimit, jsonError, requireUser, withErrors } from "@/lib/api";
import { InsufficientCoinsError } from "@/lib/coins";
import { getFalTool } from "@/lib/tools/fal-tools";
import { submitToolJob, ToolInputError } from "@/lib/tools/run-tool";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = withErrors(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const tool = getFalTool(id);
  if (!tool) return jsonError(404, "Unknown tool", "unknown_tool");

  const user = await requireUser(req);
  await enforceLimit(req, tool.output === "video" ? "expensive" : "jobs", user.id);

  const body = (await req.json().catch(() => null)) as { model?: unknown; values?: unknown } | null;
  if (!body || typeof body.values !== "object" || body.values === null) {
    return jsonError(400, "Missing values", "invalid_body");
  }

  try {
    const result = await submitToolJob({
      userId: user.id,
      toolId: id,
      modelSlug: typeof body.model === "string" ? body.model : null,
      values: body.values as Record<string, unknown>,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ToolInputError) return jsonError(422, err.message, "invalid_input", { fields: err.fieldErrors });
    if (err instanceof InsufficientCoinsError) {
      return jsonError(402, "Not enough computational credits for this run.", "insufficient_coins", { required: err.required, balance: err.balance });
    }
    throw err;
  }
});
