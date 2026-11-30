import type { LifeEvent } from "@/generated/prisma/enums";

// First-person phrases, because plain keywords like "new baby" mostly find ads and news.
// The list comes from live searches, with the counts in DECISIONS.md.
// Stored without quotes: quotePhrase adds them.
// "other" has no preset, because there is nothing to suggest for it.
export const PRESETS: Record<Exclude<LifeEvent, "other">, string[]> = {
  new_baby: ["we just had a baby", "I just had a baby", "my wife gave birth"],
  new_home: [
    "we bought a house",
    "we just bought a house",
    "moved into our new home",
    "closed on our house",
    "got the keys to our new home",
    "we're homeowners",
  ],
  loss_of_parent: [
    "my dad passed away",
    "my mom passed away",
    "lost my father",
    "lost my mother",
  ],
  new_business: [
    "I started my own business",
    // The next two are weak (few real new businesses), kept because there is little else.
    "I started a business",
    "I opened my own business",
  ],
};

// The names people see. One place, so every screen says the same.
export const LIFE_EVENT_LABELS: Record<LifeEvent, string> = {
  new_baby: "New baby",
  new_home: "New home",
  loss_of_parent: "Loss of a parent",
  new_business: "New business",
  other: "Other",
};

// Quotes make Bluesky search the exact phrase. This is the only place that adds them.
export function quotePhrase(phrase: string) {
  return `"${phrase}"`;
}
