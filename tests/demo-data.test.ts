import { describe, expect, it } from "vitest";
import { findDraftProblem } from "@/lib/ai/draft-checks";
import { MAX_POSTS_TO_AI, MIN_SCORE } from "@/lib/limits";
import { isSampleLead, isSampleSearch } from "@/lib/sample-data";
import { PLATFORM } from "@/lib/sources/types";
import { buildDemoSearches } from "../scripts/demo-data";

const USER_ID = "00000000-0000-4000-8000-000000000001";
const NOW = new Date("2026-12-01T12:00:00Z");
const DAY_MS = 24 * 60 * 60_000;

const searches = buildDemoSearches(USER_ID, NOW);
const leads = searches.flatMap((search) =>
  search.leads.create.map((lead) => ({ ...lead, search })),
);

describe("sample markers", () => {
  it("recognises sample searches by their id prefix", () => {
    expect(isSampleSearch("sample-new-baby")).toBe(true);
    expect(isSampleSearch("3f1c2a4e-1234-4abc-8def-0123456789ab")).toBe(false);
  });

  it("recognises sample leads by their platform", () => {
    expect(isSampleLead(PLATFORM.sample)).toBe(true);
    expect(isSampleLead(PLATFORM.bluesky)).toBe(false);
  });
});

describe("demo data", () => {
  it("is marked as sample data everywhere", () => {
    for (const search of searches) {
      expect(isSampleSearch(search.id)).toBe(true);
      expect(search.userId).toBe(USER_ID);
    }
    for (const lead of leads) {
      expect(isSampleLead(lead.platform)).toBe(true);
      expect(lead.postUrl).toBe("");
      // Reserved domain: cannot belong to a real Bluesky account.
      expect(lead.authorHandle).toMatch(/^[a-z0-9-]+\.example$/);
      // Not a DID, so it never matches a real author.
      expect(lead.authorId).not.toMatch(/^did:/);
    }
  });

  it("has unique post uris and authors", () => {
    const uris = leads.map((lead) => lead.postUri);
    const authors = leads.map((lead) => lead.authorId);
    expect(new Set(uris).size).toBe(leads.length);
    expect(new Set(authors).size).toBe(leads.length);
  });

  it("covers every case the demo needs", () => {
    const events = new Set(searches.map((search) => search.lifeEvent));
    expect(events).toEqual(new Set(["new_baby", "new_home", "loss_of_parent"]));

    const levels = new Set(leads.map((lead) => lead.level));
    expect(levels).toEqual(new Set(["normal", "sensitive", "do_not_contact"]));

    const statuses = new Set(leads.map((lead) => lead.status));
    expect(statuses).toEqual(
      new Set(["new", "approved", "contacted", "dismissed"]),
    );

    for (const event of ["new_baby", "new_home"]) {
      expect(
        leads.some((lead) => lead.lifeEvent === event && lead.suggestedMessage),
      ).toBe(true);
    }
    // A lead that may be contacted but has no draft yet.
    expect(
      leads.some(
        (lead) => lead.level !== "do_not_contact" && !lead.suggestedMessage,
      ),
    ).toBe(true);
  });

  it("writes no draft for do_not_contact", () => {
    for (const lead of leads.filter((l) => l.level === "do_not_contact")) {
      expect(lead.suggestedMessage).toBeNull();
      expect(lead.finalMessage).toBeNull();
    }
  });

  it("has messages that pass the draft checks", () => {
    for (const lead of leads) {
      for (const message of [lead.suggestedMessage, lead.finalMessage]) {
        if (message) expect(findDraftProblem(message)).toBeNull();
      }
    }
  });

  it("follows the pipeline's rules for scores and reviews", () => {
    for (const lead of leads) {
      expect(lead.score).toBeGreaterThanOrEqual(MIN_SCORE);
      expect(lead.score).toBeLessThanOrEqual(100);
      // A sent or approved lead has the message that was copied.
      if (lead.status === "approved" || lead.status === "contacted") {
        expect(lead.finalMessage).toBeTruthy();
      }
      if (lead.status === "new") {
        expect(lead.reviewedBy).toBeNull();
      } else {
        expect(lead.reviewedBy).toBe(USER_ID);
      }
    }
  });

  it("has dates that fit each search", () => {
    for (const lead of leads) {
      const postedAt = lead.postedAt as Date;
      const searchAt = lead.search.createdAt;
      expect(postedAt.getTime()).toBeLessThan(searchAt.getTime());
      expect(searchAt.getTime() - postedAt.getTime()).toBeLessThan(
        lead.search.sinceDays * DAY_MS,
      );
    }
    // At least an hour old, so the sample does not use up the hourly limit.
    for (const search of searches) {
      expect(NOW.getTime() - search.createdAt.getTime()).toBeGreaterThan(
        60 * 60_000,
      );
    }
  });

  it("has a consistent funnel", () => {
    for (const search of searches) {
      expect(search.leadCount).toBe(search.leads.create.length);
      expect(search.fetchedCount).toBeGreaterThanOrEqual(search.filteredCount);
      expect(search.sentToAiCount).toBe(
        Math.min(search.filteredCount, MAX_POSTS_TO_AI),
      );
      expect(search.judgedCount).toBeGreaterThanOrEqual(search.leadCount);
    }
  });
});
