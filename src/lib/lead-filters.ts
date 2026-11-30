import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { LeadStatus, Level, LifeEvent } from "@/generated/prisma/enums";
import { MIN_SCORE } from "@/lib/limits";

// The minimum score choices. They start at MIN_SCORE, because no lead is saved
// with a lower score, so a lower choice would show nothing new.
export const SCORE_OPTIONS = [MIN_SCORE, 70, 80, 90];

// Every param falls back to its default when it is missing or not valid (also
// when it is given twice), so a hand-edited URL never shows an error page.
const leadFiltersSchema = z.object({
  status: z.enum({ ...LeadStatus, all: "all" }).catch("new"),
  event: z.enum({ ...LifeEvent, all: "all" }).catch("all"),
  level: z.enum({ ...Level, all: "all" }).catch("all"),
  minScore: z.coerce
    .number()
    .refine((score) => SCORE_OPTIONS.includes(score))
    .catch(MIN_SCORE),
});

export type LeadFilters = z.infer<typeof leadFiltersSchema>;

// The filters of a plain /leads link. The inbox opens on the leads nobody has
// reviewed yet, as in the mockup.
export const DEFAULT_LEAD_FILTERS: LeadFilters = leadFiltersSchema.parse({});

export function parseLeadFilters(
  params: Record<string, string | string[] | undefined>,
): LeadFilters {
  return leadFiltersSchema.parse(params);
}

// The Prisma filter for the inbox. The owner check is always part of it: Lead has
// no userId of its own, so leads belong to the user of their search.
export function leadFiltersToWhere(
  filters: LeadFilters,
  userId: string,
): Prisma.LeadWhereInput {
  return {
    search: { userId },
    score: { gte: filters.minScore },
    // "all" adds no condition.
    ...(filters.status !== "all" && { status: filters.status }),
    ...(filters.event !== "all" && { lifeEvent: filters.event }),
    ...(filters.level !== "all" && { level: filters.level }),
  };
}

// The URL query for a set of filters. Default values are left out, so the
// default inbox is a plain /leads.
export function leadFiltersToQuery(filters: LeadFilters): string {
  const query = new URLSearchParams();
  for (const key of Object.keys(filters) as (keyof LeadFilters)[]) {
    if (filters[key] !== DEFAULT_LEAD_FILTERS[key]) {
      query.set(key, String(filters[key]));
    }
  }
  return query.toString();
}
