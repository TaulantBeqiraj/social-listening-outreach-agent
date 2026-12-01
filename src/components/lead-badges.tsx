import type { LeadStatus, LifeEvent } from "@/generated/prisma/enums";
import { LIFE_EVENT_LABELS } from "@/lib/pipeline/presets";
import { cn } from "@/lib/utils";

// The one colour map for life events and lead statuses. The colours themselves
// are theme variables in globals.css; this file only says which goes where.

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  approved: "Approved",
  contacted: "Contacted",
  dismissed: "Dismissed",
};

// Background and text of each status badge. New is blue because it is the work
// waiting; finished statuses are grey.
export const STATUS_COLORS: Record<LeadStatus, string> = {
  new: "bg-primary-soft text-primary-soft-foreground",
  approved: "bg-approved text-approved-foreground",
  contacted: "bg-secondary text-secondary-foreground",
  dismissed: "bg-secondary text-muted-foreground",
};

// The colour of each life event, used for dots, borders and tints only: some of
// these are too light to be readable as small text.
export const LIFE_EVENT_COLORS: Record<LifeEvent, string> = {
  new_baby: "bg-event-new-baby",
  new_home: "bg-event-new-home",
  loss_of_parent: "bg-event-loss-of-parent",
  new_business: "bg-event-new-business",
  other: "bg-event-other",
};

// The selected preset pill on the new search page: a light tint, a ring and a
// soft halo in the event's colour, with dark text.
export const LIFE_EVENT_PILL_COLORS: Record<LifeEvent, string> = {
  new_baby:
    "border-event-new-baby/40 bg-event-new-baby/5 ring-event-new-baby/10",
  new_home:
    "border-event-new-home/40 bg-event-new-home/5 ring-event-new-home/10",
  loss_of_parent:
    "border-event-loss-of-parent/40 bg-event-loss-of-parent/5 ring-event-loss-of-parent/10",
  new_business:
    "border-event-new-business/40 bg-event-new-business/5 ring-event-new-business/10",
  other: "border-event-other/40 bg-event-other/5 ring-event-other/10",
};

export function StatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        STATUS_COLORS[status],
      )}
    >
      {LEAD_STATUS_LABELS[status]}
    </span>
  );
}

// Marks demo data written by scripts/seed-demo.ts, so made-up posts are never
// taken for real ones. Warning colours, so it stands out from the status badges.
export function SampleBadge() {
  return (
    <span
      title="Sample data written for the demo, not a real Bluesky post"
      className="bg-warning text-warning-foreground rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap"
    >
      Sample
    </span>
  );
}

export function EventDot({ event }: { event: LifeEvent }) {
  return (
    <span
      aria-hidden="true"
      className={cn("size-2 shrink-0 rounded-full", LIFE_EVENT_COLORS[event])}
    />
  );
}

// A coloured dot with the label in dark text, as in the prototype's table.
export function LifeEventLabel({ event }: { event: LifeEvent }) {
  return (
    <span className="text-secondary-foreground inline-flex items-center gap-2 whitespace-nowrap">
      <EventDot event={event} />
      {LIFE_EVENT_LABELS[event]}
    </span>
  );
}
