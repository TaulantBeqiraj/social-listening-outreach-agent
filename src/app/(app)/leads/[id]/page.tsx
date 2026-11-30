import { ChevronLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LeadReview } from "@/components/lead-review";
import { LEAD_STATUS_LABELS } from "@/components/leads-table";
import { LevelBadge } from "@/components/level-badge";
import { requireUser } from "@/lib/auth";
import { formatSearchTime, timeAgo } from "@/lib/format";
import { LIFE_EVENT_LABELS } from "@/lib/pipeline/presets";
import { prisma } from "@/lib/prisma";
import { reviewBackLink } from "@/lib/review-back-link";

const chipClass = "bg-secondary rounded-full px-2 py-0.5 text-xs font-medium";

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

  return (
    <main className="mx-auto flex w-full max-w-280 flex-col gap-5 px-6 pt-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={back.href}
          className="text-subtle-foreground hover:text-foreground inline-flex items-center gap-1.5"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {back.label}
        </Link>
        <span className="text-subtle-foreground text-[13px]">
          Status{" "}
          <span className="text-foreground ml-1.5 rounded-full border px-2 py-0.5 text-xs font-medium">
            {LEAD_STATUS_LABELS[lead.status]}
          </span>
        </span>
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
          <section className="bg-card flex flex-col gap-3 rounded-xl border p-5">
            <div className="flex items-center gap-3">
              <div
                aria-hidden="true"
                className="bg-border text-subtle-foreground flex size-10 items-center justify-center rounded-full font-semibold"
              >
                {name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate font-semibold">{name}</div>
                <div className="text-muted-foreground truncate text-[13px]">
                  @{lead.authorHandle} · {timeAgo(lead.postedAt, new Date())}
                </div>
              </div>
            </div>
            <p className="text-base leading-relaxed break-words whitespace-pre-line">
              {lead.text}
            </p>
            <a
              href={lead.postUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-1.5 font-medium underline underline-offset-4"
            >
              Open original post on Bluesky
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </section>

          <section className="bg-card flex flex-col gap-3.5 rounded-xl border p-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-2 text-[15px] font-semibold">AI judgment</h2>
              <LevelBadge level={lead.level} />
              <span className={chipClass}>
                {LIFE_EVENT_LABELS[lead.lifeEvent]}
              </span>
              <span className={`${chipClass} tabular-nums`}>
                Score {lead.score}
              </span>
            </div>
            <p className="text-subtle-foreground">{lead.reason}</p>
            {/* The judge's "living it" and "recent" answers are not stored, so
                the mockup's two ticks are left out (see DECISIONS.md). */}
            <div className="border-secondary text-muted-foreground border-t pt-3 text-[13px]">
              Found by the search{" "}
              <Link
                href={`/searches/${lead.searchId}`}
                className="text-foreground underline underline-offset-4"
              >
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
            suggestedMessage: lead.suggestedMessage,
            finalMessage: lead.finalMessage,
          }}
          backHref={back.href}
        />
      </div>
    </main>
  );
}
