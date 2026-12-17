import { GoogleGenAI } from "@google/genai";

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY ontbreekt op de server. Stel deze in via .env.local."
    );
  }
  return new GoogleGenAI({ apiKey });
}

export function getModelCandidates(preferred?: string): string[] {
  const primary =
    preferred || process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const fallbacks = ["gemini-2.5-flash-lite", "gemini-2.0-flash"];
  return Array.from(new Set([primary, ...fallbacks]));
}

export function getPlanningModelCandidates(): string[] {
  const primary =
    process.env.GEMINI_PLANNING_MODEL ||
    process.env.GEMINI_MODEL ||
    "gemini-3.5-flash-lite";
  const fallbacks = ["gemini-2.5-flash-lite", "gemini-2.0-flash"];
  return Array.from(new Set([primary, ...fallbacks]));
}

function isRetryableGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("404") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED")
  );
}

export async function generateWithFallback<T>(
  candidates: string[],
  runner: (model: string) => Promise<T>
): Promise<T> {
  let lastError: unknown;
  for (const model of candidates) {
    try {
      return await runner(model);
    } catch (err) {
      lastError = err;
      if (!isRetryableGeminiError(err)) {
        throw err;
      }
      console.warn(`Gemini model ${model} unavailable, trying next fallback...`);
    }
  }
  throw lastError;
}
