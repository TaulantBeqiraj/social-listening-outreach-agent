"use client";

import {
  Ban,
  Copy,
  Info,
  LoaderCircle,
  Trash,
  TriangleExclamationPoint,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  approve,
  deleteLead,
  dismiss,
  markContacted,
  regenerate,
} from "@/actions/leads";
import { Button } from "@/components/ui/button";
import type { LeadStatus, Level } from "@/generated/prisma/enums";
import { findDraftProblem } from "@/lib/ai/draft-checks";
import { MAX_DRAFT_LENGTH } from "@/lib/limits";
import { cn } from "@/lib/utils";

export type ReviewLead = {
  id: string;
  level: Level;
  status: LeadStatus;
  postUrl: string;
  // Demo data: there is no real post, so no tab is opened.
  isSample: boolean;
  suggestedMessage: string | null;
  finalMessage: string | null;
};

type Outcome = { ok: boolean; error?: string };
type ActionName = "copy" | "contacted" | "regenerate" | "dismiss" | "delete";

const GUIDELINES_URL = "https://bsky.social/about/support/community-guidelines";

// Every problem findDraftProblem can return, so the type check fails when a new
// check is added there without a text here.
type DraftProblem = NonNullable<ReturnType<typeof findDraftProblem>>;

// The same checks as the AI drafts, shown as a warning only: the reviewer decides.
const PROBLEM_TEXT: Record<DraftProblem, string> = {
  "too long": `Bluesky allows ${MAX_DRAFT_LENGTH} characters in one reply.`,
  link: "The message contains a link. A first message should not have one.",
  mention: "The message contains an @mention.",
  hashtag: "The message contains a hashtag.",
  "banned word":
    "The message mentions insurance or a product word. A first message should not sell.",
};

const CONNECTION_ERROR =
  "Could not reach the server. Check your connection and try again.";

const secondaryClass = "h-10.5 rounded-[10px]";

