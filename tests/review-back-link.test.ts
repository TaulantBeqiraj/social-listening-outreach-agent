import { describe, expect, it } from "vitest";
import { reviewBackLink } from "@/lib/review-back-link";

const searchId = "search-1";

describe("reviewBackLink", () => {
  it("goes back to the lead's search", () => {
    expect(reviewBackLink({ from: "search" }, searchId)).toEqual({
      href: "/searches/search-1",
      label: "Back to the search",
    });
  });

  it("goes back to a plain inbox by default", () => {
    expect(reviewBackLink({}, searchId).href).toBe("/leads");
  });

  it("keeps the inbox filters", () => {
    expect(
      reviewBackLink({ status: "all", level: "sensitive" }, searchId).href,
    ).toBe("/leads?status=all&level=sensitive");
  });

  // Only known filter values survive, so a link cannot point anywhere else.
  it("drops unknown params and values", () => {
    expect(
      reviewBackLink(
        { from: "https://evil.example", status: "//evil", next: "/x" },
        searchId,
      ).href,
    ).toBe("/leads");
  });
});
