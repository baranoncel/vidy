import { NextResponse, type NextRequest } from "next/server";
import { enforceLimit, jsonError, requireUser, withErrors } from "@/lib/api";
import { debitCoinsOrThrow, getCoinBalance, InsufficientCoinsError, reconcileCoins } from "@/lib/coins";
import { EDITOR_MODEL, failedTurnCharge, MAX_INPUT_TOKENS, MAX_OUTPUT_TOKENS, maxTurnUsd, OPENAI_PRICES, promptTokens, runEditorAgent, turnBudgetUsd, usageUsd, type ChatTurn } from "@/lib/editor/agent";
import { appendChat, findOwnProject, ProjectInputError, readProject, saveProject } from "@/lib/editor/projects";
import { log } from "@/lib/logger";
import { openaiConfigured } from "@/lib/openai";
import { falUsdToCoins, providerUsdForCoins } from "@/lib/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_MESSAGE = 2000;
const MAX_HISTORY = 20;

function readHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(-MAX_HISTORY)
    .filter((h): h is ChatTurn => !!h && (h.role === "user" || h.role === "assistant") && typeof h.text === "string")
    .map((h) => ({ role: h.role, text: h.text.slice(0, 4000) }));
}

/**
 * One turn of the AI video editor. The client sends its current project (it
 * may hold unsaved edits); the server checks it, holds the most the turn can
 * cost, runs the agent, charges what OpenAI actually billed with the usual
 * markup, saves the result and returns it.
 */
export const POST = withErrors(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  if (!openaiConfigured() || !OPENAI_PRICES[EDITOR_MODEL]) return jsonError(503, "The AI editor is not available right now.", "agent_unavailable");
  const user = await requireUser(req);
  await enforceLimit(req, "agent", user.id);
  const id = (await params).id;
  if (!(await findOwnProject(user.id, id))) return jsonError(404, "Project not found", "not_found");

  const body = (await req.json().catch(() => null)) as { project?: unknown; message?: unknown; display?: unknown; history?: unknown; ids?: { user?: unknown; reply?: unknown } } | null;
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, MAX_MESSAGE) : "";
  if (!message) return jsonError(400, "Say what to change.", "invalid_body");
  let project;
  try {
    project = readProject(body?.project);
  } catch (err) {
    if (err instanceof ProjectInputError) return jsonError(422, err.message, "invalid_project");
    throw err;
  }
  if (project.id !== id) return jsonError(400, "Project id does not match", "invalid_body");
  const history = readHistory(body?.history);

  const tokens = promptTokens(project, history, message);
  if (tokens > MAX_INPUT_TOKENS) return jsonError(413, "This video's transcript is too long for one AI turn. Split it into shorter projects.", "too_long");

  const oneRound = usageUsd(EDITOR_MODEL, { inputTokens: tokens, cachedTokens: 0, outputTokens: MAX_OUTPUT_TOKENS });
  const balance = await getCoinBalance(user.id);
  const budgetUsd = turnBudgetUsd(maxTurnUsd(EDITOR_MODEL, tokens), oneRound, providerUsdForCoins(balance));
  if (budgetUsd === null) {
    return jsonError(402, "Not enough computational credits for an AI edit.", "insufficient_coins", { required: falUsdToCoins(oneRound), balance });
  }

  const hold = falUsdToCoins(budgetUsd);
  try {
    await debitCoinsOrThrow(user.id, hold, { modelSlug: EDITOR_MODEL, notes: "AI editor turn" });
  } catch (err) {
    if (err instanceof InsufficientCoinsError) {
      return jsonError(402, "Not enough computational credits for an AI edit.", "insufficient_coins", { required: falUsdToCoins(oneRound), balance: err.balance });
    }
    throw err;
  }

  let result;
  try {
    result = await runEditorAgent({ project, history, message, budgetUsd, userId: user.id });
  } catch (err) {
    // Keep what the rounds that ran cost (OpenAI billed them) and return the rest of the hold.
    const spent = failedTurnCharge(hold, err, falUsdToCoins);
    await reconcileCoins(user.id, hold, spent, { modelSlug: EDITOR_MODEL, notes: `AI editor turn failed, ${spent} of ${hold} held kept` });
    log.error("editor agent failed", { userId: user.id, projectId: id, spent, err: String(err) });
    const refunded = spent > 0 ? "Only the part already used was charged; the rest was refunded." : "Your computational credits were refunded.";
    return jsonError(502, `The AI editor could not finish. ${refunded} Try again.`, "agent_failed", { charged: spent });
  }

  const charged = Math.min(hold, falUsdToCoins(result.usd));
  await reconcileCoins(user.id, hold, charged, { modelSlug: EDITOR_MODEL, notes: `AI editor turn: ${result.usage.inputTokens} in, ${result.usage.outputTokens} out` });
  await saveProject(user.id, result.project);
  // The turn is kept with the project even if the tab closes before the reply arrives.
  const ids = { user: typeof body?.ids?.user === "string" ? body.ids.user : crypto.randomUUID(), reply: typeof body?.ids?.reply === "string" ? body.ids.reply : crypto.randomUUID() };
  const at = Date.now();
  await appendChat(user.id, id, [
    { id: ids.user, role: "user", text: typeof body?.display === "string" && body.display.trim() ? body.display.trim().slice(0, MAX_MESSAGE) : message, at },
    { id: ids.reply, role: "assistant", text: result.reply, steps: result.steps, charged, generationCoins: result.generationCoins || undefined, at },
  ]).catch((err: unknown) => log.error("editor chat save failed", { projectId: id, err: String(err) }));
  log.info("editor agent turn", { userId: user.id, projectId: id, steps: result.steps.length, usd: result.usd, charged });
  return NextResponse.json({ project: result.project, reply: result.reply, steps: result.steps, charged, generationCoins: result.generationCoins });
});
