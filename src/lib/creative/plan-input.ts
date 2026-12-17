/**
 * Bounds on what one creative-agent turn sends the model. A plan costs a
 * flat PLAN_COINS, so its input must stay small enough that the worst case
 * (this many characters in, 3,000 tokens out) is still paid for.
 *
 * About 3.5 characters a token: 24,000 characters is about 7,000 input
 * tokens, about $0.014 on the default creative model, plus $0.03 for the
 * output cap, under the $0.06 a plan charges.
 */
export const MAX_PLAN_INPUT_CHARS = 24_000;
export const MAX_BRIEF_CHARS = 3000;
/** A user message in the history can be a brief; an agent message is a reply (at most 700 characters by the plan schema). */
export const MAX_HISTORY_USER_CHARS = MAX_BRIEF_CHARS;
export const MAX_HISTORY_AGENT_CHARS = 700;
export const MAX_HISTORY_MESSAGES = 12;
export const MAX_PLAN_REFERENCES = 6;
export const MAX_REFERENCE_CHARS = 120;

export interface PlanMessage {
  role: "user" | "agent";
  text: string;
}

export interface PlanInputParts {
  brief: string;
  references: string[];
  history: PlanMessage[];
  /** The current plan, as it is sent: JSON. */
  currentJson: string;
}

const size = (p: PlanInputParts) => p.brief.length + p.references.join("; ").length + p.currentJson.length + p.history.reduce((n, m) => n + m.text.length + 8, 0);

/**
 * Keeps the newest history that fits the budget after the brief, the
 * references and the current plan, which are always sent. Returns null if
 * those alone are over the budget.
 */
export function fitPlanHistory(parts: PlanInputParts, budget = MAX_PLAN_INPUT_CHARS): PlanMessage[] | null {
  const fixed = size({ ...parts, history: [] });
  if (fixed > budget) return null;
  const kept: PlanMessage[] = [];
  let used = fixed;
  for (const m of parts.history.slice(-MAX_HISTORY_MESSAGES).reverse()) {
    const text = m.text.slice(0, m.role === "user" ? MAX_HISTORY_USER_CHARS : MAX_HISTORY_AGENT_CHARS);
    if (used + text.length + 8 > budget) break;
    used += text.length + 8;
    kept.unshift({ role: m.role, text });
  }
  return kept;
}
