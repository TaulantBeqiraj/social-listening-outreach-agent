// Pages are rendered on the server, which does not know the reader's time zone,
// so exact times say UTC instead of pretending to be local.
const searchTimeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
  timeZoneName: "short",
});

export function formatSearchTime(date: Date) {
  return searchTimeFormat.format(date);
}

const relativeTime = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });

// "3 hours ago", "yesterday", "5 days ago". Relative times need no time zone.
export function timeAgo(date: Date, now: Date) {
  const hours = Math.round((date.getTime() - now.getTime()) / 3_600_000);
  if (hours > -24) return relativeTime.format(hours, "hour");
  return relativeTime.format(Math.round(hours / 24), "day");
}
