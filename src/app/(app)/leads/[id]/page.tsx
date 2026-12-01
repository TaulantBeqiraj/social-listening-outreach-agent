import { ChevronLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  LifeEventLabel,
  SampleBadge,
  StatusBadge,
} from "@/components/lead-badges";
import { LeadReview } from "@/components/lead-review";
import { LevelBadge } from "@/components/level-badge";
import { ScoreBar } from "@/components/score-bar";
import { requireUser } from "@/lib/auth";
import { avatarInitial, formatSearchTime, timeAgo } from "@/lib/format";
import { LIFE_EVENT_LABELS } from "@/lib/pipeline/presets";
import { prisma } from "@/lib/prisma";
import { reviewBackLink } from "@/lib/review-back-link";
import { isSampleLead } from "@/lib/sample-data";

export default async function LeadPage({
  params,
  searchParams,
}: PageProps<"/leads/[id]">) {
  const user = await requireUser();
  const { id } = await params;

  // A lead belongs to the user of its search; another user's lead looks missing.
  const lead = await prisma.lead.findFirst({
    where: { id, search: { userId: user.id } },
    select: {
      id: true,
      searchId: true,
      platform: true,
      postUrl: true,
      authorHandle: true,
      authorName: true,
      text: true,
      postedAt: true,
      lifeEvent: true,
      score: true,
      level: true,
      reason: true,
      suggestedMessage: true,
      finalMessage: true,
      status: true,
      search: { select: { lifeEvent: true, createdAt: true } },
    },
  });
  if (!lead) notFound();

  const back = reviewBackLink(await searchParams, lead.searchId);
  const name = lead.authorName || lead.authorHandle;
  const isSample = isSampleLead(lead.platform);

  return (
    <main className="page-shell motion-safe:animate-page-in gap-5 pt-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={back.href}
          className="text-link inline-flex items-center gap-1.5"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {back.label}
        </Link>
        <span className="text-subtle-foreground flex items-center gap-1.5 text-[13px]">
          {isSample && <SampleBadge />}
          Status <StatusBadge status={lead.status} />
        </span>
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
          <section className="surface flex flex-col gap-3 p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <div
                aria-hidden="true"
                className="bg-avatar text-primary-soft-foreground flex size-9 shrink-0 items-center justify-center rounded-full font-semibold"
              >
                {/* A display name can be only emoji; the handle always has a letter. */}
                {avatarInitial(name) ?? avatarInitial(lead.authorHandle) ?? "?"}
              </div>
              <div className="min-w-0">
                <div className="truncate font-semibold">{name}</div>
                <div className="text-muted-foreground truncate text-[13px]">
                  @{lead.authorHandle} · {timeAgo(lead.postedAt, new Date())}
                </div>
              </div>
            </div>
            <p className="text-[15px] leading-relaxed break-words whitespace-pre-line">
              {lead.text}
            </p>
            {isSample ? (
              <p className="text-warning-foreground text-[13px]">
                Sample post written for the demo. There is no original on
                Bluesky.
              </p>
            ) : (
              <a
                href={lead.postUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-link inline-flex w-fit items-center gap-1.5 text-[13px]"
              >
                Open original post on Bluesky
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            )}
          </section>

          <section className="surface flex flex-col gap-3.5 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">AI judgment</h2>
              <LevelBadge level={lead.level} />
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="text-muted-foreground flex justify-between gap-3 text-[13px]">
                <span>Score</span>
                <LifeEventLabel event={lead.lifeEvent} />
              </div>
              <ScoreBar score={lead.score} level={lead.level} wide />
            </div>
            <p className="text-subtle-foreground">{lead.reason}</p>
            {/* The judge's "living it" and "recent" answers are not stored, so
                the mockup's two ticks are left out (see DECISIONS.md). */}
            <div className="border-secondary text-muted-foreground border-t pt-3 text-[13px]">
              Found by the search{" "}
              <Link href={`/searches/${lead.searchId}`} className="text-link">
                {lead.search.lifeEvent
                  ? LIFE_EVENT_LABELS[lead.search.lifeEvent]
                  : "Custom"}
              </Link>
              , {formatSearchTime(lead.search.createdAt)}
            </div>
          </section>
        </div>

        <LeadReview
          lead={{
            id: lead.id,
            level: lead.level,
            status: lead.status,
            postUrl: lead.postUrl,
            isSample,
            suggestedMessage: lead.suggestedMessage,
            finalMessage: lead.finalMessage,
          }}
          backHref={back.href}
        />
      </div>
    </main>
  );
}
