import { MAX_SEARCHES_PER_HOUR } from "@/lib/limits";
import { prisma } from "@/lib/prisma";

const HOUR_MS = 60 * 60_000;

// Returns a message for the user when they have started MAX_SEARCHES_PER_HOUR
// searches in the last 60 minutes, or null when they may start another one.
// Every started search counts, failed ones too: they also used Bluesky and AI
// requests. Two searches started at the same moment can both pass; for a simple
// limit that is acceptable.
export async function checkSearchLimit(
  userId: string,
  now: Date,
): Promise<string | null> {
  const since = new Date(now.getTime() - HOUR_MS);
  const recent = await prisma.search.findMany({
    where: { userId, createdAt: { gte: since } },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
    take: MAX_SEARCHES_PER_HOUR,
  });
  if (recent.length < MAX_SEARCHES_PER_HOUR) return null;

  // A new search is allowed once the oldest of these is more than an hour old.
  const freeAt = recent[0].createdAt.getTime() + HOUR_MS;
  const minutes = Math.max(1, Math.ceil((freeAt - now.getTime()) / 60_000));
  return `You have started ${MAX_SEARCHES_PER_HOUR} searches in the last hour. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}
