import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SampleBadge } from "@/components/lead-badges";
import { LeadsTable } from "@/components/leads-table";
import { SearchFunnel } from "@/components/search-funnel";
import { requireUser } from "@/lib/auth";
import { formatSearchTime } from "@/lib/format";
import { LIFE_EVENT_LABELS } from "@/lib/pipeline/presets";
import { prisma } from "@/lib/prisma";
import { isSampleSearch } from "@/lib/sample-data";
import { displayedStatus } from "@/lib/search-status";

export default async function SearchPage({
  params,
}: PageProps<"/searches/[id]">) {
  const user = await requireUser();
  const { id } = await params;

  // userId in the filter: another user's search looks the same as a missing one.
  const stored = await prisma.search.findFirst({
    where: { id, userId: user.id },
    select: {
      keywords: true,
      lifeEvent: true,
      sinceDays: true,
      status: true,
      error: true,
      createdAt: true,
      fetchedCount: true,
      unreadableCount: true,
      filteredCount: true,
      sentToAiCount: true,
      judgedCount: true,
      leadCount: true,
      leads: {
        // Highest score first: the most promising leads, and the ones with drafts.
        orderBy: [{ score: "desc" }, { postedAt: "desc" }],
        select: {
          id: true,
          platform: true,
          postUrl: true,
          authorHandle: true,
          text: true,
          postedAt: true,
          lifeEvent: true,
          score: true,
          level: true,
          status: true,
          suggestedMessage: true,
        },
      },
    },
  });
  if (!stored) notFound();

  // An old "running" search is shown as failed, see displayedStatus.
  const search = { ...stored, ...displayedStatus(stored, new Date()) };
  const isSample = isSampleSearch(id);

  return (
    <main className="page-shell motion-safe:animate-page-in gap-7">
      <div className="flex flex-col gap-1">
        <Link
          href="/"
          className="text-link mb-1 inline-flex w-fit items-center gap-1.5"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          New search
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[30px] font-semibold tracking-[-0.02em]">
            {search.lifeEvent ? LIFE_EVENT_LABELS[search.lifeEvent] : "Custom"}{" "}
            search
          </h1>
          {isSample && <SampleBadge />}
        </div>
        <p className="text-subtle-foreground">
          {search.keywords.map((keyword) => `"${keyword}"`).join(", ")}
        </p>
        <p className="text-muted-foreground text-[13px]">
          Last {search.sinceDays} days · ran{" "}
          {formatSearchTime(search.createdAt)}
        </p>
      </div>

      {isSample && (
        <p className="bg-warning text-warning-foreground rounded-[10px] px-4 py-3">
          Sample data: these posts, people and funnel numbers were written for
          the demo. Nothing here came from Bluesky, and there are no original
          posts to open.
        </p>
      )}

      {search.status === "failed" && (
        <p
          role="alert"
          className="bg-danger text-danger-foreground border-danger-border rounded-[10px] border px-4 py-3"
        >
          This search failed. {search.error}
        </p>
      )}

      {search.status === "running" && (
        <p className="bg-primary-soft text-primary-soft-foreground rounded-[10px] px-4 py-3">
          This search is still running. Reload the page in a minute.
        </p>
      )}

      {search.status === "done" && (
        <>
          <div className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Funnel</h2>
            {/* On a done search, error is a note that the search is incomplete. */}
            {search.error && (
              <p className="bg-warning text-warning-foreground rounded-[10px] px-4 py-3">
                {search.error}
              </p>
            )}
            <SearchFunnel counts={search} />
          </div>
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Leads</h2>
            <LeadsTable
              leads={search.leads}
              empty="No posts passed the judge in this search."
              linkQuery="from=search"
            />
          </section>
        </>
      )}
    </main>
  );
}
