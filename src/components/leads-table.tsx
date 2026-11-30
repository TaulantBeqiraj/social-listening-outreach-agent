import Link from "next/link";
import type { LeadStatus, Level, LifeEvent } from "@/generated/prisma/enums";
import { LevelBadge } from "@/components/level-badge";
import { timeAgo } from "@/lib/format";
import { LIFE_EVENT_LABELS } from "@/lib/pipeline/presets";
import { cn } from "@/lib/utils";

export type LeadRow = {
  id: string;
  postUrl: string;
  authorHandle: string;
  text: string;
  postedAt: Date;
  lifeEvent: LifeEvent;
  score: number;
  level: Level;
  status: LeadStatus;
  suggestedMessage: string | null;
};

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  approved: "Approved",
  contacted: "Contacted",
  dismissed: "Dismissed",
};

const cellClass = "px-4 py-3.5 border-b border-secondary align-top";
const headClass = "px-4 py-3 font-medium border-b";

// linkQuery is added to each lead's link, so the review screen knows where
// "Back" goes: the inbox with its filters, or "from=search".
export function LeadsTable({
  leads,
  emptyText,
  linkQuery,
}: {
  leads: LeadRow[];
  emptyText: string;
  linkQuery: string;
}) {
  const now = new Date();
  const suffix = linkQuery ? `?${linkQuery}` : "";

  return (
    <div className="bg-card overflow-x-auto rounded-xl border">
      <table className="w-full min-w-180 border-collapse">
        <thead>
          <tr className="text-subtle-foreground text-left text-[13px]">
            <th className={headClass}>Level</th>
            <th className={headClass}>Post</th>
            <th className={headClass}>Event</th>
            <th className={cn(headClass, "text-right")}>Score</th>
            <th className={headClass}>Status</th>
          </tr>
        </thead>
        <tbody className="[&>tr:last-child>td]:border-b-0">
          {leads.length === 0 && (
            <tr>
              <td
                colSpan={5}
                className={cn(cellClass, "text-muted-foreground")}
              >
                {emptyText}
              </td>
            </tr>
          )}
          {leads.map((lead) => (
            <tr key={lead.id}>
              <td className={cellClass}>
                <LevelBadge level={lead.level} />
              </td>
              <td className={cn(cellClass, "max-w-120")}>
                <div className="text-muted-foreground text-[13px]">
                  <a
                    href={lead.postUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-subtle-foreground underline-offset-4 hover:underline"
                  >
                    @{lead.authorHandle}
                  </a>{" "}
                  · {timeAgo(lead.postedAt, now)}
                </div>
                <Link
                  href={`/leads/${lead.id}${suffix}`}
                  className="hover:text-subtle-foreground line-clamp-2 underline-offset-4 hover:underline"
                >
                  {lead.text}
                </Link>
              </td>
              <td className={cn(cellClass, "whitespace-nowrap")}>
                {LIFE_EVENT_LABELS[lead.lifeEvent]}
              </td>
              <td className={cn(cellClass, "text-right tabular-nums")}>
                {lead.score}
              </td>
              <td className={cellClass}>
                <div className="flex flex-col items-start gap-1">
                  <span className="bg-secondary rounded-full px-2 py-0.5 text-xs font-medium">
                    {LEAD_STATUS_LABELS[lead.status]}
                  </span>
                  {/* do_not_contact never gets a draft, so the marker would say nothing new. */}
                  {!lead.suggestedMessage &&
                    lead.level !== "do_not_contact" && (
                      <span className="text-muted-foreground text-xs whitespace-nowrap">
                        No draft
                      </span>
                    )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
