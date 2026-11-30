import Link from "next/link";
import type { LifeEvent, SearchStatus } from "@/generated/prisma/enums";
import { formatSearchTime } from "@/lib/format";
import { LIFE_EVENT_LABELS } from "@/lib/pipeline/presets";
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

const cellClass = "px-4 py-3.5 border-b border-secondary";
const headClass = "px-4 py-3 font-medium border-b";

export function RecentSearches({ searches }: { searches: RecentSearch[] }) {
  const now = new Date();

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Recent searches</h2>
      <div className="bg-card overflow-x-auto rounded-xl border">
        <table className="w-full min-w-180 border-collapse">
          <thead>
            <tr className="text-subtle-foreground text-left text-[13px]">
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
                  className={cn(cellClass, "text-muted-foreground")}
                >
                  No searches yet. Run your first search above.
                </td>
              </tr>
            )}
            {searches.map((stored) => {
              // An old "running" search is shown as failed, see displayedStatus.
              const search = { ...stored, ...displayedStatus(stored, now) };
              return (
                <tr key={search.id}>
                  <td className={cellClass}>
                    <div className="font-medium">
                      {search.lifeEvent
                        ? LIFE_EVENT_LABELS[search.lifeEvent]
                        : "Custom"}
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
                        "rounded-full px-2 py-0.5 text-xs font-medium",
                        search.status === "failed"
                          ? "bg-danger text-danger-foreground"
                          : "bg-secondary",
                      )}
                    >
                      {STATUS_LABELS[search.status]}
                    </span>
                  </td>
                  <td className={cn(cellClass, "text-right")}>
                    {search.status === "failed" ? (
                      <span className="text-subtle-foreground text-[13px]">
                        {search.error}
                      </span>
                    ) : (
                      <Link
                        href={`/searches/${search.id}`}
                        className="underline underline-offset-4 hover:text-subtle-foreground"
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
