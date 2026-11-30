import type { SearchStatus } from "@/generated/prisma/enums";
import { STALE_SEARCH_MINUTES } from "@/lib/limits";

type SearchForStatus = {
  status: SearchStatus;
  error: string | null;
  createdAt: Date;
};

// The status and error to show for a search. A search whose server function was
// stopped stays "running" in the database for good, so an old running search is
// shown as failed. Display only: nothing is written to the database.
export function displayedStatus(
  search: SearchForStatus,
  now: Date,
): { status: SearchStatus; error: string | null } {
  const ageMs = now.getTime() - search.createdAt.getTime();
  if (search.status === "running" && ageMs > STALE_SEARCH_MINUTES * 60_000) {
    return { status: "failed", error: "Stopped before finishing." };
  }
  return { status: search.status, error: search.error };
}
