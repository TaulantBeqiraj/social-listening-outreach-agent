import { describe, expect, it } from "vitest";
import { STALE_SEARCH_MINUTES } from "@/lib/limits";
import { displayedStatus } from "@/lib/search-status";

const now = new Date("2026-11-30T12:00:00Z");

function minutesAgo(minutes: number) {
  return new Date(now.getTime() - minutes * 60_000);
}

describe("displayedStatus", () => {
  it("keeps a recent running search running", () => {
    const search = {
      status: "running" as const,
      error: null,
      createdAt: minutesAgo(2),
    };
    expect(displayedStatus(search, now)).toEqual({
      status: "running",
      error: null,
    });
  });

  it("shows an old running search as failed", () => {
    const search = {
      status: "running" as const,
      error: null,
      createdAt: minutesAgo(STALE_SEARCH_MINUTES + 1),
    };
    expect(displayedStatus(search, now)).toEqual({
      status: "failed",
      error: "Stopped before finishing.",
    });
  });

  it("leaves an old done search as it is", () => {
    const search = {
      status: "done" as const,
      error: "Note",
      createdAt: minutesAgo(60),
    };
    expect(displayedStatus(search, now)).toEqual({
      status: "done",
      error: "Note",
    });
  });
});
