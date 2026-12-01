import Link from "next/link";
import type { ReactNode } from "react";
import type { LeadStatus, Level, LifeEvent } from "@/generated/prisma/enums";
import {
  LifeEventLabel,
  SampleBadge,
  StatusBadge,
} from "@/components/lead-badges";
import { LevelBadge } from "@/components/level-badge";
import { ScoreBar } from "@/components/score-bar";
import {
  cellClass,
  headClass,
  headRowClass,
  rowClass,
  rowDelay,
  tableWrapClass,
} from "@/components/table-styles";
import { timeAgo } from "@/lib/format";
import { isSampleLead } from "@/lib/sample-data";
import { cn } from "@/lib/utils";

export type LeadRow = {
  id: string;
  platform: string;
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

// linkQuery is added to each lead's link, so the review screen knows where
// "Back" goes: the inbox with its filters, or "from=search".
export function LeadsTable({
  leads,
  empty,
  linkQuery,
}: {
  leads: LeadRow[];
  // Shown in place of the rows when there are no leads. Text, or text with a link.
  empty: ReactNode;
  linkQuery: string;
}) {
  const now = new Date();
  const suffix = linkQuery ? `?${linkQuery}` : "";

  return (
    <div className={tableWrapClass}>
      <table className="w-full min-w-200 border-collapse">
        <thead>
          <tr className={headRowClass}>
            <th className={cn(headClass, "w-36")}>Level</th>
            <th className={headClass}>Post</th>
            <th className={cn(headClass, "w-40")}>Event</th>
            <th className={cn(headClass, "w-30")}>Score</th>
            <th className={cn(headClass, "w-28")}>Status</th>
          </tr>
        </thead>
        <tbody className="[&>tr:last-child>td]:border-b-0">
          {leads.length === 0 && (
            <tr>
              <td
                colSpan={5}
                className={cn(cellClass, "text-muted-foreground py-8")}
              >
                {empty}
              </td>
            </tr>
          )}
          {leads.map((lead, index) => (
            <tr key={lead.id} className={rowClass} style={rowDelay(index)}>
              <td className={cn(cellClass, "align-top")}>
                <LevelBadge level={lead.level} />
              </td>
              <td className={cn(cellClass, "max-w-120")}>
                <div className="text-muted-foreground">
                  {/* A sample lead has no real post to open, so no link. */}
                  {isSampleLead(lead.platform) ? (
                    <span className="text-foreground font-medium">
                      @{lead.authorHandle}
                    </span>
                  ) : (
                    <a
                      href={lead.postUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-foreground font-medium underline-offset-4 hover:underline"
                    >
                      @{lead.authorHandle}
                    </a>
                  )}{" "}
                  · {timeAgo(lead.postedAt, now)}
                  {isSampleLead(lead.platform) && (
                    <span className="ml-2">
                      <SampleBadge />
                    </span>
                  )}
                </div>
                <Link
                  href={`/leads/${lead.id}${suffix}`}
                  className="text-secondary-foreground hover:text-primary line-clamp-2 transition-colors"
                >
                  {lead.text}
                </Link>
              </td>
              <td className={cn(cellClass, "align-top")}>
                <LifeEventLabel event={lead.lifeEvent} />
              </td>
              <td className={cn(cellClass, "align-top")}>
                <ScoreBar score={lead.score} level={lead.level} />
              </td>
              <td className={cn(cellClass, "align-top")}>
                <div className="flex flex-col items-start gap-1">
                  <StatusBadge status={lead.status} />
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
