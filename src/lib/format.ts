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

// The letter in a round avatar: the first letter or digit, upper case, or null
// if there is none. Not charAt(0): an emoji is two UTF-16 units, and half of
// one is rendered as "�" in the server's HTML but kept in the data React uses
// in the browser, which breaks hydration. The "u" flag matches whole characters.
export function avatarInitial(text: string) {
  const letter = text.match(/[\p{L}\p{N}]/u)?.[0];
  return letter ? letter.toUpperCase() : null;
}
