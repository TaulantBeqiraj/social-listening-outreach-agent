// Decides which leads of one search get a draft, and writes them.
import type { LifeEvent, Level } from "@/generated/prisma/enums";
import type { getModel } from "@/lib/ai/client";
import { draftMessage } from "@/lib/ai/draft";
import {
  DRAFT_TIME_LIMIT_MS,
  MAX_CONCURRENT_AI_CALLS,
  MAX_DRAFTS_PER_SEARCH,
} from "@/lib/limits";

type DraftableLead = {
  text: string;
  lifeEvent: LifeEvent;
  level: Level;
  score: number;
};

export async function draftLeads<T extends DraftableLead>(
  leads: T[],
  model: ReturnType<typeof getModel>,
) {
  const wanted = leads
    .filter((lead) => lead.level !== "do_not_contact")
    .sort((a, b) => b.score - a.score);
  const chosen = wanted.slice(0, MAX_DRAFTS_PER_SEARCH);

  const messages = new Map<T, string>();
  let rejected = 0;
  let failed = 0;
  // Over the cap. Leads stopped by the time or AI limit are added below.
  let skipped = wanted.length - chosen.length;
  let rateLimited = false;
  const started = Date.now();

  for (let i = 0; i < chosen.length; i += MAX_CONCURRENT_AI_CALLS) {
    // More calls would fail too, or take the time needed to save the leads.
    if (rateLimited || Date.now() - started >= DRAFT_TIME_LIMIT_MS) {
      skipped += chosen.length - i;
      break;
    }

    await Promise.all(
      chosen.slice(i, i + MAX_CONCURRENT_AI_CALLS).map(async (lead) => {
        const result = await draftMessage(lead, lead.level, model);
        if (result.ok) {
          messages.set(lead, result.value);
        } else if (result.error === "rejected") {
          rejected++;
        } else if (result.error === "rate_limit") {
          rateLimited = true;
          skipped++;
        } else {
          failed++;
        }
      }),
    );
  }

  return {
    // The same leads in the same order, some now with a message.
    leads: leads.map((lead) => ({
      ...lead,
      suggestedMessage: messages.get(lead),
    })),
    rejected,
    skipped,
    failed,
  };
}
