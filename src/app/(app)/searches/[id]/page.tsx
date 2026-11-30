import Link from "next/link";
import { notFound } from "next/navigation";
import { LeadsTable } from "@/components/leads-table";
import { SearchFunnel } from "@/components/search-funnel";
import { requireUser } from "@/lib/auth";
import { formatSearchTime } from "@/lib/format";
import { LIFE_EVENT_LABELS } from "@/lib/pipeline/presets";
import { prisma } from "@/lib/prisma";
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

  return (
    <main className="mx-auto flex w-full max-w-280 flex-col gap-8 px-6 pt-8 pb-12">
      <div className="flex flex-col gap-1">
        <Link
          href="/"
          className="text-subtle-foreground w-fit text-[13px] underline-offset-4 hover:underline"
        >
          ← New search
        </Link>
        <h1 className="text-[28px] font-semibold tracking-tight">
          {search.lifeEvent ? LIFE_EVENT_LABELS[search.lifeEvent] : "Custom"}{" "}
          search
        </h1>
        <p className="text-subtle-foreground">
          {search.keywords.map((keyword) => `"${keyword}"`).join(", ")}
        </p>
        <p className="text-muted-foreground text-[13px]">
          Last {search.sinceDays} days · ran{" "}
          {formatSearchTime(search.createdAt)}
        </p>
      </div>

      {search.status === "failed" && (
        <p className="bg-danger text-danger-foreground rounded-xl px-4 py-3">
          This search failed. {search.error}
        </p>
      )}

      {search.status === "running" && (
        <p className="bg-card text-subtle-foreground rounded-xl border px-4 py-3">
          This search is still running. Reload the page in a minute.
        </p>
      )}

      {search.status === "done" && (
        <>
          <div className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Funnel</h2>
            {/* On a done search, error is a note that the search is incomplete. */}
            {search.error && (
              <p className="bg-warning text-warning-foreground rounded-xl px-4 py-3">
                {search.error}
              </p>
            )}
            <SearchFunnel counts={search} />
          </div>
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Leads</h2>
            <LeadsTable
              leads={search.leads}
              emptyText="No posts passed the judge in this search."
              linkQuery="from=search"
            />
          </section>
        </>
      )}
    </main>
  );
}
