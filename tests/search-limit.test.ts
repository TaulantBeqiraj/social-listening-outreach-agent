import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_SEARCHES_PER_HOUR } from "@/lib/limits";
import { checkSearchLimit } from "@/lib/search-limit";

// No database: the query is replaced by a fake.
const db = vi.hoisted(() => ({ search: { findMany: vi.fn() } }));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

const now = new Date("2026-12-01T12:00:00Z");

// Searches started the given number of minutes before now, oldest first.
function startedMinutesAgo(...minutes: number[]) {
  return minutes.map((m) => ({
    createdAt: new Date(now.getTime() - m * 60_000),
  }));
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("checkSearchLimit", () => {
  it("allows a search under the limit", async () => {
    db.search.findMany.mockResolvedValue(
      startedMinutesAgo(...Array(MAX_SEARCHES_PER_HOUR - 1).fill(5)),
    );
    expect(await checkSearchLimit("user-a", now)).toBeNull();
  });

  it("refuses at the limit and says when the oldest search expires", async () => {
    db.search.findMany.mockResolvedValue(
      startedMinutesAgo(48, ...Array(MAX_SEARCHES_PER_HOUR - 1).fill(5)),
    );
    expect(await checkSearchLimit("user-a", now)).toBe(
      `You have started ${MAX_SEARCHES_PER_HOUR} searches in the last hour. Try again in 12 minutes.`,
    );
  });

  it("never says 0 minutes", async () => {
    db.search.findMany.mockResolvedValue(
      startedMinutesAgo(59.99, ...Array(MAX_SEARCHES_PER_HOUR - 1).fill(5)),
    );
    expect(await checkSearchLimit("user-a", now)).toContain("in 1 minute.");
  });

  it("counts only this user's searches of the last hour", async () => {
    db.search.findMany.mockResolvedValue([]);
    await checkSearchLimit("user-a", now);

    const call = db.search.findMany.mock.lastCall?.[0];
    expect(call.where).toEqual({
      userId: "user-a",
      createdAt: { gte: new Date("2026-12-01T11:00:00Z") },
    });
    expect(call.orderBy).toEqual({ createdAt: "asc" });
  });
});
