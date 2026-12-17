import "server-only";
import OpenAI from "openai";

const apiKey = process.env.OPENAI_API_KEY;

export const openai = apiKey ? new OpenAI({ apiKey }) : null;

/** Models OpenAI has retired (404 model_not_found); an env value naming one is treated as unset. */
const RETIRED = new Set(["gpt-5", "gpt-5-mini", "gpt-5-nano"]);

/** The env's model unless it is empty or retired, else the default. */
export function pickModel(value: string | undefined, fallback: string): string {
  const v = value?.trim();
  return v && !RETIRED.has(v) ? v : fallback;
}

export const PLANNER_MODEL = pickModel(process.env.OPENAI_PLANNER_MODEL, "gpt-6.3-astra");
export const REFLECTOR_MODEL = pickModel(process.env.OPENAI_REFLECTOR_MODEL, "gpt-5.4-mini");
export const VISION_MODEL = pickModel(process.env.OPENAI_VISION_MODEL, "gpt-6.3-astra");

export function openaiConfigured(): boolean {
  return !!openai;
}

export function requireOpenAI(): OpenAI {
  if (!openai) throw new Error("OPENAI_API_KEY not configured");
  return openai;
}