export function LeadReview({
  lead,
  backHref,
}: {
  lead: ReviewLead;
  backHref: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [running, setRunning] = useState<ActionName | null>(null);
  const [message, setMessage] = useState(
    lead.finalMessage ?? lead.suggestedMessage ?? "",
  );
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const isOpen = lead.status === "new" || lead.status === "approved";
  const trimmed = message.trim();
  const problem = trimmed ? findDraftProblem(trimmed) : null;
  const canSend = trimmed.length > 0 && trimmed.length <= MAX_DRAFT_LENGTH;
  const isEdited = message !== (lead.suggestedMessage ?? "");

  // Runs one server action. A thrown error (network) becomes a readable message.
  function run(
    name: ActionName,
    action: () => Promise<Outcome>,
    onSuccess: () => void,
  ) {
    setError("");
    setNotice("");
    setRunning(name);
    startTransition(async () => {
      let outcome: Outcome;
      try {
        outcome = await action();
      } catch {
        outcome = { ok: false, error: CONNECTION_ERROR };
      }
      setRunning(null);
      if (outcome.ok) {
        onSuccess();
      } else {
        setError(outcome.error ?? CONNECTION_ERROR);
      }
    });
  }

  function handleCopy() {
    if (!canSend) return;
    // Both start inside the click, before any await: browsers block a new tab, and
    // may refuse the clipboard, once the click is over. The copy starts first,
    // while this page still has focus.
    const copied = navigator.clipboard
      ? navigator.clipboard.writeText(trimmed).then(
          () => true,
          () => false,
        )
      : Promise.resolve(false);
    if (!lead.isSample) {
      window.open(lead.postUrl, "_blank", "noopener,noreferrer");
    }

    let isCopied = false;
    run(
      "copy",
      async () => {
        isCopied = await copied;
        return approve(lead.id, trimmed);
      },
      () => {
        // The lead is approved either way; only the hint changes.
        if (lead.isSample) {
          setNotice(
            isCopied
              ? "Message copied and lead approved. This is a sample post, so there is no post to open."
              : "Lead approved, but the browser did not allow copying. This is a sample post, so there is no post to open.",
          );
        } else {
          setNotice(
            isCopied
              ? "Message copied and lead approved. Paste it as a reply in the new tab."
              : "Lead approved, but the browser did not allow copying. Select the message and copy it by hand.",
          );
        }
        router.refresh();
      },
    );
  }

  function handleContacted() {
    if (!canSend) return;
    run(
      "contacted",
      () => markContacted(lead.id, trimmed),
      () => router.refresh(),
    );
  }

  function handleRegenerate() {
    // Regenerate clears the saved message, so a person's edit is never lost
    // silently, and an approved lead goes back to new.
    const hasEdits = Boolean(lead.finalMessage) || (isEdited && trimmed !== "");
    const wasApproved = lead.status === "approved";
    if (hasEdits || wasApproved) {
      const warning = [
        "Write a new draft?",
        hasEdits && "Your edited message will be replaced.",
        wasApproved &&
          "This lead goes back to New, because nobody has reviewed the new message.",
      ]
        .filter(Boolean)
        .join(" ");
      if (!window.confirm(warning)) return;
    }

    run(
      "regenerate",
      async () => {
        const outcome = await regenerate(lead.id);
        if (outcome.ok) setMessage(outcome.message);
        return outcome;
      },
      () => {
        setNotice(
          wasApproved
            ? "New draft written. The lead is back to New: review the message before you send it."
            : "New draft written.",
        );
        router.refresh();
      },
    );
  }

  function handleDismiss() {
    if (
      !window.confirm(
        "Dismiss this lead? It cannot be reopened, and the post will not come back in later searches.",
      )
    ) {
      return;
    }
    run(
      "dismiss",
      () => dismiss(lead.id),
      () => router.refresh(),
    );
  }

  function handleDelete() {
    if (
      !window.confirm(
        "Delete this lead and its stored post? This cannot be undone. The person may show up again in a later search: to keep them out, dismiss the lead instead.",
      )
    ) {
      return;
    }
    run(
      "delete",
      () => deleteLead(lead.id),
      () => router.push(backHref),
    );
  }

  function spinnerOr(name: ActionName, label: string) {
    return running === name ? (
      <>
        <LoaderCircle className="animate-spin" aria-hidden="true" />
        {label}
      </>
    ) : (
      label
    );
  }

  const feedback = (
    <>
      {notice && (
        <p role="status" className="text-subtle-foreground">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </>
  );

  const deleteButton = (
    <Button
      variant="ghost"
      onClick={handleDelete}
      disabled={isPending}
      className="text-destructive hover:text-destructive h-9 gap-1.5 px-3"
    >
      <Trash aria-hidden="true" className="size-3.5" />
      {spinnerOr("delete", "Delete lead and stored post")}
    </Button>
  );

  // do_not_contact: the reason is on the left, here only Dismiss and Delete.
  if (lead.level === "do_not_contact") {
    return (
      <section className="surface flex min-w-0 flex-[1_1_420px] flex-col gap-4 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div
            aria-hidden="true"
            className="bg-danger flex size-9 shrink-0 items-center justify-center rounded-full"
          >
            <Ban className="text-danger-foreground size-4.5" />
          </div>
          <div>
            <h2 className="text-[15px] font-semibold">
              No message for this lead
            </h2>
            <p className="mt-1 text-subtle-foreground">
              The AI marked this post as do not contact, so no draft was written
              and there is nothing to copy or send.
            </p>
          </div>
        </div>
        <div className="bg-secondary rounded-lg px-3.5 py-3 text-[13px] text-subtle-foreground">
          We never suggest outreach to people who show signs of crisis, are
          raising money, or describe financial hardship. You can dismiss the
          lead, or delete it together with the stored post.
        </div>
        {/* Stacked below sm: "Delete lead and stored post" does not fit in half
            the width of a phone screen. */}
        <div className={cn("grid gap-2", isOpen && "sm:grid-cols-2")}>
          {isOpen && (
            <Button
              variant="outline"
              onClick={handleDismiss}
              disabled={isPending}
              className={secondaryClass}
            >
              {spinnerOr("dismiss", "Dismiss")}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={handleDelete}
            disabled={isPending}
            className="text-destructive hover:text-destructive border-danger-border h-10.5 rounded-[10px]"
          >
            {spinnerOr("delete", "Delete lead and stored post")}
          </Button>
        </div>
        {feedback}
      </section>
    );
  }

  // Contacted or dismissed: finished, so the message is read-only.
  if (!isOpen) {
    const stored = lead.finalMessage ?? lead.suggestedMessage;
    return (
      <section className="surface flex min-w-0 flex-[1_1_420px] flex-col gap-4 p-5 sm:p-6">
        <h2 className="text-[15px] font-semibold">
          {lead.status === "contacted" ? "Message sent" : "Lead dismissed"}
        </h2>
        {stored ? (
          <p className="bg-secondary rounded-lg p-3 text-[15px] leading-relaxed whitespace-pre-line">
            {stored}
          </p>
        ) : (
          <p className="text-muted-foreground">No message was written.</p>
        )}
        <p className="text-subtle-foreground text-[13px]">
          This lead is finished and can no longer be changed. You can still
          delete it together with the stored post.
        </p>
        <div className="border-secondary flex justify-end border-t pt-3">
          {deleteButton}
        </div>
        {feedback}
      </section>
    );
  }

  let source = "AI draft";
  if (!lead.suggestedMessage) source = trimmed ? "Written by you" : "No draft";
  else if (isEdited) source = "AI draft · edited by you";

  return (
    <section className="surface flex min-w-0 flex-[1_1_420px] flex-col gap-4 p-5 sm:p-6">
      {lead.level === "sensitive" && (
        <div className="bg-warning text-warning-foreground flex gap-2.5 rounded-lg px-3.5 py-3 text-[13px]">
          <TriangleExclamationPoint
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0"
          />
          <span>
            Sensitive post: grief, illness or hard news. The message is a short
            condolence at most. You decide whether to send anything at all.
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <label htmlFor="message" className="text-base font-semibold">
          Your message
        </label>
        <span className="bg-primary-soft text-primary-soft-foreground rounded-full px-2.5 py-0.5 text-xs font-medium">
          {source}
        </span>
      </div>

      {!lead.suggestedMessage && (
        <p className="text-subtle-foreground text-[13px]">
          No draft was written for this lead during the search. Click Regenerate
          to write one, or write your own message.
        </p>
      )}

      <textarea
        id="message"
        rows={6}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        disabled={isPending}
        className="bg-field focus-visible:border-ring focus-visible:ring-ring/30 w-full resize-y rounded-[10px] border p-3 text-[15px] leading-relaxed outline-none focus-visible:ring-3 disabled:opacity-70"
      />
      <div className="text-muted-foreground flex justify-between gap-3 text-xs">
        <span>No insurance, prices or links in a first message.</span>
        <span
          className={cn(
            "tabular-nums",
            trimmed.length > MAX_DRAFT_LENGTH && "text-destructive",
          )}
        >
          {trimmed.length} / {MAX_DRAFT_LENGTH}
        </span>
      </div>
      {problem && (
        <p className="text-warning-foreground text-[13px]">
          Check before sending: {PROBLEM_TEXT[problem]}
        </p>
      )}

      <Button
        onClick={handleCopy}
        disabled={isPending || !canSend}
        className="h-11 gap-2 rounded-[10px]"
      >
        {running === "copy" ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <Copy aria-hidden="true" />
        )}
        {lead.isSample ? "Copy message" : "Copy message and open post"}
      </Button>
      {/* One row of three from sm. Below sm three buttons do not fit side by
          side, so Regenerate and Dismiss share the first row and Mark contacted
          moves to its own full-width row. Only the visual order changes, so the
          keyboard order stays Regenerate, Mark contacted, Dismiss. */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Button
          variant="outline"
          onClick={handleRegenerate}
          disabled={isPending}
          className={secondaryClass}
        >
          {spinnerOr("regenerate", "Regenerate")}
        </Button>
        <Button
          variant="outline"
          onClick={handleContacted}
          disabled={isPending || !canSend}
          className={cn(
            secondaryClass,
            "order-last col-span-2 sm:order-none sm:col-span-1",
          )}
        >
          {spinnerOr("contacted", "Mark contacted")}
        </Button>
        <Button
          variant="outline"
          onClick={handleDismiss}
          disabled={isPending}
          className={secondaryClass}
        >
          {spinnerOr("dismiss", "Dismiss")}
        </Button>
      </div>

      {feedback}

      <div className="bg-secondary flex gap-2.5 rounded-lg px-3.5 py-3 text-[13px] text-subtle-foreground">
        <Info
          aria-hidden="true"
          className="text-subtle-foreground mt-0.5 size-4 shrink-0"
        />
        <span>
          You send this yourself, from your own account. Reply as a person, not
          a sales pitch: Bluesky&apos;s community guidelines prohibit spam.{" "}
          <a
            href={GUIDELINES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-link"
          >
            Read the guidelines
          </a>
        </span>
      </div>

      <div className="border-secondary flex justify-end border-t pt-3">
        {deleteButton}
      </div>
    </section>
  );
}
