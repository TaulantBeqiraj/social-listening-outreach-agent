"use server";

import { z } from "zod";
import { LifeEvent } from "@/generated/prisma/enums";
import { requireUser } from "@/lib/auth";
import { MAX_KEYWORD_LENGTH, MAX_KEYWORDS, MAX_SINCE_DAYS } from "@/lib/limits";
import { buildQueries, runPipeline } from "@/lib/pipeline/run-search";

const searchSchema = z.object({
  keywords: z
    .array(z.string().trim().min(1).max(MAX_KEYWORD_LENGTH))
    .min(1)
    .max(MAX_KEYWORDS)
    // Rejects input that is only quote marks.
    .refine((keywords) => buildQueries(keywords).length > 0),
  lifeEvent: z.enum(LifeEvent).optional(),
  sinceDays: z.number().int().min(1).max(MAX_SINCE_DAYS),
});

// "unknown": a server action can be called with anything, whatever its types say.
export async function runSearch(input: unknown) {
  const user = await requireUser();

  const parsed = searchSchema.safeParse(input);
  if (!parsed.success) {
    return {
      searchId: null,
      status: "failed" as const,
      error: `Enter 1 to ${MAX_KEYWORDS} keywords and 1 to ${MAX_SINCE_DAYS} days.`,
    };
  }

  try {
    return await runPipeline(user.id, parsed.data);
  } catch (error) {
    // Only reached if the database cannot even store the search.
    console.error("Search could not be saved:", (error as Error).name);
    return {
      searchId: null,
      status: "failed" as const,
      error: "The database is not available. Try again later.",
    };
  }
}
