import Link from "next/link";
import type { LifeEvent, SearchStatus } from "@/generated/prisma/enums";
import { EventDot, SampleBadge } from "@/components/lead-badges";
import {
  cellClass,
  headClass,
  headRowClass,
  rowClass,
  rowDelay,
  tableWrapClass,
} from "@/components/table-styles";
import { formatSearchTime } from "@/lib/format";
import { LIFE_EVENT_LABELS } from "@/lib/pipeline/presets";
import { isSampleSearch } from "@/lib/sample-data";
import { displayedStatus } from "@/lib/search-status";
import { cn } from "@/lib/utils";

type RecentSearch = {
  id: string;
  keywords: string[];
  lifeEvent: LifeEvent | null;
  sinceDays: number;
  status: SearchStatus;
  fetchedCount: number;
  filteredCount: number;
  leadCount: number;
  error: string | null;
  createdAt: Date;
};

const STATUS_LABELS: Record<SearchStatus, string> = {
  running: "Running",
  done: "Done",
  failed: "Failed",
};

function describeKeywords(keywords: string[]) {
  return keywords.length === 1
    ? `"${keywords[0]}"`
    : `${keywords.length} phrases`;
}

// Done green, running blue, failed red, as in the prototype.
const STATUS_COLORS: Record<SearchStatus, string> = {
  running: "bg-primary-soft text-primary-soft-foreground",
  done: "bg-success text-success-foreground",
  failed: "bg-danger text-danger-foreground",
};

export function RecentSearches({ searches }: { searches: RecentSearch[] }) {
  const now = new Date();

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Recent searches</h2>
      <div className={tableWrapClass}>
        <table className="w-full min-w-180 border-collapse">
          <thead>
            <tr className={headRowClass}>
              <th className={headClass}>Search</th>
              <th className={headClass}>Ran</th>
              <th className={headClass}>Fetched → filtered → leads</th>
              <th className={headClass}>Status</th>
              <th className={headClass}>
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          <tbody className="[&>tr:last-child>td]:border-b-0">
            {searches.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className={cn(cellClass, "text-muted-foreground py-8")}
                >
                  No searches yet. Run your first search above.
                </td>
              </tr>
            )}
            {searches.map((stored, index) => {
              // An old "running" search is shown as failed, see displayedStatus.
              const search = { ...stored, ...displayedStatus(stored, now) };
              return (
                <tr
                  key={search.id}
                  className={rowClass}
                  style={rowDelay(index)}
                >
                  <td className={cellClass}>
                    <div className="flex items-center gap-2 font-semibold">
                      <EventDot event={search.lifeEvent ?? "other"} />
                      {search.lifeEvent
                        ? LIFE_EVENT_LABELS[search.lifeEvent]
                        : "Custom"}
                      {isSampleSearch(search.id) && <SampleBadge />}
                    </div>
                    <div className="text-muted-foreground text-[13px]">
                      {describeKeywords(search.keywords)} · last{" "}
                      {search.sinceDays} days
                    </div>
                  </td>
                  <td className={cn(cellClass, "text-subtle-foreground")}>
                    {formatSearchTime(search.createdAt)}
                  </td>
                  {search.status === "done" ? (
                    <td className={cn(cellClass, "tabular-nums")}>
                      {search.fetchedCount} → {search.filteredCount} →{" "}
                      {search.leadCount}
                    </td>
                  ) : (
                    <td className={cn(cellClass, "text-muted-foreground")}>
                      —
                    </td>
                  )}
                  <td className={cellClass}>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-medium",
                        STATUS_COLORS[search.status],
                      )}
                    >
                      {STATUS_LABELS[search.status]}
                    </span>
                  </td>
                  <td className={cn(cellClass, "text-right")}>
                    {search.status === "failed" ? (
                      <span className="text-danger-foreground text-[13px]">
                        {search.error}
                      </span>
                    ) : (
                      <Link
                        href={`/searches/${search.id}`}
                        className="text-link whitespace-nowrap"
                      >
                        {search.status === "done" ? "View leads" : "View"}
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
