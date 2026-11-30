import { describe, expect, it } from "vitest";
import {
  DEFAULT_LEAD_FILTERS,
  leadFiltersToQuery,
  leadFiltersToWhere,
  parseLeadFilters,
} from "@/lib/lead-filters";

const userId = "00000000-0000-0000-0000-000000000001";

describe("parseLeadFilters", () => {
  it("gives the defaults when there are no params", () => {
    expect(parseLeadFilters({})).toEqual({
      status: "new",
      event: "all",
      level: "all",
      minScore: 60,
    });
  });

  it("reads each param alone", () => {
    expect(parseLeadFilters({ status: "contacted" }).status).toBe("contacted");
    expect(parseLeadFilters({ status: "all" }).status).toBe("all");
    expect(parseLeadFilters({ event: "new_home" }).event).toBe("new_home");
    expect(parseLeadFilters({ level: "sensitive" }).level).toBe("sensitive");
    expect(parseLeadFilters({ minScore: "80" }).minScore).toBe(80);
  });

  it("reads all params together", () => {
    expect(
      parseLeadFilters({
        status: "approved",
        event: "loss_of_parent",
        level: "do_not_contact",
        minScore: "90",
      }),
    ).toEqual({
      status: "approved",
      event: "loss_of_parent",
      level: "do_not_contact",
      minScore: 90,
    });
  });

  it("falls back to the default for values that are not valid", () => {
    expect(
      parseLeadFilters({
        status: "deleted",
        event: "wedding",
        level: "xyz",
        minScore: "abc",
      }),
    ).toEqual(DEFAULT_LEAD_FILTERS);
    // Not one of the choices, and under MIN_SCORE.
    expect(parseLeadFilters({ minScore: "75" }).minScore).toBe(60);
    expect(parseLeadFilters({ minScore: "55" }).minScore).toBe(60);
    expect(parseLeadFilters({ minScore: "" }).minScore).toBe(60);
  });

  it("falls back to the default when a param is given twice", () => {
    expect(parseLeadFilters({ status: ["new", "dismissed"] }).status).toBe(
      "new",
    );
  });
});

describe("leadFiltersToWhere", () => {
  it("adds only the owner and the score for the 'all' choices", () => {
    const filters = { ...DEFAULT_LEAD_FILTERS, status: "all" as const };
    expect(leadFiltersToWhere(filters, userId)).toEqual({
      search: { userId },
      score: { gte: 60 },
    });
  });

  it("combines every filter with the owner check", () => {
    const filters = parseLeadFilters({
      status: "approved",
      event: "new_baby",
      level: "normal",
      minScore: "70",
    });
    expect(leadFiltersToWhere(filters, userId)).toEqual({
      search: { userId },
      score: { gte: 70 },
      status: "approved",
      lifeEvent: "new_baby",
      level: "normal",
    });
  });

  it("always checks the owner", () => {
    const cases = [
      {},
      { status: "all" },
      { event: "new_home", level: "sensitive", minScore: "90" },
    ];
    for (const params of cases) {
      const where = leadFiltersToWhere(parseLeadFilters(params), userId);
      expect(where.search).toEqual({ userId });
    }
  });
});

describe("leadFiltersToQuery", () => {
  it("is empty for the defaults", () => {
    expect(leadFiltersToQuery(DEFAULT_LEAD_FILTERS)).toBe("");
  });

  it("keeps only the values that differ from the defaults", () => {
    const filters = {
      ...DEFAULT_LEAD_FILTERS,
      status: "all" as const,
      minScore: 80,
    };
    expect(leadFiltersToQuery(filters)).toBe("status=all&minScore=80");
  });

  it("gives back the same filters after a round trip", () => {
    const filters = parseLeadFilters({
      status: "dismissed",
      event: "new_business",
      level: "sensitive",
      minScore: "70",
    });
    const query = Object.fromEntries(
      new URLSearchParams(leadFiltersToQuery(filters)),
    );
    expect(parseLeadFilters(query)).toEqual(filters);
  });
});
