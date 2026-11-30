"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { LeadStatus } from "@/generated/prisma/enums";
import { draftMessage } from "@/lib/ai/draft";
import { requireUser } from "@/lib/auth";
import { MAX_DRAFT_LENGTH } from "@/lib/limits";
import { prisma } from "@/lib/prisma";

// A contacted or dismissed lead is finished: its message must not change.
const OPEN_STATUSES: LeadStatus[] = [LeadStatus.new, LeadStatus.approved];

// The message a person sends. The draft checks (banned words, links) are only a
// warning on the screen: the reviewer is responsible for what they send.
const messageSchema = z.string().trim().min(1).max(MAX_DRAFT_LENGTH);

function fail(error: string) {
  return { ok: false as const, error };
}

// Changes the status of an open lead and records who reviewed it. The owner and
// the status are part of the same write, so a lead of another user, or one that
// changed in another tab, is never touched.
async function reviewLead(
  leadId: unknown,
  status: LeadStatus,
  message?: unknown,
) {
  const user = await requireUser();

  const id = z.uuid().safeParse(leadId);
  if (!id.success) return fail("Lead not found.");

  let finalMessage: string | undefined;
  if (message !== undefined) {
    const parsed = messageSchema.safeParse(message);
    if (!parsed.success) {
      return fail(
        `The message must be between 1 and ${MAX_DRAFT_LENGTH} characters.`,
      );
    }
    finalMessage = parsed.data;
  }

  try {
    const { count } = await prisma.lead.updateMany({
      where: {
        id: id.data,
        search: { userId: user.id },
        status: { in: OPEN_STATUSES },
        // No message is ever approved or sent for this level.
        ...(finalMessage !== undefined && { level: { not: "do_not_contact" } }),
      },
      data: {
        status,
        reviewedBy: user.id,
        reviewedAt: new Date(),
        ...(finalMessage !== undefined && { finalMessage }),
      },
    });
    if (count === 0) return fail("This lead changed. Reload the page.");
    return { ok: true as const };
  } catch (error) {
    console.error("Review failed:", (error as Error).name);
    return fail("The lead could not be saved. Try again.");
  }
}

// "Copy message and open post": saves the message the person copied.
export async function approve(leadId: unknown, message: unknown) {
  return reviewLead(leadId, LeadStatus.approved, message);
}

// Also saves the message, so the stored message is the one that was sent.
export async function markContacted(leadId: unknown, message: unknown) {
  return reviewLead(leadId, LeadStatus.contacted, message);
}

// Keeps the lead, so the post is not found again ("already stored" filter).
export async function dismiss(leadId: unknown) {
  return reviewLead(leadId, LeadStatus.dismissed);
}

// Removes the lead and its stored post completely, whatever its status. A later
// search can find the post again: see "Dismiss remembers a post" in DECISIONS.md.
export async function deleteLead(leadId: unknown) {
  const user = await requireUser();

  const id = z.uuid().safeParse(leadId);
  if (!id.success) return fail("Lead not found.");

  try {
    const { count } = await prisma.lead.deleteMany({
      where: { id: id.data, search: { userId: user.id } },
    });
    if (count === 0) return fail("Lead not found.");
    // The screen moves to another page after a delete, and the layout (with the
    // header's count of new leads) does not render again on its own. The other
    // actions refresh the page, which renders the layout again.
    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch (error) {
    console.error("Delete failed:", (error as Error).name);
    return fail("The lead could not be deleted. Try again.");
  }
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
