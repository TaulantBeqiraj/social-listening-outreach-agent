// Writes the first message for one lead, and checks it before it is used.
import { generateText, type LanguageModel, Output } from "ai";
import { z } from "zod";
import type { LifeEvent, Level } from "@/generated/prisma/enums";
import { type AIError, CALL_SETTINGS, callAI, getModel } from "@/lib/ai/client";
import { findDraftProblem } from "@/lib/ai/draft-checks";
import { draftInstructions } from "@/lib/ai/prompts";

const draftSchema = z.object({ message: z.string().trim().min(1) });

// "rejected": the AI answered, but the message broke one of our checks.
export type DraftResult =
  { ok: true; value: string } | { ok: false; error: AIError | "rejected" };

// Only the text and the life event are sent: no name, handle or URI.
export async function draftMessage(
  post: { text: string; lifeEvent: LifeEvent },
  level: Level,
  model: LanguageModel = getModel(),
): Promise<DraftResult> {
  // A product rule, so it is checked here and not only by the callers.
  if (level === "do_not_contact") {
    throw new Error("No draft is written for do_not_contact.");
  }

  const response = await callAI(async () => {
    const { output } = await generateText({
      ...CALL_SETTINGS,
      model,
      instructions: draftInstructions(level),
      prompt: JSON.stringify({ lifeEvent: post.lifeEvent, text: post.text }),
      output: Output.object({ schema: draftSchema }),
    });
    return output.message;
  });
  if (!response.ok) return response;

  const problem = findDraftProblem(response.value);
  if (problem) {
    // Only the kind of problem: the message could repeat what the person wrote.
    console.warn("AI draft rejected:", problem);
    return { ok: false, error: "rejected" };
  }
  return response;
}
