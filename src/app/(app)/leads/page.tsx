import Link from "next/link";
import { STATUS_COLORS } from "@/components/lead-badges";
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
import { cn } from "@/lib/utils";

// The three counts at the top, in the colours of their status badges.
const COUNTED_STATUSES = ["new", "approved", "contacted"] as const;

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
  const hasAnyLead = statusCounts.length > 0;

  return (
    <main className="page-shell motion-safe:animate-page-in gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-semibold tracking-[-0.02em]">
            Leads
          </h1>
          <p className="text-subtle-foreground mt-1.5">
            Every lead from your searches, newest first. Open one to review its
            message.
          </p>
        </div>
        <ul className="flex flex-wrap gap-2.5">
          {COUNTED_STATUSES.map((status) => (
            <li
              key={status}
              className={cn(
                "rounded-[10px] px-3 py-1.5 tabular-nums",
                STATUS_COLORS[status],
              )}
            >
              <strong className="font-semibold">{countOf(status)}</strong>{" "}
              {status}
            </li>
          ))}
        </ul>
      </div>
      <LeadFilters current={filters} />
      <LeadsTable
        leads={leads}
        empty={
          hasAnyLead ? (
            "No leads match these filters."
          ) : (
            <>
              No leads yet.{" "}
              <Link href="/" className="text-link">
                Run a search
              </Link>{" "}
              to find some.
            </>
          )
        }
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
