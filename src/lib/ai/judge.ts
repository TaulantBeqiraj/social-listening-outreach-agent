// Asks the AI which posts of one batch are worth a first message.
import { generateText, type LanguageModel, Output } from "ai";
import { z } from "zod";
import { LifeEvent, Level } from "@/generated/prisma/enums";
import {
  type AIResult,
  CALL_SETTINGS,
  callAI,
  getModel,
} from "@/lib/ai/client";
import { judgeInstructions } from "@/lib/ai/prompts";
import { MAX_REASON_LENGTH } from "@/lib/limits";
import type { NormalizedPost } from "@/lib/sources/types";

export const judgeResultSchema = z.object({
  uri: z.string(),
  isAuthorLivingIt: z.boolean(),
  isRecent: z.boolean(),
  lifeEvent: z.enum(LifeEvent),
  score: z.number().int().min(0).max(100),
  level: z.enum(Level),
  // Cut instead of rejected: one long sentence must not lose the whole batch.
  reason: z.string().transform((reason) => reason.slice(0, MAX_REASON_LENGTH)),
});

export type JudgeResult = z.infer<typeof judgeResultSchema>;

// A wrong shape in any result rejects the whole batch.
const batchSchema = z.object({ results: z.array(judgeResultSchema) });

// Handle and name are left out on purpose: the AI does not need to know who wrote it.
type PostToJudge = Pick<NormalizedPost, "uri" | "text" | "postedAt">;

export async function judgeBatch(
  posts: PostToJudge[],
  model: LanguageModel = getModel(),
  today = new Date(),
): Promise<AIResult<JudgeResult[]>> {
  // The AI sees "p1", "p2", ... as the uri. A real URI is long, easy to copy
  // wrongly, and contains the author's account id.
  const input = posts.map((post, index) => ({
    uri: `p${index + 1}`,
    postedAt: post.postedAt.toISOString().slice(0, 10),
    text: post.text,
  }));

  const response = await callAI(async () => {
    const { output } = await generateText({
      ...CALL_SETTINGS,
      model,
      instructions: judgeInstructions(today),
      prompt: JSON.stringify(input),
      output: Output.object({ schema: batchSchema }),
    });
    return output.results;
  });
  if (!response.ok) return response;

  // Back to the real URIs. Ids the AI made up are never looked up, so they drop out.
  const byId = new Map(response.value.map((result) => [result.uri, result]));
  const results = posts.flatMap((post, index) => {
    const result = byId.get(`p${index + 1}`);
    return result ? [{ ...result, uri: post.uri }] : [];
  });

  if (results.length < posts.length) {
    console.warn(
      `AI judge: no result for ${posts.length - results.length} posts.`,
    );
  }

  return { ok: true, value: results };
}
