/** The AI editor conversation stored with a project, checked the same way on the client and the server. */

export interface StoredStep {
  tool: string;
  summary: string;
  ok: boolean;
}

export interface StoredMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  steps?: StoredStep[];
  charged?: number;
  generationCoins?: number;
  error?: boolean;
  /** When the message was written, ms since epoch. */
  at?: number;
}

export const MAX_STORED_MESSAGES = 200;
const MAX_TEXT = 8000;
const MAX_STEPS = 60;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : undefined);

function readStep(raw: unknown): StoredStep | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Record<string, unknown>;
  if (typeof s.tool !== "string" || typeof s.summary !== "string") return null;
  return { tool: s.tool.slice(0, 80), summary: s.summary.slice(0, 600), ok: s.ok === true };
}

function readMessage(raw: unknown): StoredMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  if (typeof m.id !== "string" || !m.id || (m.role !== "user" && m.role !== "assistant") || typeof m.text !== "string") return null;
  const steps = Array.isArray(m.steps) ? m.steps.slice(0, MAX_STEPS).map(readStep).filter((s): s is StoredStep => s !== null) : [];
  return {
    id: m.id.slice(0, 64),
    role: m.role,
    text: m.text.slice(0, MAX_TEXT),
    ...(steps.length ? { steps } : {}),
    ...(num(m.charged) !== undefined ? { charged: num(m.charged) } : {}),
    ...(num(m.generationCoins) ? { generationCoins: num(m.generationCoins) } : {}),
    ...(m.error === true ? { error: true } : {}),
    ...(num(m.at) ? { at: num(m.at) } : {}),
  };
}

/** Keeps the valid messages, newest last, at most MAX_STORED_MESSAGES. Replies still being written are dropped. */
export function readChat(raw: unknown): StoredMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(readMessage)
    .filter((m): m is StoredMessage => m !== null && (m.role === "user" || m.text !== ""))
    .slice(-MAX_STORED_MESSAGES);
}
