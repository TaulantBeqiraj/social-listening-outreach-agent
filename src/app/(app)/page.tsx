import { RecentSearches } from "@/components/recent-searches";
import { SearchForm } from "@/components/search-form";
import { requireUser } from "@/lib/auth";
import { RECENT_SEARCHES_SHOWN } from "@/lib/limits";
import { prisma } from "@/lib/prisma";

// A search runs as a server action of this page, and this is its time limit in
// seconds. At worst: 60 for Bluesky, 65 for judging, 95 for drafts, plus the
// database. 300 is the most Vercel's Hobby plan allows with Fluid compute.
export const maxDuration = 300;

export default async function NewSearchPage() {
  const user = await requireUser();

  // Only this user's searches: Search stores no name to show whose search it was.
  const searches = await prisma.search.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: RECENT_SEARCHES_SHOWN,
    select: {
      id: true,
      keywords: true,
      lifeEvent: true,
      sinceDays: true,
      status: true,
      fetchedCount: true,
      filteredCount: true,
      leadCount: true,
      error: true,
      createdAt: true,
    },
  });

  return (
    <main className="page-shell motion-safe:animate-page-in gap-7">
      <div>
        <h1 className="text-[30px] font-semibold tracking-[-0.02em]">
          New search
        </h1>
        <p className="text-subtle-foreground mt-1.5">
          Find people on Bluesky talking about a life event. Nothing is posted
          or sent: a person reviews every lead.
        </p>
      </div>
      <SearchForm />
      <RecentSearches searches={searches} />
    </main>
  );
}
