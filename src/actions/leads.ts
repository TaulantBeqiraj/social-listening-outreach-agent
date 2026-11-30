"use server";

import { z } from "zod";
import { LeadStatus } from "@/generated/prisma/enums";
import { draftMessage } from "@/lib/ai/draft";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// A contacted or dismissed lead is finished: its message must not change.
const OPEN_STATUSES: LeadStatus[] = [LeadStatus.new, LeadStatus.approved];

function fail(error: string) {
  return { ok: false as const, error };
}

// Writes a new draft for one lead. It also clears finalMessage, so the screen must
// ask first if a person has edited the message. An approved lead goes back to new,
// without its earlier review.
export async function regenerate(leadId: unknown) {
  const user = await requireUser();

  const id = z.uuid().safeParse(leadId);
  if (!id.success) return fail("Lead not found.");

  try {
    const lead = await prisma.lead.findFirst({
      where: { id: id.data, search: { userId: user.id } },
      select: { text: true, lifeEvent: true, level: true, status: true },
    });
    if (!lead) return fail("Lead not found.");
    if (lead.level === "do_not_contact") {
      return fail("No message is written for this person.");
    }
    if (!OPEN_STATUSES.includes(lead.status)) {
      return fail("This lead is already contacted or dismissed.");
    }

    const draft = await draftMessage(lead, lead.level);
    if (!draft.ok) {
      if (draft.error === "rate_limit") {
        return fail("The AI limit was reached. Try again in a minute.");
      }
      if (draft.error === "rejected") {
        return fail("The new draft failed the safety checks. Try again.");
      }
      return fail("The AI could not write a draft. Try again later.");
    }

    // The status is checked again: it may have changed while the AI was writing.
    // The owner is checked again too, so this write is safe on its own.
    const { count } = await prisma.lead.updateMany({
      where: {
        id: id.data,
        search: { userId: user.id },
        status: { in: OPEN_STATUSES },
      },
      // Back to new: nobody has reviewed this message, so it cannot be approved.
      data: {
        suggestedMessage: draft.value,
        finalMessage: null,
        status: LeadStatus.new,
        reviewedBy: null,
        reviewedAt: null,
      },
    });
    if (count === 0) return fail("This lead changed. Reload the page.");

    return { ok: true as const, message: draft.value };
  } catch (error) {
    // Only the type: an error message could repeat post text.
    console.error("Regenerate failed:", (error as Error).name);
    return fail("The draft could not be saved. Try again.");
  }
}
