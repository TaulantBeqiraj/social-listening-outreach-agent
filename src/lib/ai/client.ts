// The only file that names the AI provider and model.
import { google } from "@ai-sdk/google";
import {
  APICallError,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
} from "ai";
import { AI_RETRY_WAIT_MS, AI_TIMEOUT_MS } from "@/lib/limits";

// Read only when called, so importing this file needs no environment variables.
export function getModel() {
  const modelName = process.env.AI_MODEL;
  if (!modelName) throw new Error("AI_MODEL is not set.");

  // The provider reads GOOGLE_GENERATIVE_AI_API_KEY by itself.
  return google(modelName);
}

// Spread into every AI call. No temperature: Gemini 3.5 Flash-Lite ignores it, and
// Google's docs say later models will reject it.
export const CALL_SETTINGS = {
  // The SDK retries twice by itself by default. callAI does the only retry.
  maxRetries: 0,
  timeout: AI_TIMEOUT_MS,
};

export type AIError = "rate_limit" | "invalid_output" | "failed";

export type AIResult<T> =
  { ok: true; value: T } | { ok: false; error: AIError };

function hasStatus(error: unknown, status: number) {
  return APICallError.isInstance(error) && error.statusCode === status;
}

// Both usually pass after a moment: 429 is the rate limit, 503 a busy server.
function isRetryable(error: unknown) {
  return hasStatus(error, 429) || hasStatus(error, 503);
}

function toFailure(error: unknown): { ok: false; error: AIError } {
  // Only the error type is logged: the message or the model's text could repeat
  // what a person wrote in their post.
  const name = error instanceof Error ? error.name : "unknown error";
  const status = APICallError.isInstance(error) ? error.statusCode : undefined;
  console.error("AI call failed:", name, status ?? "");

  if (hasStatus(error, 429)) return { ok: false, error: "rate_limit" };
  if (
    NoObjectGeneratedError.isInstance(error) ||
    NoOutputGeneratedError.isInstance(error)
  ) {
    return { ok: false, error: "invalid_output" };
  }
  return { ok: false, error: "failed" };
}

// Every AI call goes through here. It returns the error instead of throwing, so
// one failed call cannot crash a whole search.
export async function callAI<T>(call: () => Promise<T>): Promise<AIResult<T>> {
  try {
    return { ok: true, value: await call() };
  } catch (error) {
    if (!isRetryable(error)) return toFailure(error);
  }

  await new Promise((resolve) => setTimeout(resolve, AI_RETRY_WAIT_MS));

  try {
    return { ok: true, value: await call() };
  } catch (error) {
    return toFailure(error);
  }
}
