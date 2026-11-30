import { leadFiltersToQuery, parseLeadFilters } from "@/lib/lead-filters";

type Params = Record<string, string | string[] | undefined>;

// Where "Back" on the review screen goes. The URL never carries a path, only
// "from=search" or the inbox filters, so a crafted link cannot send the user to
// another site. The filters are read again with the inbox's own rules.
export function reviewBackLink(params: Params, searchId: string) {
  if (params.from === "search") {
    return { href: `/searches/${searchId}`, label: "Back to the search" };
  }
  const query = leadFiltersToQuery(parseLeadFilters(params));
  return { href: query ? `/leads?${query}` : "/leads", label: "Back to leads" };
}
