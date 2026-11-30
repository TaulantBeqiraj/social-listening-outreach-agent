"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { LifeEvent } from "@/generated/prisma/enums";
import { requireUser } from "@/lib/auth";
import { MAX_KEYWORD_LENGTH, MAX_KEYWORDS, MAX_SINCE_DAYS } from "@/lib/limits";
import { buildQueries, runPipeline } from "@/lib/pipeline/run-search";
import { checkSearchLimit } from "@/lib/search-limit";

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
    // Checked before the search row exists, so a refused search leaves nothing behind.
    const limitError = await checkSearchLimit(user.id, new Date());
    if (limitError) {
      return { searchId: null, status: "failed" as const, error: limitError };
    }

    const outcome = await runPipeline(user.id, parsed.data);
    // The header's count of new leads lives in the layout, which does not render
    // again on client-side navigation. This makes the next page load it fresh.
    revalidatePath("/", "layout");
    return outcome;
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
