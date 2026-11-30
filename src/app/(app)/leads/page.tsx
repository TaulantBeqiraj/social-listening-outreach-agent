import { LeadFilters } from "@/components/lead-filters";
import { LeadsTable } from "@/components/leads-table";
import { requireUser } from "@/lib/auth";
import {
  leadFiltersToQuery,
  leadFiltersToWhere,
  parseLeadFilters,
} from "@/lib/lead-filters";
import { LEADS_SHOWN } from "@/lib/limits";
import { prisma } from "@/lib/prisma";

export default async function LeadsPage({ searchParams }: PageProps<"/leads">) {
  const user = await requireUser();
  const filters = parseLeadFilters(await searchParams);

  const [found, statusCounts] = await Promise.all([
    prisma.lead.findMany({
      where: leadFiltersToWhere(filters, user.id),
      orderBy: { createdAt: "desc" },
      // One more than shown, only to know whether there are more.
      take: LEADS_SHOWN + 1,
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
    }),
    // Counts of all the user's leads, not only the filtered ones: the line shows
    // how much work is waiting, whatever the filters.
    prisma.lead.groupBy({
      by: ["status"],
      where: { search: { userId: user.id } },
      _count: { _all: true },
    }),
  ]);

  const leads = found.slice(0, LEADS_SHOWN);
  const hasMore = found.length > LEADS_SHOWN;
  const countOf = (status: string) =>
    statusCounts.find((row) => row.status === status)?._count._all ?? 0;

  return (
    <main className="mx-auto flex w-full max-w-280 flex-col gap-6 px-6 pt-8 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">Leads</h1>
          <p className="text-subtle-foreground mt-1">
            Every lead from your searches, newest first. Open one to review its
            message.
          </p>
        </div>
        <p className="text-subtle-foreground tabular-nums">
          {countOf("new")} new · {countOf("approved")} approved ·{" "}
          {countOf("contacted")} contacted
        </p>
      </div>
      <LeadFilters current={filters} />
      <LeadsTable
        leads={leads}
        emptyText="No leads match these filters."
        linkQuery={leadFiltersToQuery(filters)}
      />
      {hasMore && (
        <p className="text-muted-foreground text-[13px]">
          Showing the newest {LEADS_SHOWN}. Use the filters to narrow the list.
        </p>
      )}
    </main>
  );
}
